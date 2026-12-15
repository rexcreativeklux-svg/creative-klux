// developerApi.js
// ─────────────────────────────────────────────────────────────────────────────
// API keys, webhooks and MCP connect requests ("Creative Klux — API keys,
// webhooks & MCP (frontend guide)", Dec 14 2026).
//
// Base is /api/creativeklux-userend. Auth rides the shared axios instance's
// interceptor; the brand goes as X-Brand-Id (left out = the user's active brand
// on the server).
//
//   GET    /api-keys                                   {keys[]}
//   POST   /api-keys            {name, copilot_id?}    201 {key, api_key, message}
//   DELETE /api-keys/{id}                              {ok} · 404 {message}
//
//   GET    /webhooks/events                            {ok, events[{event, group, label}]}
//   GET    /webhooks                                   {ok, webhooks[]}
//   POST   /webhooks            {url, events, description?}  201 {ok, webhook, secret, message}
//   PATCH  /webhooks/{id}       {url?, events?, description?, is_active?}  {ok, webhook}
//   DELETE /webhooks/{id}                              {ok}
//   POST   /webhooks/{id}/rotate-secret                {ok, webhook, secret, message}
//   POST   /webhooks/{id}/test                         {ok: true|false, delivery}
//   GET    /webhooks/{id}/deliveries?status=&limit=    {ok, webhook, deliveries[]}
//   GET    /webhooks/{id}/deliveries/{did}             {ok, delivery}
//   POST   /webhooks/{id}/deliveries/{did}/resend      {ok: true|false, delivery}
//
//   GET    /oauth/requests/{id}                        {status, data} · 410 expired
//   POST   /oauth/requests/{id}/approve {brand_id}     {status, redirect, key}
//   POST   /oauth/requests/{id}/deny                   {status, redirect}
//
// Every call throws an Error carrying the server's own words, `.status` and
// `.data`. A test or resend that reached the endpoint but got a bad answer is
// NOT thrown — it comes back `{ok:false, delivery}` and the caller shows it.

import api from "@/app/api/axios";
import { redactSecrets } from "@/(lib)/creativesApi";

export const USEREND_BASE = "https://api.creativeklux.com/api/creativeklux-userend";

/** Where customers' code calls, with a ck_live_ key (OpenAPI `servers`). */
export const EXTERNAL_API_BASE = "https://api.creativeklux.com/api/creativeklux-external/v1";

/** Shown to users as the MCP server to add in Claude, ChatGPT or Cursor. */
export const MCP_SERVER_URL = "https://api.creativeklux.com/api/mcp";

/** The public API docs, and their Webhooks section (signature checks). */
export const API_DOCS_URL = "https://api.creativeklux.com/docs";
export const API_DOCS_WEBHOOKS_URL = "https://api.creativeklux.com/docs#webhooks";

const brandHeaders = (brandId) => (brandId ? { "X-Brand-Id": String(brandId) } : {});

/** The server's own message out of an axios error (422 `error` / `message` / field errors). */
function toError(error, fallback) {
  const data = error?.response?.data;
  const status = error?.response?.status;
  const fieldError = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
  const message =
    data?.error || fieldError || data?.message || (status ? `${fallback} (HTTP ${status})` : error?.message || fallback);
  const err = new Error(redactSecrets(message));
  err.status = status;
  err.data = data;
  return err;
}

async function call(method, path, { brandId, body, params, allowNotOk = false } = {}, fallback = "Request failed") {
  try {
    const res = await api.request({
      method,
      url: `${USEREND_BASE}${path}`,
      data: body,
      params,
      headers: brandHeaders(brandId),
    });
    const data = res.data;
    // These APIs can answer 200 with a failure body — treat that as a failure,
    // except where `ok:false` is a real result (a test or resend that failed).
    const failed =
      data &&
      typeof data === "object" &&
      (data.status === false || data.status === "error" || (data.ok === false && !allowNotOk));
    if (failed) {
      throw Object.assign(new Error(data.error || data.message || fallback), { response: { data, status: res.status } });
    }
    return data;
  } catch (error) {
    // A test/resend whose delivery failed can still arrive as a non-2xx with
    // {ok:false, delivery} — that is a result, not an error.
    const data = error?.response?.data;
    if (allowNotOk && data?.delivery) return data;
    throw toError(error, fallback);
  }
}

/* ── API keys ─────────────────────────────────────────────────────────── */

export const fetchApiKeys = ({ brandId } = {}) =>
  call("get", "/api-keys", { brandId }, "Couldn't load your API keys");

/** @param {{name: string, copilotId?: string|number|null}} input */
export const createApiKey = ({ name, copilotId }, { brandId } = {}) =>
  call(
    "post",
    "/api-keys",
    { brandId, body: { name, ...(copilotId ? { copilot_id: Number(copilotId) || copilotId } : {}) } },
    "Couldn't create the API key",
  );

export const revokeApiKey = (id, { brandId } = {}) =>
  call("delete", `/api-keys/${id}`, { brandId }, "Couldn't revoke that key");

/* ── Webhooks ─────────────────────────────────────────────────────────── */

export const fetchWebhookEvents = ({ brandId } = {}) =>
  call("get", "/webhooks/events", { brandId }, "Couldn't load the webhook events");

export const fetchWebhooks = ({ brandId } = {}) =>
  call("get", "/webhooks", { brandId }, "Couldn't load your webhooks");

/** @param {{url: string, events: string[], description?: string}} input */
export const createWebhook = (input, { brandId } = {}) =>
  call("post", "/webhooks", { brandId, body: input }, "Couldn't add the endpoint");

/** Send only what changed, e.g. {is_active: false}. */
export const updateWebhook = (id, patch, { brandId } = {}) =>
  call("patch", `/webhooks/${id}`, { brandId, body: patch }, "Couldn't save the endpoint");

export const deleteWebhook = (id, { brandId } = {}) =>
  call("delete", `/webhooks/${id}`, { brandId }, "Couldn't delete the endpoint");

export const rotateWebhookSecret = (id, { brandId } = {}) =>
  call("post", `/webhooks/${id}/rotate-secret`, { brandId }, "Couldn't make a new secret");

/** `{ok, delivery}` — ok:false means the endpoint got it but answered badly. */
export const sendWebhookTest = (id, { brandId } = {}) =>
  call("post", `/webhooks/${id}/test`, { brandId, allowNotOk: true }, "Couldn't send the test event");

/** @param {{status?: "pending"|"delivered"|"failed", limit?: number}} filter */
export const fetchWebhookDeliveries = (id, { status, limit = 50 } = {}, { brandId } = {}) =>
  call(
    "get",
    `/webhooks/${id}/deliveries`,
    { brandId, params: { limit, ...(status ? { status } : {}) } },
    "Couldn't load the delivery log",
  );

export const fetchWebhookDelivery = (id, deliveryId, { brandId } = {}) =>
  call("get", `/webhooks/${id}/deliveries/${deliveryId}`, { brandId }, "Couldn't load that delivery");

export const resendWebhookDelivery = (id, deliveryId, { brandId } = {}) =>
  call(
    "post",
    `/webhooks/${id}/deliveries/${deliveryId}/resend`,
    { brandId, allowNotOk: true },
    "Couldn't resend that delivery",
  );

/* ── MCP connect requests (/connect/mcp) ──────────────────────────────── */

export const fetchMcpRequest = (requestId) =>
  call("get", `/oauth/requests/${encodeURIComponent(requestId)}`, {}, "Couldn't load this connection request");

export const approveMcpRequest = (requestId, brandId) =>
  call(
    "post",
    `/oauth/requests/${encodeURIComponent(requestId)}/approve`,
    { body: { brand_id: Number(brandId) || brandId } },
    "Couldn't allow the connection",
  );

export const denyMcpRequest = (requestId) =>
  call("post", `/oauth/requests/${encodeURIComponent(requestId)}/deny`, {}, "Couldn't cancel the connection");
