// Helpers shared by the tutorial list and the single-video page.

// The YouTube id from any link the backend may send: youtu.be/ID,
// youtube.com/watch?v=ID, /embed/ID, /shorts/ID, /live/ID. '' when the link
// is not a YouTube link.
export function getYoutubeId(link) {
  if (!link) return "";
  try {
    const url = new URL(link);
    const host = url.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtu.be") return url.pathname.split("/")[1] || "";
    if (!host.endsWith("youtube.com") && !host.endsWith("youtube-nocookie.com")) return "";
    const v = url.searchParams.get("v");
    if (v) return v;
    const parts = url.pathname.split("/").filter(Boolean);
    const i = parts.findIndex((p) => ["embed", "shorts", "live", "v"].includes(p));
    return i >= 0 ? parts[i + 1] || "" : "";
  } catch {
    return "";
  }
}

// Where the player iframe points: YouTube's embed page when we know the id,
// otherwise the link as given.
export function getEmbedUrl(video, { autoplay = false } = {}) {
  const id = getYoutubeId(video?.video_link);
  if (!id) return video?.video_link || "";
  return `https://www.youtube.com/embed/${id}?rel=0${autoplay ? "&autoplay=1" : ""}`;
}

export function getWatchUrl(video) {
  const id = getYoutubeId(video?.video_link);
  return id ? `https://www.youtube.com/watch?v=${id}` : video?.video_link || "";
}

// quality: mqdefault (card), hqdefault (fallback), maxresdefault (player).
export function getThumbnail(video, quality = "mqdefault") {
  if (video?.thumbnail) return video.thumbnail;
  const id = getYoutubeId(video?.video_link);
  return id ? `https://img.youtube.com/vi/${id}/${quality}.jpg` : "";
}

// "3d ago" on cards, "3 days ago" with long. '' for a date we can't read.
export function timeAgo(date, long = false) {
  const d = new Date(date);
  if (!date || Number.isNaN(d.getTime())) return "";
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  const unit = (n, short, word) =>
    long ? `${n} ${word}${n === 1 ? "" : "s"} ago` : `${n}${short} ago`;
  if (days < 1) return "Today";
  if (days < 7) return unit(days, "d", "day");
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return unit(weeks, "w", "week");
  const months = Math.floor(days / 30);
  if (months < 12) return unit(months, "mo", "month");
  return unit(Math.floor(months / 12), "y", "year");
}
