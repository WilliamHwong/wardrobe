# Architecture & Engineering Moat

This document explains the production engineering mechanisms that make **AI Wardrobe** (`wardrobe` + `wardrobe-api`) resilient, cost-safe, and difficult to replicate as a naive AI wrapper.

## 1. Breaking the WeChat CloudBase 60-Second Hard Limit Without Double-Billing

- **Dynamic Warm-Instance Deadline (`aiGateway/index.js`)**: Every invocation computes a fresh deadline via `context.getRemainingTimeInMillis()` minus a safety margin, ensuring clean structured JSON error returns before the platform forcibly kills the process (`ret=-3`).
- **Dual Transparent Processing Architecture**:
  - **Mode A (`fastapi` → `wardrobe-api`)**: Offloads long-running image generation to FastAPI background tasks with deterministic `taskKey = HMAC(user_hash, item_id)`, zero-double-charge `resume`, `attempt_id`-guarded `recreate`, and `GENERATION_UNCERTAIN` blocking accidental resubmission.
  - **Mode B (`aliyun-dashscope`)**: Splits async submission, polling, pure-JS border flood-fill alpha matting + despill + centered studio padding, and vision attribute parsing into four `<60s` steps with zero external servers required.

## 2. Studio-Grade Alpha Matting & Zero-Cost Pre-Cutout Screening

- **Corner Transparency & Format Validation**: Rejects opaque, empty, malformed, or partially-matted PNG/WebP outputs before polluting cloud storage.
- **Anti-Halo Despill & Uniform Padding**: Removes bright background fringe pixels so transparent garments look crisp across all **14 WCAG AA themes** (including `obsidian` and `midnight` dark modes).
- **Perceptual dHash Deduplication (`POST /v1/wardrobe/ingest-check`)**: Screens blurry, dark, or near-duplicate garment photos locally via 64-bit Pillow `dHash` before spending upstream AI cutout quota.

## 3. Defense-in-Depth Security & Compliance

- Short-lived HMAC-SHA256 relay tokens with one-time nonces and zero-downtime dual-key rotation (`RELAY_SIGNING_SECRET_PREVIOUS`).
- Trusted reverse-proxy CIDR allowlist (`TRUSTED_PROXIES`), full-spectrum SSRF protection (CGNAT, Cloud IMDS, NAT64, 6to4, peer-IP anti-DNS-rebinding, first-chunk PNG/JPEG/WEBP magic-byte sniffing), per-IP 401 brute-force cooldown (`AuthFailureGuard`), OWASP API security headers, and offline secret-entropy auditing in both `env_doctor` and `aiGateway envCheck`.
- Built-in WeChat `msgSecCheck` (v2) + `imgSecCheck` moderation on community publishing.

## 4. Personal Aesthetic Feedback Flywheel & Dual-License Boundaries

- **Implicit Preference Learning (`utils/taste-profile.js` + `app/taste_scoring.py`)**: Learns user-specific color, style, item, and scene affinity from everyday actions (`wear_confirm` +3, `slot_replace` -1/+1.5, `batch_skip` -2) to personalize outfit ranking over time.
- **AGPL-3.0 + Commercial Separation (`app/vton_contract.py`)**: Open-source core stays complete and self-hostable under GNU AGPL-3.0, while optional proprietary Virtual Try-On (VTON) providers plug in cleanly via the `TryOnProvider` contract with mandatory biometric consent and AI-generated content provenance metadata.
