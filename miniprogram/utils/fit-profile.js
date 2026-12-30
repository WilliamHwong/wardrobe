// Pure body-proportion & silhouette styling advisor (positive, constructive tailoring tips).
"use strict";

function parseBodyMeasures(userProfile) {
  const profile = userProfile && typeof userProfile === "object" ? userProfile : {};
  const hMatch = String(profile.height || "").match(/\d+(?:\.\d+)?/);
  const wMatch = String(profile.weight || "").match(/\d+(?:\.\d+)?/);
  const heightCm = hMatch ? Number(hMatch[0]) : 0;
  const weightKg = wMatch ? Number(wMatch[0]) : 0;
  const valid = heightCm >= 120 && heightCm <= 230 && weightKg >= 30 && weightKg <= 200;
  const bmi = valid ? Math.round((weightKg / ((heightCm / 100) * (heightCm / 100))) * 10) / 10 : 0;
  const gender = String(profile.gender || "female").trim().toLowerCase() === "male" ? "male" : "female";
  return { valid, heightCm, weightKg, bmi, gender };
}

function buildFitStylingGuide(userProfile) {
  const m = parseBodyMeasures(userProfile);
  if (!m.valid) {
    return {
      ready: false,
      silhouetteTag: "待完善身形数据",
      tips: [],
      summaryText: "填写身高体重后自动解锁专属版型与比例穿搭建议"
    };
  }

  const tags = [];
  const tips = [];

  if ((m.gender === "female" && m.heightCm < 160) || (m.gender === "male" && m.heightCm < 170)) {
    tags.push("高腰显比例");
    tips.push("优先高腰下装 + 短款上衣或塞衣角，轻松拉长腿部线条");
  } else if ((m.gender === "female" && m.heightCm >= 170) || (m.gender === "male" && m.heightCm >= 180)) {
    tags.push("长款垂坠气场");
    tips.push("长款风衣、阔腿垂感西裤与层次叠穿能很好发挥身高优势");
  } else {
    tags.push("黄金三七比例");
    tips.push("适度收腰与利落九分裤长最能凸显清爽协调比例");
  }

  if (m.bmi < 19) {
    tags.push("微廓形立体感");
    tips.push("挺括面料、微落肩剪裁与轻叠穿能增加整体立体层次");
  } else if (m.bmi >= 24) {
    tags.push("H型利落线条");
    tips.push("V领/方领与H型直筒垂感外套能自然拉长纵向视觉线条");
  } else {
    tags.push("松弛修身皆宜");
    tips.push("上松下紧或上紧下松的松弛对比感最显高级耐看");
  }

  return {
    ready: true,
    heightCm: m.heightCm,
    weightKg: m.weightKg,
    silhouetteTag: tags.join(" · "),
    tips,
    summaryText: `${tags.join(" · ")}：${tips[0]}`
  };
}

module.exports = {
  parseBodyMeasures,
  buildFitStylingGuide
};
