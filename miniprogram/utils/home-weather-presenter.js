// Pure Home weather banner presenter (temperature swing alerts, rain/wind badges, dressing line).
"use strict";

function parseTempNumber(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const match = String(value || "").match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function presentHomeWeather(weather) {
  const src = weather && typeof weather === "object" ? weather : {};
  const city = String(src.city || "本地").trim();
  const cond = String(src.weather || src.condition || "多云").trim();
  const temp = parseTempNumber(src.temperature !== undefined ? src.temperature : src.temp);
  const low = parseTempNumber(src.lowest !== undefined ? src.lowest : src.minTemp);
  const high = parseTempNumber(src.highest !== undefined ? src.highest : src.maxTemp);

  const badges = [];
  if (/[雨雪雷阵]/.test(cond)) {
    badges.push({ id: "rain", label: "记得带伞" });
  }
  if (/风|大风/.test(cond) || Number(src.windLevel || 0) >= 4) {
    badges.push({ id: "wind", label: "防风外套" });
  }
  const swing = low !== null && high !== null ? Math.round(high - low) : 0;
  if (swing >= 8) {
    badges.push({ id: "swing", label: `温差 ${swing}℃ 建议洋葱穿法` });
  }
  if (temp !== null && temp >= 30) {
    badges.push({ id: "heat", label: "清凉防晒" });
  } else if (temp !== null && temp <= 8) {
    badges.push({ id: "cold", label: "注意保暖" });
  }

  const tempRangeText = low !== null && high !== null ? `${Math.round(low)}°~${Math.round(high)}°C` : "";
  const currentTempText = temp !== null ? `${Math.round(temp)}°C` : "--";
  const summaryLine = [city, cond, currentTempText, tempRangeText].filter(Boolean).join(" · ");

  return {
    city,
    condition: cond,
    currentTempText,
    tempRangeText,
    temperatureSwing: swing,
    badges,
    summaryLine
  };
}

module.exports = {
  parseTempNumber,
  presentHomeWeather
};
