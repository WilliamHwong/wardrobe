// Weather, geolocation, reverse-geocoding, and weather-outfit check CloudBase client domain.
"use strict";

const {
  REQUEST_TIMEOUT_MS,
  getStorageSync,
  setStorageSync,
  serializeError,
  logInfo,
  logError,
  withTimeout
} = require("./cloud-core");

const WEATHER_FUNCTION = "weatherNow";
const REVERSE_GEOCODE_FUNCTION = "reverseGeocode";
const AI_WEATHER_RECOMMENDATION_CHECK_FUNCTION = "aiWeatherRecommendationCheck";
const AI_WEATHER_RECOMMENDATION_CHECK_TIMEOUT_MS = 35000;
const WEATHER_CACHE_TTL_MS = 60 * 60 * 1000;
const AUTO_WEATHER_CITY_STORAGE_KEY = "weather:auto-city";
const AUTO_WEATHER_CONTEXT_STORAGE_KEY = "weather:auto-context";
const AUTO_WEATHER_LOCATION_TTL_MS = 30 * 60 * 1000;
const LOCATION_REQUEST_TIMEOUT_MS = 3500;

let weatherCache = null;
let weatherForecastCache = null;

function getAutoWeatherCity() {
  return String(getStorageSync(AUTO_WEATHER_CITY_STORAGE_KEY) || "").trim();
}

function setAutoWeatherCity(city) {
  const nextCity = String(city || "").trim();
  if (!nextCity) return;
  setStorageSync(AUTO_WEATHER_CITY_STORAGE_KEY, nextCity);
}

function getAutoWeatherContext() {
  const rawValue = getStorageSync(AUTO_WEATHER_CONTEXT_STORAGE_KEY);
  return rawValue && typeof rawValue === "object" ? rawValue : {};
}

function setAutoWeatherContext(context) {
  if (!context || typeof context !== "object") return;
  setStorageSync(AUTO_WEATHER_CONTEXT_STORAGE_KEY, context);
}

function isWeatherRecommendationCheckTransientError(error) {
  const message = String((error && (error.message || error.errMsg || error.errCode)) || "").toUpperCase();
  return (
    message.indexOf("AI_WEATHER_RECOMMENDATION_CHECK_TIMEOUT") >= 0 ||
    message.indexOf("AI_WEATHER_RECOMMENDATION_CHECK") >= 0
  );
}

function isLocationUnauthorizedError(error) {
  const message = String((error && (error.message || error.errMsg || error.errCode)) || "").toUpperCase();
  return (
    message.indexOf("GETLOCATION") >= 0 &&
    (message.indexOf("NOT AUTHORIZED") >= 0 || message.indexOf("-80424") >= 0)
  );
}

function getSetting() {
  return new Promise((resolve, reject) => {
    wx.getSetting({ success: resolve, fail: reject });
  });
}

function getLocation(options = {}) {
  return new Promise((resolve, reject) => {
    wx.getLocation(Object.assign({ type: "gcj02" }, options, { success: resolve, fail: reject }));
  });
}

function authorizeLocation() {
  return new Promise((resolve, reject) => {
    wx.authorize({ scope: "scope.userLocation", success: resolve, fail: reject });
  });
}

function normalizeLocationNumber(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? Number(numericValue.toFixed(6)) : 0;
}

function normalizeAutoWeatherContext(context = {}) {
  return {
    city: String(context.city || "").trim(),
    weatherCity: String(context.weatherCity || "").trim(),
    province: String(context.province || "").trim(),
    district: String(context.district || "").trim(),
    formattedAddress: String(context.formattedAddress || "").trim(),
    latitude: normalizeLocationNumber(context.latitude),
    longitude: normalizeLocationNumber(context.longitude),
    updatedAt: Number(context.updatedAt || 0) || 0,
    source: String(context.source || "").trim() || ""
  };
}

function isAutoWeatherContextFresh(context = {}, now = Date.now()) {
  const nextContext = normalizeAutoWeatherContext(context);
  return !!nextContext.city && !!nextContext.updatedAt && now - nextContext.updatedAt < AUTO_WEATHER_LOCATION_TTL_MS;
}

function areCoordinatesClose(left = {}, right = {}) {
  const leftLatitude = normalizeLocationNumber(left.latitude);
  const leftLongitude = normalizeLocationNumber(left.longitude);
  const rightLatitude = normalizeLocationNumber(right.latitude);
  const rightLongitude = normalizeLocationNumber(right.longitude);
  if (!leftLatitude || !leftLongitude || !rightLatitude || !rightLongitude) return false;
  return Math.abs(leftLatitude - rightLatitude) <= 0.02 && Math.abs(leftLongitude - rightLongitude) <= 0.02;
}

async function hasLocationPermissionGranted() {
  try {
    const settingResult = await getSetting();
    const authSetting = (settingResult && settingResult.authSetting) || {};
    return authSetting["scope.userLocation"] === true;
  } catch (error) {
    return false;
  }
}

async function resolveAutoWeatherContext(options = {}) {
  const force = !!options.force;
  const now = Date.now();
  const cachedContext = normalizeAutoWeatherContext(getAutoWeatherContext());

  const permissionGranted = await hasLocationPermissionGranted();
  if (!permissionGranted) {
    return Object.assign({}, cachedContext, { permissionGranted: false });
  }
  if (!force && isAutoWeatherContextFresh(cachedContext, now)) {
    return Object.assign({}, cachedContext, { permissionGranted: true });
  }

  let locationResult = null;
  try {
    locationResult = await withTimeout(getLocation({ type: "wgs84" }), "GET_CURRENT_LOCATION", LOCATION_REQUEST_TIMEOUT_MS);
  } catch (error) {
    if (isLocationUnauthorizedError(error)) {
      try {
        await authorizeLocation();
        locationResult = await withTimeout(
          getLocation({ type: "wgs84" }),
          "GET_CURRENT_LOCATION_RETRY",
          LOCATION_REQUEST_TIMEOUT_MS
        );
      } catch (retryError) {
        console.warn("[cloud] weather:auto location reauthorize failed", {
          original: serializeError(error),
          retry: serializeError(retryError)
        });
        return Object.assign({}, cachedContext, { permissionGranted: false, locationUnavailable: true });
      }
    } else {
      logError("weather:auto location failed", error, {});
      return Object.assign({}, cachedContext, { permissionGranted: true });
    }
  }

  const nextLocation = {
    latitude: normalizeLocationNumber(locationResult.latitude),
    longitude: normalizeLocationNumber(locationResult.longitude)
  };

  if (!force && cachedContext.city && areCoordinatesClose(cachedContext, nextLocation)) {
    const reusedContext = Object.assign({}, cachedContext, nextLocation, { updatedAt: now });
    setAutoWeatherContext(reusedContext);
    setAutoWeatherCity(reusedContext.weatherCity || reusedContext.city);
    return Object.assign({}, reusedContext, { permissionGranted: true });
  }

  let result = null;
  try {
    result = await withTimeout(
      wx.cloud.callFunction({ name: REVERSE_GEOCODE_FUNCTION, data: nextLocation }),
      "REVERSE_GEOCODE",
      REQUEST_TIMEOUT_MS
    );
  } catch (error) {
    logError("weather:auto geocode failed", error, nextLocation);
    return Object.assign({}, cachedContext, nextLocation, { permissionGranted: true });
  }

  const payload = (result && result.result) || {};
  if (payload.error || !payload.city) {
    const payloadError = new Error(payload.errorMessage || payload.error || "REVERSE_GEOCODE_INVALID_PAYLOAD");
    logError("weather:auto geocode invalid", payloadError, {
      payload,
      latitude: nextLocation.latitude,
      longitude: nextLocation.longitude
    });
    return Object.assign({}, cachedContext, nextLocation, { permissionGranted: true });
  }

  const nextContext = normalizeAutoWeatherContext(
    Object.assign({}, payload, nextLocation, { updatedAt: now, source: payload.source || "gps" })
  );
  setAutoWeatherContext(nextContext);
  setAutoWeatherCity(nextContext.weatherCity || nextContext.city);
  return Object.assign({}, nextContext, { permissionGranted: true });
}

async function fetchCurrentWeather(options = {}) {
  const requestedCity = String(options.city || "").trim();
  const city = requestedCity || getAutoWeatherCity();
  const force = !!options.force;
  const now = Date.now();

  if (!force && weatherCache && now - weatherCache.fetchedAt < WEATHER_CACHE_TTL_MS && weatherCache.city === city) {
    logInfo("weather:cache hit", { city: city || "auto" });
    return weatherCache.data;
  }

  logInfo("weather:fetch start", { functionName: WEATHER_FUNCTION, city: city || "auto", timeoutMs: REQUEST_TIMEOUT_MS });
  let result;
  try {
    result = await withTimeout(
      wx.cloud.callFunction({ name: WEATHER_FUNCTION, data: city ? { city } : {} }),
      "FETCH_CURRENT_WEATHER"
    );
  } catch (error) {
    logError("weather:call failed", error, { functionName: WEATHER_FUNCTION, city: city || "auto" });
    throw error;
  }

  const payload = result.result || {};
  if (!payload.city || !payload.weather) {
    const payloadError = new Error(payload.errorMessage || "WEATHER_PAYLOAD_INVALID");
    logError("weather:invalid payload", payloadError, { functionName: WEATHER_FUNCTION, city: city || "auto", payload });
    throw payloadError;
  }

  weatherCache = { city: city || payload.city, fetchedAt: now, data: payload };
  if (!requestedCity) setAutoWeatherCity(payload.city);
  logInfo("weather:fetch success", {
    functionName: WEATHER_FUNCTION,
    city: payload.city,
    weather: payload.weather,
    temperature: payload.temperature
  });
  return payload;
}

async function fetchWeatherForecast(options = {}) {
  const requestedCity = String(options.city || "").trim();
  const city = requestedCity || getAutoWeatherCity();
  const force = !!options.force;
  const now = Date.now();

  if (
    !force &&
    weatherForecastCache &&
    now - weatherForecastCache.fetchedAt < WEATHER_CACHE_TTL_MS &&
    weatherForecastCache.city === city
  ) {
    logInfo("weatherForecast:cache hit", { city: city || "auto" });
    return weatherForecastCache.data;
  }

  logInfo("weatherForecast:fetch start", {
    functionName: WEATHER_FUNCTION,
    city: city || "auto",
    timeoutMs: REQUEST_TIMEOUT_MS
  });

  let result;
  try {
    result = await withTimeout(
      wx.cloud.callFunction({
        name: WEATHER_FUNCTION,
        data: city ? { city, type: "forecast" } : { type: "forecast" }
      }),
      "FETCH_WEATHER_FORECAST"
    );
  } catch (error) {
    logError("weatherForecast:call failed", error, { functionName: WEATHER_FUNCTION, city: city || "auto" });
    throw error;
  }

  const payload = result.result || {};
  if (!payload.city || !Array.isArray(payload.list) || !payload.list.length) {
    const payloadError = new Error(payload.errorMessage || "WEATHER_FORECAST_PAYLOAD_INVALID");
    logError("weatherForecast:invalid payload", payloadError, {
      functionName: WEATHER_FUNCTION,
      city: city || "auto",
      payload
    });
    throw payloadError;
  }

  weatherForecastCache = { city: city || payload.city, fetchedAt: now, data: payload };
  if (!requestedCity) setAutoWeatherCity(payload.city);
  logInfo("weatherForecast:fetch success", {
    functionName: WEATHER_FUNCTION,
    city: payload.city,
    count: payload.list.length
  });
  return payload;
}

async function fetchAutoWeatherForecast(options = {}) {
  const context = await resolveAutoWeatherContext({ force: !!options.forceLocation });
  const city = String((context && (context.weatherCity || context.city)) || "").trim();
  return fetchWeatherForecast(city ? { city, force: !!options.forceWeather } : { force: !!options.forceWeather });
}

async function fetchAutoCurrentWeather(options = {}) {
  const context = await resolveAutoWeatherContext({ force: !!options.forceLocation });
  const city = String((context && (context.weatherCity || context.city)) || "").trim();
  return fetchCurrentWeather(city ? { city, force: !!options.forceWeather } : { force: !!options.forceWeather });
}

async function checkWeatherRecommendation(options = {}) {
  const clothes = Array.isArray(options.clothes) ? options.clothes.filter(Boolean) : [];
  if (!clothes.length) {
    return {
      hasRecommendation: false,
      reason: "衣橱中暂无可检测衣物",
      matchedItems: [],
      suggestion: ""
    };
  }

  logInfo("aiWeatherRecommendationCheck:start", {
    functionName: AI_WEATHER_RECOMMENDATION_CHECK_FUNCTION,
    timeoutMs: AI_WEATHER_RECOMMENDATION_CHECK_TIMEOUT_MS,
    clothesCount: clothes.length
  });

  let result;
  try {
    result = await withTimeout(
      wx.cloud.callFunction({
        name: AI_WEATHER_RECOMMENDATION_CHECK_FUNCTION,
        data: {
          clothes,
          weather: options.weather,
          temperature: options.temperature,
          lowest: options.lowest,
          highest: options.highest
        }
      }),
      "AI_WEATHER_RECOMMENDATION_CHECK",
      AI_WEATHER_RECOMMENDATION_CHECK_TIMEOUT_MS
    );
  } catch (error) {
    if (isWeatherRecommendationCheckTransientError(error)) {
      logInfo("aiWeatherRecommendationCheck:call transient", {
        functionName: AI_WEATHER_RECOMMENDATION_CHECK_FUNCTION,
        clothesCount: clothes.length,
        message: error.message || ""
      });
    } else {
      logError("aiWeatherRecommendationCheck:call failed", error, {
        functionName: AI_WEATHER_RECOMMENDATION_CHECK_FUNCTION,
        clothesCount: clothes.length
      });
    }
    throw error;
  }

  const payload = result.result || {};
  if (payload.error) {
    const payloadError = new Error(
      payload.errorMessage || payload.error || "AI_WEATHER_RECOMMENDATION_CHECK_REMOTE_ERROR"
    );
    if (isWeatherRecommendationCheckTransientError(payloadError)) {
      logInfo("aiWeatherRecommendationCheck:remote transient", {
        functionName: AI_WEATHER_RECOMMENDATION_CHECK_FUNCTION,
        message: payloadError.message || ""
      });
    } else {
      logError("aiWeatherRecommendationCheck:remote error", payloadError, {
        functionName: AI_WEATHER_RECOMMENDATION_CHECK_FUNCTION,
        payload
      });
    }
    throw payloadError;
  }

  if (typeof payload.hasRecommendation !== "boolean") {
    const payloadError = new Error(payload.errorMessage || "AI_WEATHER_RECOMMENDATION_CHECK_INVALID_PAYLOAD");
    logError("aiWeatherRecommendationCheck:invalid payload", payloadError, {
      functionName: AI_WEATHER_RECOMMENDATION_CHECK_FUNCTION,
      payload
    });
    throw payloadError;
  }

  logInfo("aiWeatherRecommendationCheck:success", {
    functionName: AI_WEATHER_RECOMMENDATION_CHECK_FUNCTION,
    hasRecommendation: payload.hasRecommendation
  });

  return payload;
}

module.exports = {
  resolveAutoWeatherContext,
  fetchCurrentWeather,
  fetchWeatherForecast,
  fetchAutoCurrentWeather,
  fetchAutoWeatherForecast,
  checkWeatherRecommendation
};
