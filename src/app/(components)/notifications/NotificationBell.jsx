"use client";

/**
 * The bell in the top bar, and the notifications panel it opens.
 *
 * Badge: `GET /notifications/unread-count` every 30 s while the tab is visible,
 * once when the tab comes back, when the brand switches, and whenever another
 * screen fires NOTIFICATIONS_CHANGED. Hidden at 0, "99+" above 99.
 *
 * Panel: `GET /notifications` 15 at a time, newest first, grouped Today /
 * Yesterday / date. Chips All · Unread · Posts · Ads · Smart Inbox · Copilot map
 * to the server's `unread` and `category` filters. A row click marks it read and
 * opens its link; every count shown comes from the `unread` the server returns.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Bell,
  Check,
  Clock,
  Image as ImageIcon,
  Info,
  Link2,
  Loader2,
  Megaphone,
  MessageCircle,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import {
  NOTIFICATIONS_CHANGED,
  deleteNotification,
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/(lib)/notificationsApi";
import { actionLabel, appRoute, eventCategory } from "./notificationLinks";

const POLL_MS = 30_000;
const PER_PAGE = 15;

const FILTERS = [
  { id: "", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "posts", label: "Posts" },
  { id: "ads", label: "Ads" },
  { id: "inbox", label: "Smart Inbox" },
  { id: "copilot", label: "Copilot" },
];

// The small mark on the icon, by level (the guide's colours).
const LEVEL = {
  success: { bg: "bg-[#16a34a]", Icon: Check },
  info: { bg: "bg-[#1447e6]", Icon: Info },
  warning: { bg: "bg-[#d97706]", Icon: AlertTriangle },
  error: { bg: "bg-[#dc2626]", Icon: X },
};

/** The icon tile, by event. */
function look(n) {
  const failed = n.level === "error";
  if (n.event === "ads_autopilot") return { cls: "bg-[#0b1430] text-white", Icon: Activity };
  if (n.event === "posts_waiting") return { cls: "bg-[#eef3ff] text-[#1447e6]", Icon: Clock };
  switch (eventCategory(n.event)) {
    case "posts":
      return { cls: failed ? "bg-[#fee2e2] text-[#b91c1c]" : "bg-[#eef3ff] text-[#1447e6]", Icon: ImageIcon };
    case "ads":
      return { cls: failed ? "bg-[#fee2e2] text-[#b91c1c]" : "bg-[#e9f8ef] text-[#15803d]", Icon: Megaphone };
    case "inbox":
      return { cls: "bg-[#fff1e7] text-[#c2410c]", Icon: MessageCircle };
    case "copilot":
      return { cls: "bg-[#efe9ff] text-[#6d28d9]", Icon: Sparkles };
    case "smartlinks":
      return { cls: "bg-[#eef4fe] text-[#1c64d6]", Icon: Link2 };
    default:
      return { cls: "bg-gray-100 text-gray-600", Icon: Bell };
  }
}

function ago(iso) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 172800) return "Yesterday";
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function dayLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yest.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

export default function NotificationBell() {
  const { activeBrandId, token } = useAuth();
  const router = useRouter();
  const brand = { brandId: activeBrandId };

  const [count, setCount] = useState(null);
  const [pop, setPop] = useState(false);
  const lastCount = useRef(null);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [list, setList] = useState({ items: [], page: 1, last: 1, total: 0, loading: false, error: null });
  const [busy, setBusy] = useState(null); // "all" | id
  const wrapRef = useRef(null);
  const req = useRef(0);

  const showCount = useCallback((n) => {
    if (typeof n !== "number") return;
    if (lastCount.current !== null && n > lastCount.current) {
      setPop(true);
      setTimeout(() => setPop(false), 450);
    }
    lastCount.current = n;
    setCount(n);
  }, []);

  // ── Badge polling ──
  const poll = useCallback(() => {
    if (!token || document.visibilityState !== "visible") return;
    fetchUnreadCount({ brandId: activeBrandId })
      .then((r) => showCount(r?.unread))
      .catch(() => {});
  }, [token, activeBrandId, showCount]);

  useEffect(() => {
    if (!token) return undefined;
    lastCount.current = null;
    poll();
    const t = setInterval(poll, POLL_MS);
    const onVis = () => document.visibilityState === "visible" && poll();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    window.addEventListener(NOTIFICATIONS_CHANGED, poll);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onVis);
      window.removeEventListener(NOTIFICATIONS_CHANGED, poll);
    };
  }, [token, poll]);

  // ── List ──
  const load = useCallback(
    async (page = 1) => {
      const id = ++req.current;
      setList((l) => ({ ...l, loading: true, error: null, ...(page === 1 ? { items: [] } : {}) }));
      try {
        const r = await fetchNotifications({
          brandId: activeBrandId,
          page,
          perPage: PER_PAGE,
          unread: filter === "unread",
          category: filter && filter !== "unread" ? filter : undefined,
        });
        if (id !== req.current) return;
        const rows = Array.isArray(r?.notifications) ? r.notifications : [];
        setList((l) => ({
          items: page === 1 ? rows : [...l.items, ...rows.filter((x) => !l.items.some((y) => y.id === x.id))],
          page: r?.page ?? page,
          last: r?.last_page ?? 1,
          total: r?.total ?? rows.length,
          loading: false,
          error: null,
        }));
        showCount(r?.unread);
      } catch (err) {
        if (id !== req.current) return;
        setList((l) => ({ ...l, loading: false, error: err.message }));
      }
    },
    [activeBrandId, filter, showCount],
  );

  useEffect(() => {
    if (open) load(1);
  }, [open, load]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openItem = async (n) => {
    if (!n.read) {
      setList((l) => ({ ...l, items: l.items.map((x) => (x.id === n.id ? { ...x, read: true } : x)) }));
      try {
        const r = await markNotificationRead(n.id, brand);
        showCount(r?.unread);
      } catch (err) {
        toast.error(err.message);
      }
    }
    const to = appRoute(n.link, n.event);
    if (!to) return;
    setOpen(false);
    if (/^https?:\/\//i.test(to)) window.open(to, "_blank", "noopener,noreferrer");
    else router.push(to);
  };

  const readAll = async () => {
    setBusy("all");
    try {
      const r = await markAllNotificationsRead(brand);
      showCount(r?.unread ?? 0);
      if (filter === "unread") load(1);
      else setList((l) => ({ ...l, items: l.items.map((x) => ({ ...x, read: true })) }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (n) => {
    setBusy(n.id);
    try {
      const r = await deleteNotification(n.id, brand);
      showCount(r?.unread);
      setList((l) => ({ ...l, items: l.items.filter((x) => x.id !== n.id), total: Math.max(0, l.total - 1) }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  if (!token) return null;

  const unread = count ?? 0;
  let lastDay = "";

  return (
    <div className="relative shrink-0" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative flex h-9.5 w-9.5 cursor-pointer items-center justify-center rounded-lg border bg-surface transition-colors ${
          open ? "border-[#1447e6] text-[#1447e6] ring-3 ring-[#dbe5ff]" : "border-gray-200 text-gray-600 hover:border-gray-300 hover:text-gray-900"
        }`}
      >
        <Bell className="h-4.5 w-4.5" />
        {unread > 0 && (
          <span
            className={`absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-surface bg-[#e11d48] px-1 text-[10.5px] font-extrabold leading-none text-white ${
              pop ? "animate-[ck-pop_.4s_ease]" : ""
            }`}
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed left-2.5 right-2.5 top-16 z-9999 flex max-h-[min(680px,calc(100vh-90px))] flex-col rounded-[18px] border border-gray-200 bg-surface shadow-[0_24px_60px_rgba(11,20,48,.2)] sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-110"
        >
          {/* Header */}
          <div className="flex items-center gap-2 px-4.5 pt-4 pb-3">
            <h3 className="m-0 text-[16px] font-extrabold text-gray-900">Notifications</h3>
            {unread > 0 && (
              <span className="rounded-full bg-[#eef3ff] px-2 py-0.5 text-[12px] font-bold text-[#1447e6]">{unread} new</span>
            )}
            <div className="flex-1" />
            <button
              type="button"
              onClick={readAll}
              disabled={!unread || busy === "all"}
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-[#dbe5ff] bg-surface px-2.5 text-[12px] font-semibold text-[#1447e6] hover:bg-[#eef3ff] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "all" && <Loader2 className="h-3 w-3 animate-spin" />}
              Mark all as read
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push("/notifications");
              }}
              aria-label="Notification settings"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            >
              <Settings className="h-4.5 w-4.5" />
            </button>
          </div>

          {/* Filters */}
          <div className="flex gap-1.5 overflow-x-auto hide-scrollbar border-b border-gray-200 px-4.5 pb-3">
            {FILTERS.map((f) => (
              <button
                key={f.id || "all"}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={`h-7.5 shrink-0 cursor-pointer rounded-full border px-3 text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
                  filter === f.id ? "border-gray-900 bg-gray-900 text-surface" : "border-gray-200 bg-surface text-gray-600 hover:text-gray-900"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto py-1">
            {list.error && (
              <div className="m-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-[13px] text-red-700">
                {list.error}{" "}
                <button type="button" onClick={() => load(1)} className="cursor-pointer font-semibold underline">
                  Try again
                </button>
              </div>
            )}
            {!list.error && list.loading && list.items.length === 0 && (
              <div className="flex justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-[#1447e6]" />
              </div>
            )}
            {!list.error && !list.loading && list.items.length === 0 && (
              <div className="px-5 py-10 text-center text-[13.5px] text-gray-500">
                <b className="mb-1 block text-[14.5px] text-gray-900">
                  {filter === "unread" ? "You're all caught up" : "Nothing here yet"}
                </b>
                Posts, ads and messages that need you will show up here.
              </div>
            )}
            {list.items.map((n) => {
              const day = dayLabel(n.created_at);
              const header = day !== lastDay ? day : null;
              lastDay = day;
              const { cls, Icon } = look(n);
              const lv = LEVEL[n.level] ?? LEVEL.info;
              const act = !n.read && appRoute(n.link, n.event) ? actionLabel(n.event) : null;
              return (
                <div key={n.id}>
                  {header && <div className="px-4.5 pt-3 pb-1 text-[12px] font-bold text-gray-500">{header}</div>}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openItem(n)}
                    onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && openItem(n)}
                    className="group relative flex cursor-pointer gap-3 px-4.5 py-3 hover:bg-[#f8faff] focus-visible:bg-[#f8faff] focus-visible:outline-none"
                  >
                    <div className={`relative flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-[11px] ${cls}`}>
                      <Icon className="h-4.5 w-4.5" />
                      <span
                        className={`absolute -right-1 -bottom-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border-2 border-surface text-white ${lv.bg}`}
                      >
                        <lv.Icon className="h-2.5 w-2.5" strokeWidth={4} />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 pr-5">
                      <div className={`text-[13.5px] leading-snug ${n.read ? "text-gray-600" : "font-semibold text-gray-900"}`}>
                        {n.title}
                      </div>
                      {n.body && (
                        <div className="mt-0.5 line-clamp-3 text-[12.5px] leading-[1.45] whitespace-pre-line text-gray-500">
                          {n.body}
                        </div>
                      )}
                      <div className="mt-2 flex items-center gap-2.5 text-[12px] text-gray-500">
                        {act && (
                          <span className="inline-flex h-7 items-center rounded-lg bg-[#1447e6] px-2.5 text-[12px] font-semibold text-white group-hover:bg-[#0f36b3]">
                            {act}
                          </span>
                        )}
                        <span suppressHydrationWarning>{ago(n.created_at)}</span>
                      </div>
                    </div>
                    {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#1447e6]" aria-label="Unread" />}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(n);
                      }}
                      disabled={busy === n.id}
                      aria-label="Delete notification"
                      className="absolute top-2.5 right-3 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-gray-500 opacity-100 hover:bg-gray-100 hover:text-gray-900 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                    >
                      {busy === n.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-gray-200 px-4.5 py-3 text-[12.5px] text-gray-500">
            <span>{list.total ? `${list.total} notification${list.total === 1 ? "" : "s"}` : ""}</span>
            {list.page < list.last && (
              <button
                type="button"
                onClick={() => load(list.page + 1)}
                disabled={list.loading}
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-surface px-2.5 text-[12px] font-semibold text-gray-700 hover:border-gray-300 disabled:opacity-60"
              >
                {list.loading && <Loader2 className="h-3 w-3 animate-spin" />}
                Show older
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
