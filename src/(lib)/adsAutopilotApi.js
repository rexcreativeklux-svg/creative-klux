// adsAutopilotApi.js
// ─────────────────────────────────────────────────────────────────────────────
// Every Ads autopilot endpoint ("Creativeklux — Ads autopilot, notifications
// and copilot updates", Nov 30 2026). Base /api/creativeklux-userend/ads-autopilot,
// brand as X-Brand-Id.
//
//   GET  /ads-autopilot                         {settings, accounts[], waiting, next_run}
//   GET  /ads-autopilot/campaigns               {goal, accounts[{…, campaigns[]}]}
//   PUT  /ads-autopilot/settings                {settings}       — send only what changed
//   POST /ads-autopilot/run                     {summary, actions[]} — can take minutes
//   GET  /ads-autopilot/actions                 {actions[], waiting, page, last_page, total}
//   POST /ads-autopilot/actions/{id}/approve    {action} — 422 + message when the platform refuses
//   POST /ads-autopilot/actions/{id}/dismiss    {action}
//   POST /ads-autopilot/actions/approve-all     {actions[]}
//
// Every call throws an Error carrying the server's own words (and `.status`).

import api from "@/app/api/axios";
import { notifyError } from "@/(lib)/notificationsApi";

const BASE = "https://api.creativeklux.com/api/creativeklux-userend/ads-autopilot";

/** A check reads every live campaign on every ad account — give it the same 300 s the copilot gets. */
export const LONG_TIMEOUT_MS = 300_000;

const brandHeaders = (brandId) => (brandId ? { "X-Brand-Id": String(brandId) } : {});

async function call(method, path, { brandId, body, params, timeout } = {}, fallback = "Ads autopilot request failed") {
  try {
    const res = await api.request({
      method,
      url: `${BASE}${path}`,
      data: body,
      params,
      timeout,
      headers: brandHeaders(brandId),
    });
    const data = res.data;
    if (data && typeof data === "object" && (data.status === false || data.status === "error")) {
      throw Object.assign(new Error(data.message || fallback), { response: { data, status: res.status } });
    }
    return data;
  } catch (error) {
    const err = notifyError(error, fallback);
    if (error?.code === "ECONNABORTED") err.timeout = true;
    throw err;
  }
}

export const fetchAutopilot = ({ brandId } = {}) =>
  call("get", "", { brandId }, "Couldn't load the ads autopilot");

export const fetchAutopilotCampaigns = ({ brandId } = {}) =>
  call("get", "/campaigns", { brandId }, "Couldn't load your campaigns");

export const saveAutopilotSettings = (patch, { brandId } = {}) =>
  call("put", "/settings", { brandId, body: patch }, "Couldn't save the autopilot settings");

export const runAutopilot = ({ brandId } = {}) =>
  call("post", "/run", { brandId, timeout: LONG_TIMEOUT_MS }, "The check didn't finish");

/** @param {{brandId?, status?: "suggested"|"applied"|"failed"|"dismissed", page?, perPage?}} opts */
export const fetchAutopilotActions = ({ brandId, status, page = 1, perPage = 100 } = {}) =>
  call(
    "get",
    "/actions",
    { brandId, params: { page, per_page: perPage, ...(status ? { status } : {}) } },
    "Couldn't load the autopilot's changes",
  );

export const approveAutopilotAction = (id, { brandId } = {}) =>
  call("post", `/actions/${id}/approve`, { brandId, timeout: LONG_TIMEOUT_MS }, "That change couldn't be made");

export const dismissAutopilotAction = (id, { brandId } = {}) =>
  call("post", `/actions/${id}/dismiss`, { brandId }, "Couldn't dismiss that suggestion");

export const approveAllAutopilotActions = ({ brandId } = {}) =>
  call("post", "/actions/approve-all", { brandId, timeout: LONG_TIMEOUT_MS }, "Couldn't approve the changes");

/** Fired after anything that changes the waiting count, so the sub-nav badge refetches. */
export const AUTOPILOT_CHANGED = "ck-autopilot-changed";
export const pingAutopilot = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(AUTOPILOT_CHANGED));
};
