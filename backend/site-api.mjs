import { recordTrialTask } from "./trial-task.mjs";

// The site's own API, mounted ahead of the static assets in worker.mjs.
// Request/response shapes follow .shipsite/plan/backend-contract.md; storage
// follows owner-accounts.md exactly (shipsite_contact_messages, shipsite_events
// in the D1 bound as DB). This launch is free-first: no sign-in, no checkout
// (publicSalesAllowed false). The auth and entitlement paths below exist so
// every route answers its contract shape today and lights up unchanged when
// the platform binds Google sign-in and the owner adds REPLICATE_API_TOKEN.

const PLAN_ALLOWANCES = {
  free: { price_usd: 0, billing_period: null, ai_generations_per_month: 0, max_export_px: 512, watermark: false, commercial_use: false, priority_lane: false },
  "ai-pro-monthly": { price_usd: 9, intro_first_month_usd: 2.9, billing_period: "month", ai_generations_per_month: 40, max_export_px: 1024, watermark: false, commercial_use: true, priority_lane: true },
  "ai-pro-yearly": { price_usd: 90, per_month_usd: 7.5, billing_period: "year", ai_generations_per_month: 40, max_export_px: 1024, watermark: false, commercial_use: true, priority_lane: true },
  "ai-pack-10": { price_usd: 5, credits: 10, credits_expire: false, billing_period: null, ai_generations_per_month: 0, max_export_px: 1024, watermark: false, commercial_use: true, priority_lane: false },
  "ai-pack-30": { price_usd: 12, credits: 30, credits_expire: false, billing_period: null, ai_generations_per_month: 0, max_export_px: 1024, watermark: false, commercial_use: true, priority_lane: true },
};

// Names only the Worker's own code may write (owner-accounts.md). A browser
// POST carrying one of these is refused with 400 and stored as nothing.
const SERVER_ONLY_EVENTS = new Set([
  "trial_task", "purchase", "refund", "paid_task", "checkout_started", "checkout_completed",
  "checkout_expired", "payment_failed",
]);
const EVENT_NAME = /^[a-z][a-z0-9_]{1,39}$/;

// ---- small helpers ----------------------------------------------------

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders },
  });
}

function hexId(prefix) {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let hex = "";
  for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
  return prefix + hex;
}

function visitorKey(request) {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  return ip;
}

// In-Worker rate limiting (owner-accounts: the Worker's own coverage).
const rateBuckets = new Map();
function rateLimited(key, max, windowMs) {
  const now = Date.now();
  const list = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    rateBuckets.set(key, list);
    return true;
  }
  list.push(now);
  rateBuckets.set(key, list);
  if (rateBuckets.size > 8000) rateBuckets.clear();
  return false;
}

function probeHeaders(request) {
  return request.headers.has("x-shipsite-probe") || request.headers.has("x-shipsite-qa-visit");
}

async function readJson(request) {
  try {
    const data = await request.json();
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

function refererPath(request) {
  try {
    const referer = request.headers.get("referer");
    return referer ? new URL(referer).pathname : "/";
  } catch {
    return "/";
  }
}

// ---- D1 helpers -------------------------------------------------------

async function accountFor(request, env) {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = /(?:^|;\s*)shipsite_session=([A-Za-z0-9_-]{10,128})/.exec(cookie);
  if (!match || !env.DB) return null;
  const row = await env.DB
    .prepare("SELECT account_id, email, expires_at FROM sessions WHERE session_token = ?")
    .bind(match[1])
    .first();
  if (!row) return null;
  if (row.expires_at && new Date(String(row.expires_at)).getTime() < Date.now()) return null;
  return row;
}

// Latest settled order decides the entitlement. Dormant until sign-in and
// checkout go live; fails safe to the free tier.
async function entitlementFor(env, accountId) {
  const order = await env.DB
    .prepare("SELECT plan, status FROM pay_orders WHERE account_id = ? AND status = 'settled' ORDER BY created_at DESC LIMIT 1")
    .bind(accountId)
    .first();
  if (!order || !PLAN_ALLOWANCES[String(order.plan)]) return { tier: "free", plan: null };
  return { tier: String(order.plan), plan: String(order.plan) };
}

async function remainingGenerations(env, accountId, tier) {
  const allowance = PLAN_ALLOWANCES[tier];
  if (!allowance || !allowance.ai_generations_per_month) return null;
  const period = new Date().toISOString().slice(0, 7);
  const row = await env.DB
    .prepare("SELECT count FROM usage_meter WHERE account_id = ? AND period = ?")
    .bind(accountId, period)
    .first();
  const used = row && typeof row.count === "number" ? row.count : 0;
  return Math.max(0, allowance.ai_generations_per_month - used);
}

// Worker-authored events carry evs_ ids straight into shipsite_events.
async function writeServerEvent(env, name, props) {
  if (!env.DB) return;
  const payload = { ...(props ?? {}) };
  if (env.SHIPSITE_EVENT_VERSION) payload.site_version_id = env.SHIPSITE_EVENT_VERSION;
  await env.DB
    .prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(hexId("evs_"), name, "/api", JSON.stringify(payload), new Date().toISOString(), "")
    .run();
}

// ---- routes -----------------------------------------------------------

// GET /api/pay/plan — probe-safe: always 200, signed-out visitors get the
// free tier (null remaining), and every tier's real allowances per the
// pricing contract.
async function payPlan(request, env) {
  if (rateLimited(`plan:${visitorKey(request)}`, 60, 60_000)) return json({ error: "rate_limited" }, 429);
  let tier = "free";
  let remaining = null;
  let period = null;
  const account = env.DB ? await accountFor(request, env) : null;
  if (account) {
    const entitlement = await entitlementFor(env, String(account.account_id));
    tier = entitlement.tier;
    remaining = await remainingGenerations(env, String(account.account_id), tier);
    period = remaining === null ? null : "month";
  }
  return json({
    tier,
    ai_generations_remaining: remaining,
    allowance_period: period,
    plans: Object.entries(PLAN_ALLOWANCES).map(([id, allowance]) => ({ id, ...allowance })),
    checkout_enabled: false,
  });
}

function paymentKeysBound(env) {
  if (env.SHIPSITE_ENVIRONMENT === "preview") {
    return Boolean(env.PAYMENT_TEST_PRIVATE_KEY);
  }
  return Boolean(env.PAYMENT_PRIVATE_KEY);
}

// GET /api/pay/status — read-only facts for the owner/QA.
function payStatus(env) {
  return json({
    keysBound: paymentKeysBound(env),
    mode: env.SHIPSITE_ENVIRONMENT === "preview" ? "test" : "live",
    project: env.SHIPSITE_PROJECT_ID ?? null,
    products: [],
    checkoutEnabled: false,
  });
}

// Sales are paused (publicSalesAllowed false): nobody can buy, so checkout,
// return and portal never start a payment. Visitor-openable addresses answer
// with a redirect to a human page, never raw JSON.
async function payCheckout(request, env) {
  if (rateLimited(`checkout:${visitorKey(request)}`, 10, 3_600_000)) return json({ error: "rate_limited" }, 429);
  const plan = new URL(request.url).searchParams.get("plan");
  if (!paymentKeysBound(env)) return json({ error: "payment_not_connected" }, 503);
  if (plan && !PLAN_ALLOWANCES[plan]) {
    await writeServerEvent(env, "checkout_error", { reason: "invalid_plan", probe: probeHeaders(request) ? 1 : undefined });
    return json({ error: "invalid_plan" }, 400);
  }
  return json({ error: "payment_not_connected" }, 503);
}

function payRedirect() {
  return new Response(null, { status: 302, headers: { Location: "/pricing/", "Cache-Control": "no-store" } });
}

// POST /api/pay/webhook — HMAC-verified with this environment's Waffo key.
// A wrong signature is refused 400 even while checkout is unavailable.
async function payWebhook(request, env) {
  const raw = await request.text();
  const secret = env.SHIPSITE_ENVIRONMENT === "preview" ? env.PAYMENT_TEST_PRIVATE_KEY : env.PAYMENT_PRIVATE_KEY;
  if (!secret) return json({ error: "invalid_signature" }, 400);
  const event = await readJson(new Request("https://x/", { method: "POST", body: raw }));
  const signature = String(event?.signature ?? "");
  if (!/^[a-f0-9]{64}$/i.test(signature)) return json({ error: "invalid_signature" }, 400);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw.replace(/"?signature"\s*:\s*"[a-f0-9]{64}"\s*,?/, "")));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex !== signature.toLowerCase()) return json({ error: "invalid_signature" }, 400);
  // Sales are paused: there are no orders of this project to settle. A valid
  // notification is acknowledged without side effects (no grant, no row).
  return json({ ok: true });
}

// ---- AI model selection -------------------------------------------------
// The owner's connected AI account is the Replicate token this route charges
// (backend-contract.md). Model selection must never stall the way the owner
// saw it stall ("没能从已连接的 AI 账号中选到可用模型"): no request depends on
// a hand-pinned version. Candidates are read from the connected account at
// request time — the account's own image-output models first, then the
// official image models the same token can run — and the first candidate
// that actually finishes a generation is kept as the account's model for ten
// minutes. "Usable" is proven by the run itself, never by a name.
const IMAGE_MODEL_FALLBACKS = [
  "black-forest-labs/flux-schnell",
  "black-forest-labs/flux-dev",
  "stability-ai/stable-diffusion-3.5-large",
];
const selectedModels = new Map(); // REPLICATE_API_TOKEN -> winning candidate

function imageOutputSchema(schema) {
  const text = JSON.stringify(schema?.components?.schemas?.Output ?? schema ?? {});
  return /"uri"|"image"/i.test(text);
}

// Shape the request to what the selected model accepts: explicit pixel size
// where the schema has width/height, a square aspect ratio where it only
// takes aspect_ratio, prompt alone otherwise (the official image models
// require nothing but the prompt).
export function inputShapeFor(schema, size) {
  const properties = schema?.components?.schemas?.Input?.properties ?? {};
  if ("width" in properties) return "height" in properties ? { width: size, height: size } : { width: size };
  if ("aspect_ratio" in properties) return { aspect_ratio: "1:1" };
  return {};
}

async function replicateGet(url, token) {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  });
  return response.ok ? response.json() : null;
}

export async function modelCandidates(env) {
  const token = env.REPLICATE_API_TOKEN;
  if (!token) return [];
  if (env.REPLICATE_MODEL_VERSION) {
    return [{ version: env.REPLICATE_MODEL_VERSION, schema: null, at: Date.now(), source: "pinned" }];
  }
  const cached = selectedModels.get(token);
  if (cached && Date.now() - cached.at < 600_000) return [cached];
  const candidates = [];
  const own = await replicateGet("https://api.replicate.com/v1/models", token);
  for (const model of own?.results ?? []) {
    const schema = model?.latest_version?.openapi_schema ?? null;
    const version = model?.latest_version?.id;
    if (version && imageOutputSchema(schema)) candidates.push({ version, schema, at: Date.now(), source: "account" });
    if (candidates.length >= 3) return candidates;
  }
  for (const slug of IMAGE_MODEL_FALLBACKS) {
    const model = await replicateGet(`https://api.replicate.com/v1/models/${slug}`, token);
    const version = model?.latest_version?.id;
    if (version) candidates.push({ version, schema: model?.latest_version?.openapi_schema ?? null, at: Date.now(), source: "official" });
    if (candidates.length >= 3) break;
  }
  return candidates;
}

// The platform's trial-task metering at final settlement (owner-accounts.md):
// production + real visitors only. The route cannot observe the provider's
// actual charge, so cost, allowance, hit and coveredFrom stay null rather
// than estimates.
async function settleTrialTask(env, request, jobId, outcome) {
  if (!env.DB) return;
  try {
    await recordTrialTask(env.DB, {
      projectId: env.SHIPSITE_PROJECT_ID,
      jobId,
      completedAt: new Date().toISOString(),
      outcome,
      access: "paid",
      costMicros: null,
      allowance: null,
      hit: null,
      coveredFrom: null,
      analyticsAllowed: true,
      production: env.SHIPSITE_ENVIRONMENT === "production",
      realVisitor: !probeHeaders(request),
      probe: probeHeaders(request),
      test: env.SHIPSITE_ENVIRONMENT === "preview",
      sample: false,
    });
  } catch {}
}

// POST /api/ai/generate — contract order: rate limit, auth, plan, key, run.
async function aiGenerate(request, env) {
  const jobId = hexId("job_");
  if (rateLimited(`ai:${visitorKey(request)}`, 5, 60_000)) return json({ error: "rate_limited" }, 429);
  const account = env.DB ? await accountFor(request, env) : null;
  if (!account) return json({ error: "auth_required" }, 401);
  const entitlement = await entitlementFor(env, String(account.account_id));
  if (entitlement.tier === "free") {
    return json({ error: "plan_required", detail: "AI generations are included in AI Pro and credit packs." }, 402);
  }
  if (!env.REPLICATE_API_TOKEN) return json({ error: "REPLICATE_API_TOKEN_not_connected" }, 503);
  const body = await readJson(request);
  const furcode = String(body?.furcode ?? "");
  const size = Number(body?.size ?? 0);
  const prompt = String(body?.prompt ?? "").slice(0, 400);
  if (!/^[0-9]{3}$/.test(furcode) || (size !== 512 && size !== 1024)) {
    return json({ error: "invalid_request", detail: "furcode must be three digits 0-9; size must be 512 or 1024." }, 400);
  }
  const candidates = await modelCandidates(env);
  if (!candidates.length) {
    return json({ error: "model_not_available", detail: "The connected AI account has no usable image model." }, 503);
  }

  const started = Date.now();
  try {
    const promptText = prompt || `cute 2D ape avatar portrait, fur code ${furcode}, square chat profile picture`;
    let settled = null;
    let lastError = "no_usable_model";
    for (const candidate of candidates) {
      const response = await fetch("https://api.replicate.com/v1/predictions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.REPLICATE_API_TOKEN}`,
          "Content-Type": "application/json",
          Prefer: "wait=55",
        },
        body: JSON.stringify({
          version: candidate.version,
          input: { prompt: promptText, ...inputShapeFor(candidate.schema, size) },
        }),
        signal: AbortSignal.timeout(58_000),
      });
      if (!response.ok) {
        lastError = `replicate_${response.status}`;
        continue;
      }
      const attempt = await response.json();
      const output = Array.isArray(attempt.output) ? attempt.output[0] : attempt.output;
      if (attempt.status !== "succeeded" || typeof output !== "string") {
        lastError = attempt.status === "failed" ? "model_failed" : "not_ready";
        continue;
      }
      settled = { output };
      selectedModels.set(env.REPLICATE_API_TOKEN, candidate);
      break;
    }
    if (!settled) throw new Error(lastError);
    const output = settled.output;
    const image = await fetch(output, { signal: AbortSignal.timeout(20_000) });
    if (!image.ok) throw new Error(`image_${image.status}`);
    const buffer = await image.arrayBuffer();
    let bits = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bits += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    // Meter the settled generation (one row per account per period).
    const period = new Date().toISOString().slice(0, 7);
    await env.DB
      .prepare(
        `INSERT INTO usage_meter (account_id, period, count, resets_at) VALUES (?, ?, 1, ?)
         ON CONFLICT (account_id, period) DO UPDATE SET count = count + 1`,
      )
      .bind(String(account.account_id), period, `${period}-01`)
      .run();
    const remaining = await remainingGenerations(env, String(account.account_id), entitlement.tier);
    await writeServerEvent(env, "paid_task", {
      kind: "ai_generation", plan: entitlement.tier, size, ok: true, ms: Date.now() - started,
      test: env.SHIPSITE_ENVIRONMENT === "preview" ? true : undefined,
    });
    await settleTrialTask(env, request, jobId, "ok");
    return json({ image_b64: btoa(bits), credits_remaining: remaining });
  } catch (error) {
    // A failed run drops the cached model choice, so the next request
    // reselects from the account instead of retrying a stale winner.
    selectedModels.delete(env.REPLICATE_API_TOKEN);
    await writeServerEvent(env, "paid_task", {
      kind: "ai_generation", plan: entitlement.tier, ok: false,
      reason: String(error?.message ?? "error").slice(0, 40),
      test: env.SHIPSITE_ENVIRONMENT === "preview" ? true : undefined,
    });
    await settleTrialTask(env, request, jobId, "error");
    return json({ error: "generation_failed" }, 502);
  }
}

// POST /api/_site/contact — the message form's storage. Exact platform row
// shape: id "msg_" + 16 hex, path, payload JSON {name, email, message},
// created_at ISO. Five messages per visitor per hour.
async function contact(request, env) {
  if (rateLimited(`contact:${visitorKey(request)}`, 5, 3_600_000)) return json({ error: "rate_limited" }, 429);
  if (!env.DB) return json({ error: "storage_unavailable" }, 503);
  const body = await readJson(request);
  const name = String(body?.name ?? "").trim().slice(0, 120);
  const email = String(body?.email ?? "").trim().slice(0, 254);
  const message = String(body?.message ?? "").trim().slice(0, 5000);
  if (!email || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "invalid_message" }, 400);
  }
  const id = hexId("msg_");
  const path = typeof body?.path === "string" && body.path.startsWith("/") ? body.path.slice(0, 200) : refererPath(request);
  await env.DB
    .prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)")
    .bind(id, path, JSON.stringify({ name, email, message }), new Date().toISOString())
    .run();
  return json({ ok: true, id });
}

// POST /api/_site/events — the kit's first-party ingest. Refuses the
// payment/task names a browser must never write (400, stored as nothing).
async function events(request, env) {
  if (rateLimited(`events:${visitorKey(request)}`, 120, 60_000)) return json({ error: "rate_limited" }, 429);
  if (!env.DB) return json({ error: "storage_unavailable" }, 503);
  const body = await readJson(request);
  const name = String(body?.name ?? "");
  if (!EVENT_NAME.test(name)) return json({ error: "invalid_name" }, 400);
  if (SERVER_ONLY_EVENTS.has(name)) return json({ error: "server_only_event" }, 400);
  const rawProps = body?.props && typeof body.props === "object" ? body.props : {};
  const props = {};
  for (const [key, value] of Object.entries(rawProps).slice(0, 12)) {
    if (!/^[a-z0-9_]{1,40}$/.test(key)) continue;
    if (typeof value === "string" && value.length <= 120) props[key] = value;
    else if (typeof value === "number" && Number.isFinite(value)) props[key] = value;
    else if (typeof value === "boolean") props[key] = value;
  }
  if (probeHeaders(request)) props.probe = 1;
  const path = typeof body?.path === "string" && body.path.startsWith("/") ? body.path.slice(0, 200) : refererPath(request);
  const sid = typeof body?.sid === "string" && body.sid.length <= 64 ? body.sid : "";
  await env.DB
    .prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(hexId("evt_"), name, path, JSON.stringify(props), new Date().toISOString(), sid)
    .run();
  return json({ ok: true });
}

// ---- router -----------------------------------------------------------

export async function handleApiRequest(request, env, ctx) {
  let pathname = new URL(request.url).pathname;
  if (!pathname.startsWith("/api/")) return null;
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, "");
  const method = request.method;

  if (pathname === "/api/pay/plan" && method === "GET") return payPlan(request, env);
  if (pathname === "/api/pay/status" && method === "GET") return payStatus(env);

  if (pathname === "/api/pay/checkout") {
    if (method === "GET") return payRedirect();
    if (method === "POST") return payCheckout(request, env);
  }
  if (pathname === "/api/pay/return" || pathname === "/api/pay/portal") {
    if (method === "GET" || method === "HEAD") return payRedirect();
  }
  if (pathname === "/api/pay/webhook") {
    if (method === "GET") return payRedirect();
    if (method === "POST") return payWebhook(request, env);
  }
  if (pathname === "/api/ai/generate") {
    if (method === "GET") return new Response(null, { status: 302, headers: { Location: "/", "Cache-Control": "no-store" } });
    if (method === "POST") return aiGenerate(request, env);
  }
  if (pathname === "/api/_site/contact") {
    if (method === "GET") return new Response(null, { status: 302, headers: { Location: "/contact/", "Cache-Control": "no-store" } });
    if (method === "POST") return contact(request, env);
  }
  if (pathname === "/api/_site/events") {
    if (method === "GET") return new Response(null, { status: 302, headers: { Location: "/", "Cache-Control": "no-store" } });
    if (method === "POST") return events(request, env);
  }

  return json({ error: "not_found" }, 404);
}
