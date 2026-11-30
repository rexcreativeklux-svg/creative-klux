// notificationsApi.js
// ─────────────────────────────────────────────────────────────────────────────
// Every notifications endpoint ("Creativeklux Notifications — API & Frontend
// Guide", Nov 29 2026, plus the Nov 30 update that added `category`).
//
// Base is /api/creativeklux-userend/notifications. Auth rides the shared axios
// instance's interceptor; the brand goes as X-Brand-Id (left out = the user's
// active brand on the server).
//
//   GET    /notifications               {notifications[], unread, page, last_page, total}
//            ?unread=1 &category=posts|ads|inbox|copilot &event= &page= &per_page=1–100
//   GET    /notifications/unread-count  {unread}
//   POST   /notifications/{id}/read     {ok, unread}
//   POST   /notifications/read-all      {ok, marked, unread}
//   DELETE /notifications/{id}          {ok, unread}
//   GET    /notifications/settings      {settings: {channels, email_to, events}}
//   PUT    /notifications/settings      {settings}  — send only what changed
//
// Every call throws an Error carrying the server's own words (and `.status`).

import api from "@/app/api/axios";
import { redactSecrets } from "@/(lib)/creativesApi";

const BASE = "https://api.creativeklux.com/api/creativeklux-userend/notifications";

const brandHeaders = (brandId) => (brandId ? { "X-Brand-Id": String(brandId) } : {});

/** The server's own message out of an axios error. */
export function notifyError(error, fallback) {
  const data = error?.response?.data;
  const status = error?.response?.status;
  const fieldError = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
  const message =
    fieldError || data?.message || data?.error || (status ? `${fallback} (HTTP ${status})` : error?.message || fallback);
  const err = new Error(redactSecrets(message));
  err.status = status;
  err.data = data;
  return err;
}

async function call(method, path, { brandId, body, params } = {}, fallback = "Notifications request failed") {
  try {
    const res = await api.request({
      method,
      url: `${BASE}${path}`,
      data: body,
      params,
      headers: brandHeaders(brandId),
    });
    const data = res.data;
    // This API can answer 200 with {status:"error"} — treat that as a failure.
    if (data && typeof data === "object" && (data.status === false || data.status === "error")) {
      throw Object.assign(new Error(data.message || fallback), { response: { data, status: res.status } });
    }
    return data;
  } catch (error) {
    throw notifyError(error, fallback);
  }
}

/** Drops empty params so the server never sees `unread=` or `category=`. */
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v != null));

/**
 * One page of notifications, newest first.
 * @param {{brandId?, page?, perPage?, unread?: boolean, category?: string, event?: string}} opts
 */
export const fetchNotifications = ({ brandId, page = 1, perPage = 15, unread, category, event } = {}) =>
  call(
    "get",
    "",
    { brandId, params: clean({ page, per_page: perPage, unread: unread ? 1 : "", category, event }) },
    "Couldn't load your notifications",
  );

export const fetchUnreadCount = ({ brandId } = {}) =>
  call("get", "/unread-count", { brandId }, "Couldn't load the notification count");

export const markNotificationRead = (id, { brandId } = {}) =>
  call("post", `/${id}/read`, { brandId }, "Couldn't mark that notification as read");

export const markAllNotificationsRead = ({ brandId } = {}) =>
  call("post", "/read-all", { brandId }, "Couldn't mark your notifications as read");

export const deleteNotification = (id, { brandId } = {}) =>
  call("delete", `/${id}`, { brandId }, "Couldn't delete that notification");

export const fetchNotificationSettings = ({ brandId } = {}) =>
  call("get", "/settings", { brandId }, "Couldn't load your notification settings");

/** Save a partial change, e.g. {events: {ad_created: {email: false}}}. Returns the full settings. */
export const saveNotificationSettings = (patch, { brandId } = {}) =>
  call("put", "/settings", { brandId, body: patch }, "Couldn't save that setting");

/**
 * Tells every bell on the page to refetch its count now — fired after an action
 * elsewhere (an autopilot approval, say) is likely to have made a notification.
 */
export const NOTIFICATIONS_CHANGED = "ck-notifications-changed";
export const pingNotifications = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
};
