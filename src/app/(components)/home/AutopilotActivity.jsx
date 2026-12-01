"use client";

// AutopilotActivity — Home's "What the autopilot did" card.
//
// One list for both autopilots, from useHomeData's `autopilot`:
//   posting autopilot  autopilot/posts?status=all
//                      drafting · pending (waiting for you) · approved
//                      (scheduled / going out) · published · failed · rejected
//   ads autopilot      ads-autopilot/actions
//                      suggested (waiting for you) · applied · failed · dismissed
//
// What waits for the owner sits on top under "Needs you", with Approve and
// Reject / Dismiss; everything else is listed newest first, by day, over the
// last 14 days. All / Posts / Ads narrows both.

import { forwardRef, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Ban, Megaphone, Pause, RefreshCw, Send, Sparkles, TrendingDown, TrendingUp, TriangleAlert } from "lucide-react";
import KluxLoader from "@/app/(components)/KluxLoader";

const DAY = 86_400_000;
/** How far back the history reaches. */
const HISTORY_DAYS = 14;
/** History rows shown before "See more". */
const HISTORY_COUNT = 6;

const FILTERS = [
  ["all", "All"],
  ["post", "Posts"],
  ["ad", "Ads"],
];

const when = (iso) =>
  iso ? new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
const clock = (ms) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** "just now" / "14 min ago" / "3 h ago" within a day, otherwise the clock time. */
function ago(ms, now) {
  const s = (now - ms) / 1000;
  if (s < 0 || s >= 86_400) return clock(ms);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return `${Math.floor(s / 3600)} h ago`;
}

function dayLabel(ms, now) {
  const d = new Date(ms).toDateString();
  if (d === new Date(now).toDateString()) return "Today";
  if (d === new Date(now - DAY).toDateString()) return "Yesterday";
  return new Date(ms).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

const stamp = (...isos) => {
  for (const iso of isos) {
    const t = Date.parse(iso);
    if (!Number.isNaN(t)) return t;
  }
  return 0;
};
const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] || "");

/** Icon tile colours per kind of row. */
const TILE = {
  up: ["#dcfce7", "#15803d", TrendingUp],
  down: ["#fef3c7", "#92400e", TrendingDown],
  pause: ["#fee2e2", "#b91c1c", Pause],
  refresh: ["#efe9ff", "#6d28d9", RefreshCw],
  failed: ["#fee2e2", "#b91c1c", TriangleAlert],
  rejected: ["#f1f5f9", "#64748b", Ban],
  post: ["var(--brand-tint)", "var(--brand)", Send],
  draft: ["#f4effe", "#7c3aed", Sparkles],
  ad: ["#f1f5f9", "#475569", Megaphone],
};
const AD_TILE = { scale_up: "up", scale_down: "down", pause: "pause", refresh: "refresh" };

const AD_STATUS = {
  applied: ["pill-green", "Done"],
  failed: ["pill-red", "Failed"],
  dismissed: ["", "Dismissed"],
  suggested: ["pill-blue", "Waiting"],
};

/** A posting-autopilot post → one row. */
function postRow(p, networkName, now) {
  const title = p.headline || p.idea || "Untitled post";
  const targets = p.targets || [];
  const names = [...new Set(targets.map((t) => networkName(t.platform)))];
  const failedOn = [
    ...new Set(targets.filter((t) => /fail|error/i.test(t.status || "") || t.error).map((t) => networkName(t.platform))),
  ];
  const wentOn = names.filter((n) => !failedOn.includes(n));
  const on = names.length ? ` on ${list(names)}` : "";
  const future = Date.parse(p.scheduled_at) > now;
  const row = {
    key: `post:${p.id}`,
    id: p.id,
    kind: "post",
    source: "Posting autopilot",
    where: [p.copilot?.name, list(names)].filter(Boolean).join(" · "),
    thumb: p.image_url,
    at: stamp(p.published_at, p.updated_at, p.created_at, p.scheduled_at),
    post: p,
  };
  switch (p.status) {
    case "pending":
      return {
        ...row,
        waiting: true,
        title: `Approve “${title}”`,
        detail: future ? `Goes out ${when(p.scheduled_at)}${on}.` : `Goes out as soon as you approve it${on}.`,
        tile: "post",
      };
    case "drafting":
      return { ...row, waiting: true, drafting: true, title: `Designing “${title}”`, detail: "Your copilot is still making it — approve it once it's ready.", tile: "draft" };
    case "approved":
      return future
        ? { ...row, title: `Scheduled “${title}”`, detail: `Goes out ${when(p.scheduled_at)}${on}.`, pill: ["pill-blue", "Scheduled"], tile: "post" }
        : { ...row, title: `Approved “${title}”`, detail: `Going out now${on}.`, pill: ["pill-blue", "Posting"], tile: "post" };
    case "published":
      return {
        ...row,
        title: `Published “${title}”`,
        detail: [wentOn.length ? `On ${list(wentOn)}.` : "", failedOn.length ? `Not on ${list(failedOn)}.` : ""].filter(Boolean).join(" "),
        error: targets.find((t) => t.error)?.error,
        pill: ["pill-green", "Done"],
        tile: "post",
      };
    case "failed":
      return {
        ...row,
        title: `Couldn't post “${title}”`,
        detail: names.length ? `Was going out${on}.` : "",
        error: p.error || targets.find((t) => t.error)?.error,
        pill: ["pill-red", "Failed"],
        tile: "failed",
      };
    case "rejected":
      return { ...row, title: `Turned down “${title}”`, detail: "You said no — it won't go out.", pill: ["", "Turned down"], tile: "rejected" };
    default:
      return { ...row, title: `“${title}”`, detail: "", pill: ["", p.status || "Unknown"], tile: "post" };
  }
}

/** An ads-autopilot change → one row. */
function adRow(a) {
  return {
    key: `ad:${a.id}`,
    id: a.id,
    kind: "ad",
    source: "Ads autopilot",
    where: a.platform_label || "",
    waiting: a.status === "suggested",
    title: a.headline || "Change to a campaign",
    detail: a.reason || "",
    error: a.error,
    pill: AD_STATUS[a.status] || ["", a.status || "Unknown"],
    tile: a.status === "failed" ? "failed" : AD_TILE[a.type] || "ad",
    at: stamp(a.applied_at, a.created_at),
    action: a,
  };
}

function Tile({ row }) {
  if (row.thumb)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="ap-thumb" src={row.thumb} alt="" />
    );
  const [bg, fg, Icon] = TILE[row.tile] || TILE.ad;
  return (
    <span className="ap-tile" style={{ background: bg, color: fg }}>
      <Icon size={14} strokeWidth={2.4} />
    </span>
  );
}

function Meta({ row, now }) {
  return (
    <span className="ap-meta">
      {row.pill && <span className={`pill ${row.pill[0]}`}>{row.pill[1]}</span>}
      <b>{row.source}</b>
      <span>{[row.where, ago(row.at, now)].filter(Boolean).join(" · ")}</span>
    </span>
  );
}

const AutopilotActivity = forwardRef(function AutopilotActivity({ autopilot, decide, approveAll, networkName, style }, ref) {
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(false);
  // One clock read per mount, so "today" and "3 h ago" agree across rows.
  const [now] = useState(() => Date.now());

  const rows = useMemo(
    () =>
      [...autopilot.posts.map((p) => postRow(p, networkName, now)), ...autopilot.actions.map(adRow)].sort((a, b) => b.at - a.at),
    [autopilot.posts, autopilot.actions, networkName, now],
  );
  const shown = rows.filter((r) => filter === "all" || r.kind === filter);
  const waiting = shown.filter((r) => r.waiting);
  const history = shown.filter((r) => !r.waiting && r.at >= now - HISTORY_DAYS * DAY);
  const allWaiting = rows.filter((r) => r.waiting && !r.drafting).length;
  const visible = open ? history : history.slice(0, HISTORY_COUNT);

  const answer = async (row, action) => {
    try {
      const res = await decide(row.kind, action, row.id);
      if (row.kind === "ad") {
        const done = res?.action;
        if (action === "dismiss") toast.success("Dismissed — nothing was changed.");
        else if (done?.status === "failed") toast.error(done.error || res?.message || "That change couldn't be made.");
        else toast.success(`Done: ${done?.headline ?? row.title}`);
      } else if (action === "reject") toast.success("Post turned down — it won't go out.");
      else
        toast.success(
          Date.parse(row.post.scheduled_at) > Date.now()
            ? `Approved — it goes out ${when(row.post.scheduled_at)}.`
            : "Approved — it goes out within a couple of minutes.",
        );
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Approve all: what's ready in the tab on screen (posts still being
  // designed can't be approved yet).
  const approvable = waiting.filter((r) => !r.drafting);
  const answerAll = async () => {
    const postIds = approvable.filter((r) => r.kind === "post").map((r) => r.id);
    const ads = approvable.some((r) => r.kind === "ad");
    try {
      const res = await approveAll({ postIds, ads });
      const failed = (res.actions || []).filter((x) => x.status === "failed");
      const made = (res.actions?.length ?? 0) - failed.length;
      const parts = [
        res.posts !== undefined ? `${res.posts} post${res.posts === 1 ? "" : "s"} approved` : null,
        res.actions !== undefined ? `${made} ad change${made === 1 ? "" : "s"} made` : null,
      ].filter(Boolean);
      if (parts.length) toast.success(`${parts.join(" · ")}.`);
      failed.forEach((x) => toast.error(`${x.headline}: ${x.error ?? "couldn't be made"}`));
      res.errors.forEach((m) => toast.error(m));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const bothFailed = autopilot.postsError && autopilot.actionsError;

  return (
    <section ref={ref} id="approval" className="card card-pad stack ap" style={style}>
      <div className="card-head">
        <span className="ic" style={{ color: "#7c3aed" }}>
          <Sparkles size={16} />
        </span>
        <div className="grow">
          <h2 className="h2">What the autopilot did</h2>
          <p className="sub">
            {allWaiting ? `${allWaiting} waiting for you · ` : ""}posts and ads, last {HISTORY_DAYS} days
          </p>
        </div>
        <div className="seg seg-sm" role="tablist" aria-label="Show">
          {FILTERS.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {autopilot.loading ? (
        <KluxLoader label="Reading what the autopilot did" />
      ) : bothFailed ? (
        <div className="note">{autopilot.postsError}</div>
      ) : !waiting.length && !history.length ? (
        <div className="note">
          <span>
            {filter === "ad"
              ? `No ad changes in the last ${HISTORY_DAYS} days. The ads autopilot checks your campaigns and lists each change here.`
              : filter === "post"
                ? `No autopilot posts in the last ${HISTORY_DAYS} days. Turn on Autopilot for a copilot and it plans your week's posts, then asks you here before they go out.`
                : `Nothing in the last ${HISTORY_DAYS} days. Turn on Autopilot for a copilot or the ads autopilot, and what they do shows up here.`}
          </span>
          <span className="row" style={{ gap: 6 }}>
            {filter !== "ad" && <Link href="/copilot" className="btn btn-sm">Set up Autopilot</Link>}
            {filter !== "post" && <Link href="/ad-intelligence/ads-autopilot" className="btn btn-sm">Ads autopilot</Link>}
          </span>
        </div>
      ) : (
        <>
          {waiting.length > 0 && (
            <div className="ap-needs">
              <div className="row between" style={{ marginBottom: 2 }}>
                <span className="ap-needs-h">Needs you · {waiting.length}</span>
                {approvable.length > 1 && (
                  <button className="btn btn-sm btn-primary" disabled={!!autopilot.busy} onClick={answerAll}>
                    {autopilot.busy === "all" ? "Approving…" : `Approve all (${approvable.length})`}
                  </button>
                )}
              </div>
              {waiting.map((r) => (
                <div key={r.key} className="ap-row">
                  <Tile row={r} />
                  <div className="grow">
                    <b className="ap-title">{r.title}</b>
                    {r.detail && <p className="ap-detail">{r.detail}</p>}
                    <Meta row={{ ...r, pill: r.drafting ? ["pill-blue", "Designing…"] : null }} now={now} />
                    {!r.drafting && (
                      <span className="row" style={{ gap: 6, marginTop: 8 }}>
                        <button className="btn btn-sm btn-primary" disabled={!!autopilot.busy} onClick={() => answer(r, "approve")}>
                          {autopilot.busy === r.key ? "…" : "Approve"}
                        </button>
                        <button className="btn btn-sm" disabled={!!autopilot.busy} onClick={() => answer(r, r.kind === "ad" ? "dismiss" : "reject")}>
                          {r.kind === "ad" ? "Dismiss" : "Reject"}
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {visible.length > 0 && (
            <div className="ap-history">
              {visible.map((r, i) => {
                const day = dayLabel(r.at, now);
                const head = i === 0 || day !== dayLabel(visible[i - 1].at, now) ? day : null;
                return (
                  <div key={r.key}>
                    {head && <span className="ap-day">{head}</span>}
                    <div className={`ap-row ${head ? "" : "ap-line"}`}>
                      <Tile row={r} />
                      <div className="grow">
                        <b className="ap-title">{r.title}</b>
                        {r.detail && <p className="ap-detail">{r.detail}</p>}
                        {r.error && <p className="ap-detail ap-error">{r.error}</p>}
                        <Meta row={r} now={now} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {history.length > HISTORY_COUNT && (
            <button className="btn btn-sm see-more" onClick={() => setOpen((o) => !o)}>
              {open ? "Show less" : `See more (${HISTORY_COUNT} of ${history.length})`}
            </button>
          )}
        </>
      )}

      {!autopilot.loading && !bothFailed && (autopilot.postsError || autopilot.actionsError) && (
        <span className="tiny" style={{ color: "var(--orange)" }}>
          {autopilot.postsError ? `Autopilot posts couldn't be loaded: ${autopilot.postsError}` : `Ad changes couldn't be loaded: ${autopilot.actionsError}`}
        </span>
      )}
    </section>
  );
});

export default AutopilotActivity;
