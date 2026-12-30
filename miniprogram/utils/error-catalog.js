// Unified structured error-code catalog for CloudBase deployment troubleshooting.
"use strict";

const ERROR_CATALOG = {
  AI_GATEWAY_MISSING_ENV_WARDROBE_TRANSPARENT_BASE_URL: {
    group: "gateway-fastapi",
    retryable: false,
    userMessage: "网关缺少透明图服务地址配置",
    fixHint: "在云函数 aiGateway 环境变量中设置 WARDROBE_TRANSPARENT_BASE_URL（HTTPS 根地址，不含路径）"
  },
  AI_GATEWAY_MISSING_ENV_RELAY_SIGNING_SECRET: {
    group: "gateway-fastapi",
    retryable: false,
    userMessage: "网关缺少签名密钥配置",
    fixHint: "在 aiGateway 与 wardrobe-api 两端配置相同的 RELAY_SIGNING_SECRET"
  },
  AI_GATEWAY_MISSING_ENV_ARCAI_HOST: {
    group: "gateway-vision",
    retryable: false,
    userMessage: "网关缺少视觉推理接口地址",
    fixHint: "在 aiGateway 环境变量中配置 ARCAI_HOST（HTTPS OpenAI 兼容根地址）"
  },
  AI_GATEWAY_MISSING_ENV_ALIYUN_IMAGE_BASE_URL: {
    group: "gateway-aliyun",
    retryable: false,
    userMessage: "网关缺少阿里云图生图接口地址",
    fixHint: "在 aiGateway 配置 ALIYUN_IMAGE_BASE_URL 与 ALIYUN_TASK_BASE_URL"
  },
  AI_GATEWAY_MISSING_ENV_ALIYUN_API_KEY: {
    group: "gateway-aliyun",
    retryable: false,
    userMessage: "网关缺少阿里云 API Key",
    fixHint: "在 aiGateway 环境变量中设置 ALIYUN_API_KEY 与 ALIYUN_IMAGE_MODEL"
  },
  AI_GATEWAY_NO_TIME_BUDGET: {
    group: "runtime",
    retryable: true,
    userMessage: "云函数剩余执行时间不足，请稍后重试",
    fixHint: "在微信云开发控制台将 aiGateway 与 wardrobeMatting_Worker 超时时间调至 60 秒，并设 AI_GATEWAY_FUNCTION_TIMEOUT_MS=60000"
  },
  WEATHER_API_URL_MISSING: {
    group: "weather",
    retryable: false,
    userMessage: "天气服务接口未配置",
    fixHint: "在 weatherNow 配置 WEATHER_API_URL + API_KEY，或设 WEATHER_PROVIDER=open-meteo + OPEN_METEO_BASE_URL"
  },
  REVERSE_GEOCODE_API_URL_MISSING: {
    group: "weather",
    retryable: false,
    userMessage: "逆地理编码接口未配置",
    fixHint: "在 reverseGeocode 环境变量中配置 GEOCODE_API_URL 与 API_KEY"
  },
  AI_GATEWAY_FASTAPI_AUTH_TEMPORARILY_BLOCKED: {
    group: "gateway-security",
    retryable: true,
    userMessage: "签名鉴权连续失败，已触发临时安全冷却，请稍后再试",
    fixHint: "核对云函数 aiGateway 与 wardrobe-api 两端 RELAY_SIGNING_SECRET 是否一致（支持 RELAY_SIGNING_SECRET_PREVIOUS 平滑轮换）"
  },
  AUTH_TEMPORARILY_BLOCKED: {
    group: "gateway-security",
    retryable: true,
    userMessage: "鉴权触发临时冷却保护，请稍后再试",
    fixHint: "检查 RELAY_SIGNING_SECRET 配置与服务器时钟同步，或稍后重试"
  },
  AI_GATEWAY_FASTAPI_RATE_LIMITED: {
    group: "gateway-security",
    retryable: true,
    userMessage: "请求过于频繁，请稍等片刻再试",
    fixHint: "已命中 wardrobe-api 限流策略，可根据业务规模调整 RATE_LIMIT_PER_MIN / IP_RATE_LIMIT_PER_MIN"
  },
  AI_GATEWAY_FASTAPI_HTTP_429: {
    group: "gateway-security",
    retryable: true,
    userMessage: "当前请求较频繁，请稍后重试",
    fixHint: "检查 wardrobe-api 限流或 AUTH_FAIL_BAN_THRESHOLD 封禁窗口"
  },
  AI_GATEWAY_FASTAPI_PAYLOAD_TOO_LARGE: {
    group: "gateway-security",
    retryable: false,
    userMessage: "上传图片体积超出服务上限，请压缩后重试",
    fixHint: "检查 wardrobe-api 的 MAX_UPLOAD_BYTES 配置或小程序端压缩参数"
  },
  AI_GATEWAY_FASTAPI_HTTP_413: {
    group: "gateway-security",
    retryable: false,
    userMessage: "请求体过大被服务端拦截，请换一张较小的图片",
    fixHint: "wardrobe-api 前置 Content-Length 守卫已拦截超大上传，请控制图片在 8MB 以内"
  },
  AI_GATEWAY_INVALID_USER_HASH: {
    group: "gateway-security",
    retryable: false,
    userMessage: "用户标识校验失败，请重新登录后重试",
    fixHint: "确认调用方传入了有效的用户 openId / user_hash"
  },
  AI_GATEWAY_INVALID_ITEM_ID: {
    group: "gateway-security",
    retryable: false,
    userMessage: "单品标识格式非法，已拒绝请求",
    fixHint: "itemId 不得包含路径穿越字符（..）或换行控制字符"
  }
};

function lookupErrorCode(code) {
  const key = String(code || "").trim().toUpperCase();
  return ERROR_CATALOG[key] || null;
}

function listErrorGroups() {
  const groups = new Set();
  Object.keys(ERROR_CATALOG).forEach((code) => groups.add(ERROR_CATALOG[code].group));
  return Array.from(groups);
}

function formatUserMessage(code, fallback) {
  const entry = lookupErrorCode(code);
  if (entry) return entry.userMessage;
  return String(fallback || code || "操作失败，请稍后重试").trim();
}

module.exports = {
  ERROR_CATALOG,
  lookupErrorCode,
  listErrorGroups,
  formatUserMessage
};
