// Where a notification opens, and how it looks.
//
// The server sends `link` as a path in ITS map of the app ("/social/scheduled",
// "/ads", "/home?panel=approval", "/smart-inbox?conversation=812", "/copilot").
// Some of those names differ from this app's routes, so they are translated
// here, in one place. A path this file doesn't know is opened as sent.

/** The server's path → this app's route. Returns null when there is nowhere to go. */
export function appRoute(link, event) {
  if (!link || typeof link !== "string") {
    return event === "ads_autopilot" ? "/ad-intelligence/ads-autopilot" : null;
  }
  let url;
  try {
    url = new URL(link, "https://app.local");
  } catch {
    return null;
  }
  // An absolute link to another site is left alone.
  if (/^https?:\/\//i.test(link) && url.host !== "app.local") return link;

  const path = url.pathname.replace(/\/+$/, "") || "/";
  const q = url.searchParams;

  if (event === "ads_autopilot" || q.get("tab") === "autopilot" || path.includes("autopilot")) {
    return "/ad-intelligence/ads-autopilot";
  }
  if (path === "/social" || path.startsWith("/social/")) return "/social-content";
  if (path === "/ads" || path.startsWith("/ads/")) return "/ads-content";
  if (path === "/home") {
    const panel = q.get("panel");
    return panel ? `/?panel=${encodeURIComponent(panel)}` : "/";
  }
  // The server calls them /smartlinks/{id}; this app's route is /smart-links/{id}.
  // The query (?tab=customers) is kept — the editor opens that tab.
  const smartlink = /^\/smart-?links(?:\/(.+))?$/.exec(path);
  if (smartlink) return `/smart-links${smartlink[1] ? `/${smartlink[1]}` : ""}${url.search}`;
  if (path === "/smart-inbox") {
    const id = q.get("conversation") || q.get("c");
    return id ? `/smart-inbox?c=${encodeURIComponent(id)}` : "/smart-inbox";
  }
  return path + url.search;
}

/**
 * Which group an event belongs to — the same four the server's `category`
 * filter uses. Decided by the event key's family, so a new `post_*` or `ad_*`
 * event the server adds lands in the right group without a change here.
 */
export function eventCategory(event = "") {
  if (event === "inbox_needs_you" || event.startsWith("inbox")) return "inbox";
  if (event.startsWith("copilot")) return "copilot";
  // Not one of the server's `category` filters — only used for the icon and
  // the Notification settings section.
  if (event.startsWith("smartlink")) return "smartlinks";
  if (event.startsWith("post")) return "posts";
  if (event.startsWith("ad")) return "ads";
  return "other";
}

/** The button on an unread row, for the events that ask the owner to do something. */
export function actionLabel(event) {
  return (
    {
      ads_autopilot: "Review",
      posts_waiting: "Approve posts",
      post_failed: "Fix it",
      ad_failed: "Fix it",
      inbox_needs_you: "Reply",
    }[event] ?? null
  );
}
