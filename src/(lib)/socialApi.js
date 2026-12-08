// socialApi.js
// ─────────────────────────────────────────────────────────────────────────────
// "Creativeklux — Social & Ads: Profiles, Full Posts and Editing (API)", Dec 6
// 2026. Base /api/creativeklux-userend, brand as X-Brand-Id.
//
//   GET  social/capabilities                 what each network can show / change
//   GET  social/profiles                     every connected account's profile
//   GET  social/profile?platform=&fresh=1    one profile
//   GET  social/posts-full?platform=&limit=&fresh=1
//   POST social/posts/edit {platform, post_id, changes}
//   POST ads/edit          {platform, level, id, changes}
//
// Every call throws an Error carrying the server's own words (and `.status`).
// Network ids go to the server as the server names them (twitter → x).

import api from "@/app/api/axios";
import { notifyError } from "@/(lib)/notificationsApi";
import { resolveBrandId, toApiPlatform } from "@/(lib)/creativesApi";
import { cached, invalidate } from "@/(lib)/requestCache";

const BASE = "https://api.creativeklux.com/api/creativeklux-userend";

async function call(method, path, { brandId, body, params } = {}, fallback) {
  const brand = resolveBrandId(brandId);
  try {
    const res = await api.request({
      method,
      url: `${BASE}/${path}`,
      data: body,
      params,
      headers: brand ? { "X-Brand-Id": String(brand) } : {},
    });
    const data = res.data;
    if (data && typeof data === "object" && (data.status === false || data.status === "error")) {
      throw Object.assign(new Error(data.message || fallback), { response: { data, status: res.status } });
    }
    return data?.data ?? data;
  } catch (error) {
    throw notifyError(error, fallback);
  }
}

// ── Capabilities ─────────────────────────────────────────────────────────────

/** The same for every brand and never changes in a session: kept for the tab's life. */
export const fetchCapabilities = () =>
  cached("social-capabilities", Infinity, () => call("get", "social/capabilities", {}, "Couldn't load what each network can change"));

/** One network's entry in capabilities (app id or server id), or null. */
export const capabilityOf = (capabilities, platform) =>
  capabilities?.[toApiPlatform(platform)] ?? capabilities?.[platform] ?? null;

// ── Profiles ─────────────────────────────────────────────────────────────────

/** Every connected account of the brand. A network that failed is {platform, name, error}. */
export const fetchProfiles = ({ brandId, fresh = false } = {}) =>
  cached(
    `social-profiles|${resolveBrandId(brandId) ?? ""}`,
    5 * 60_000,
    () => call("get", "social/profiles", { brandId }, "Couldn't load your accounts"),
    { fresh },
  );

export const fetchProfile = (platform, { brandId, fresh = false } = {}) =>
  call(
    "get",
    "social/profile",
    { brandId, params: { platform: toApiPlatform(platform), ...(fresh ? { fresh: 1 } : {}) } },
    `Couldn't load the ${platform} profile`,
  );

// ── Posts ────────────────────────────────────────────────────────────────────

/**
 * {platform, posts[], capabilities, synced_at} — or, for a network that isn't
 * connected, {metrics:null, unavailable:true, reason}.
 */
export const fetchPostsFull = (platform, { brandId, limit = 25, fresh = false } = {}) =>
  cached(
    `posts-full|${resolveBrandId(brandId) ?? ""}|${platform}|${limit}`,
    2 * 60_000,
    () =>
      call(
        "get",
        "social/posts-full",
        { brandId, params: { platform: toApiPlatform(platform), limit, ...(fresh ? { fresh: 1 } : {}) } },
        `Couldn't load ${platform} posts`,
      ),
    { fresh },
  );

const ROW_PREFIX = { facebook: "fb", instagram: "ig", twitter: "x", youtube: "yt" };

/**
 * A posts-full post → the row shape the Social Content page draws (the same
 * one creatives/posts rows had, so links like ?post=yt_<id> keep working).
 * Nothing is filled in: `listMetrics` is exactly the post's `metrics` (null
 * when the network sent none), and the edit data rides along untouched.
 */
export function postsFullRow(platform, post) {
  const publishAt = post.raw?.publish_at ? new Date(post.raw.publish_at) : null;
  const scheduled = publishAt && !Number.isNaN(publishAt.getTime()) && publishAt.getTime() > Date.now();
  const created = post.created_at ? new Date(post.created_at) : null;
  const metrics =
    post.metrics && typeof post.metrics === "object" && !Array.isArray(post.metrics) && Object.keys(post.metrics).length
      ? post.metrics
      : null;
  return {
    id: `${ROW_PREFIX[platform] || platform}_${post.id}`,
    project_id: null,
    project_title: post.title || post.text || "",
    caption: post.text || "",
    title: post.title ?? null,
    image_url: post.thumbnail || post.media_url || null,
    media_url: post.media_url ?? null,
    media_type: post.media_type ?? null,
    platform,
    type: "social",
    status: scheduled ? "scheduled" : "published",
    published_at: scheduled ? null : created && !Number.isNaN(created.getTime()) ? created.toISOString() : null,
    scheduled_at: scheduled ? publishAt.toISOString() : null,
    post_id: String(post.id),
    board_id: post.raw?.board_id ? String(post.raw.board_id) : null,
    permalink_url: post.link ?? null,
    live: true,
    listMetrics: metrics,
    editable: Array.isArray(post.editable) ? post.editable : [],
    raw: post.raw && !Array.isArray(post.raw) ? post.raw : {},
    stats: {},
  };
}

/** Change a live post. `changes` holds only the fields the user changed. */
export async function editPost({ platform, postId, changes, brandId }) {
  const data = await call(
    "post",
    "social/posts/edit",
    { brandId, body: { platform: toApiPlatform(platform), post_id: postId, changes } },
    "Couldn't save the changes",
  );
  invalidate(`posts-full|`);
  invalidate(`posts|`);
  return data;
}

// ── Ads ──────────────────────────────────────────────────────────────────────

/** Change a campaign / ad set / ad. `level`: campaign | ad_set | ad. */
export async function editAd({ platform, level, id, changes, brandId }) {
  const data = await call(
    "post",
    "ads/edit",
    { brandId, body: { platform, level, id: String(id), changes } },
    "Couldn't save the changes",
  );
  invalidate("campaigns|");
  return data;
}

/** A message the server wrote that asks for a reconnect ("Reconnect YouTube in Connections…"). */
export const asksReconnect = (message) => /^\s*reconnect\b/i.test(String(message || ""));
