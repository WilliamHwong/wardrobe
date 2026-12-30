// Pure formatter for live aiGateway `envCheck` probe results in Profile diagnostics.
"use strict";

function describeTransparentProvider(provider) {
  const normalized = String(provider || "").trim().toLowerCase();
  if (normalized === "fastapi") return "模式 A（FastAPI 配套服务）";
  if (normalized === "aliyun-dashscope") return "模式 B（阿里云直连免后端）";
  return "未配置抠图通道";
}

function formatEnvCheckResult(payload, error) {
  if (error) {
    const msg = String((error && (error.errMsg || error.message)) || error || "调用失败").slice(0, 80);
    return {
      checked: true,
      ok: false,
      summary: "云端探活失败",
      rows: [
        {
          label: "aiGateway 探活",
          value: msg.includes("cloud") ? "未连接云开发环境" : `调用异常：${msg}`,
          ok: false
        }
      ]
    };
  }

  if (!payload || typeof payload !== "object") {
    return {
      checked: true,
      ok: false,
      summary: "返回结构异常",
      rows: [
        {
          label: "aiGateway 探活",
          value: "未收到有效响应体",
          ok: false
        }
      ]
    };
  }

  const missing = Array.isArray(payload.missing) ? payload.missing.filter(Boolean) : [];
  const securityWarnings = Array.isArray(payload.securityWarnings) ? payload.securityWarnings.filter(Boolean) : [];
  const ok = Boolean(payload.ok) && missing.length === 0;
  const provider =
    payload.transparentProvider ||
    (payload.wardrobeTransparentRoute && payload.wardrobeTransparentRoute.provider) ||
    payload.provider ||
    "";
  const build = String(payload.build || "").trim();

  const rows = [
    {
      label: "云端 aiGateway 状态",
      value: ok ? `配置完整${build ? ` (${build})` : ""}` : `缺少 ${missing.length} 项环境变量`,
      ok
    },
    {
      label: "透明底抠图模式",
      value: describeTransparentProvider(provider),
      ok: Boolean(provider) && provider !== "disabled"
    }
  ];

  if (missing.length > 0) {
    rows.push({
      label: "缺失配置项",
      value: missing.slice(0, 4).join("、") + (missing.length > 4 ? ` 等 ${missing.length} 项` : ""),
      ok: false
    });
  }

  if (securityWarnings.length > 0) {
    rows.push({
      label: "云端安全体检",
      value: `${securityWarnings.length} 项提醒：${securityWarnings[0]}`,
      ok: false
    });
  } else if (Array.isArray(payload.securityWarnings)) {
    rows.push({
      label: "云端安全体检",
      value: "密钥与网关安全检查通过",
      ok: true
    });
  }

  const allHealthy = ok && securityWarnings.length === 0;
  return {
    checked: true,
    ok: allHealthy,
    summary: !ok ? `待补齐 ${missing.length} 项` : securityWarnings.length > 0 ? `${securityWarnings.length} 项安全提醒` : "云端环境就绪",
    rows
  };
}

module.exports = {
  describeTransparentProvider,
  formatEnvCheckResult
};
