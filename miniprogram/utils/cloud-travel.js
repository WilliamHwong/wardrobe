// Travel plan persistence domain for CloudBase.
"use strict";

const { defaultState, travelPlan, normalizeDefaultImageRef } = require("./data");
const {
  getDb,
  clone,
  maskText,
  logInfo,
  logError,
  withTimeout,
  getItemTimestamp,
  fetchPagedCollectionDocs
} = require("./cloud-core");

const TRAVEL_PLAN_COLLECTION = "travel_plans";

function normalizeTravelWeatherBadge(value) {
  const badge = String(value || "").trim();
  return badge === "进行中" ? "Ongoing" : badge;
}

function sanitizeTravelPlan(plan) {
  const template = clone(travelPlan);
  const source = plan || {};
  const days = Array.isArray(source.days) && source.days.length ? source.days : template.days;
  const packingItems =
    Array.isArray(source.packingItems) && source.packingItems.length
      ? source.packingItems
      : template.packingItems;

  return {
    title: source.title || template.title,
    city: source.city || "",
    startDate: source.startDate || "",
    endDate: source.endDate || "",
    duration: source.duration || template.duration,
    weather: source.weather || template.weather,
    weatherBadge: normalizeTravelWeatherBadge(source.weatherBadge || template.weatherBadge),
    days: clone(days).map((day) =>
      Object.assign({}, day, {
        image: normalizeDefaultImageRef(day && day.image),
        outfitItemIds: Array.isArray(day && day.outfitItemIds)
          ? day.outfitItemIds.map((item) => String(item || "").trim()).filter(Boolean)
          : []
      })
    ),
    packingItems: clone(packingItems),
    currentDay: String(source.currentDay || "1"),
    importedTravelLook: source.importedTravelLook || "",
    importedDayId: String(source.importedDayId || ""),
    packing: Object.assign({}, defaultState.packing, source.packing || {})
  };
}

function normalizeTravelPlanDoc(record) {
  if (!record) return null;
  return Object.assign({ id: record._id || "" }, sanitizeTravelPlan(record));
}

async function fetchTravelPlans(openId) {
  const db = getDb();
  if (!db || !openId) {
    logInfo("travelPlan:skip fetch", { databaseReady: !!db, openId: maskText(openId) });
    return [];
  }

  logInfo("travelPlan:fetch start", { openId: maskText(openId) });
  const collection = db.collection(TRAVEL_PLAN_COLLECTION);

  try {
    let records = await fetchPagedCollectionDocs(
      collection,
      { userOpenId: openId },
      "GET_TRAVEL_PLANS",
      { orderByField: "updatedAt", orderByDirection: "desc" }
    );

    if (!records.length) {
      records = await fetchPagedCollectionDocs(
        collection,
        { _openid: openId },
        "GET_TRAVEL_PLANS_LEGACY",
        { orderByField: "updatedAt", orderByDirection: "desc" }
      );
    }

    const plans = records
      .map(normalizeTravelPlanDoc)
      .filter(Boolean)
      .sort((left, right) => getItemTimestamp(right.updatedAt) - getItemTimestamp(left.updatedAt));
    logInfo("travelPlan:fetch success", { openId: maskText(openId), count: plans.length });
    return plans;
  } catch (error) {
    logError("travelPlan:fetch failed", error, { openId: maskText(openId) });
    throw error;
  }
}

async function createTravelPlan(plan, openId) {
  const db = getDb();
  if (!db || !openId) {
    const error = new Error("CREATE_TRAVEL_PLAN_UNAVAILABLE");
    logError("travelPlan:create unavailable", error, { databaseReady: !!db, openId: maskText(openId) });
    throw error;
  }

  const payload = sanitizeTravelPlan(plan);
  const collection = db.collection(TRAVEL_PLAN_COLLECTION);
  logInfo("travelPlan:create start", { openId: maskText(openId), title: payload.title });

  try {
    const result = await withTimeout(
      collection.add({
        data: Object.assign({}, payload, {
          userOpenId: openId,
          createdAt: db.serverDate(),
          updatedAt: db.serverDate()
        })
      }),
      "CREATE_TRAVEL_PLAN"
    );

    const createdPlan = Object.assign({ id: result && result._id ? result._id : "" }, payload);
    logInfo("travelPlan:create success", { openId: maskText(openId), planId: createdPlan.id });
    return createdPlan;
  } catch (error) {
    logError("travelPlan:create failed", error, { openId: maskText(openId), title: payload.title });
    throw error;
  }
}

async function updateTravelPlan(planId, patch, openId) {
  const db = getDb();
  if (!db || !openId || !planId) {
    logInfo("travelPlan:skip update", { databaseReady: !!db, openId: maskText(openId), planId: planId || "" });
    return null;
  }

  const nextPatch = Object.assign({}, patch || {});
  if (Array.isArray(nextPatch.days) || Array.isArray(nextPatch.packingItems)) {
    const mergedPlan = sanitizeTravelPlan(Object.assign({}, travelPlan, nextPatch));
    if (Array.isArray(nextPatch.days)) nextPatch.days = mergedPlan.days;
    if (Array.isArray(nextPatch.packingItems)) nextPatch.packingItems = mergedPlan.packingItems;
  }
  if (nextPatch.packing) {
    nextPatch.packing = Object.assign({}, defaultState.packing, nextPatch.packing);
  }
  if (Object.prototype.hasOwnProperty.call(nextPatch, "currentDay")) {
    nextPatch.currentDay = String(nextPatch.currentDay || "1");
  }

  const collection = db.collection(TRAVEL_PLAN_COLLECTION);
  logInfo("travelPlan:update start", { openId: maskText(openId), planId });

  try {
    await withTimeout(
      collection.doc(planId).update({
        data: Object.assign({}, nextPatch, { updatedAt: db.serverDate() })
      }),
      "UPDATE_TRAVEL_PLAN"
    );
    logInfo("travelPlan:update success", { openId: maskText(openId), planId });
    return true;
  } catch (error) {
    logError("travelPlan:update failed", error, { openId: maskText(openId), planId });
    throw error;
  }
}

async function deleteTravelPlan(planId, openId) {
  const db = getDb();
  if (!db || !openId || !planId) {
    logInfo("travelPlan:skip delete", { databaseReady: !!db, openId: maskText(openId), planId: planId || "" });
    return null;
  }

  const collection = db.collection(TRAVEL_PLAN_COLLECTION);
  logInfo("travelPlan:delete start", { openId: maskText(openId), planId });

  try {
    await withTimeout(collection.doc(planId).remove(), "DELETE_TRAVEL_PLAN");
    logInfo("travelPlan:delete success", { openId: maskText(openId), planId });
    return true;
  } catch (error) {
    logError("travelPlan:delete failed", error, { openId: maskText(openId), planId });
    throw error;
  }
}

module.exports = {
  TRAVEL_PLAN_COLLECTION,
  sanitizeTravelPlan,
  normalizeTravelPlanDoc,
  fetchTravelPlans,
  createTravelPlan,
  updateTravelPlan,
  deleteTravelPlan
};
