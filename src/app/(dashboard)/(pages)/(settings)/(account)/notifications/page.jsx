"use client";

/**
 * /notifications — Settings → Notifications.
 *
 * Everything on screen comes from `GET /notifications/settings`:
 *   channels   master switches (in_app, email, chat) — off turns that channel
 *              off for every event, so the column greys out
 *   email_to   where emails go; empty = the brand owner's account email
 *   events     every event the server sends, with its `label` and a switch per
 *              channel. A new event on the server shows up here on its own.
 *
 * Each switch saves as it changes with `PUT /notifications/settings`, sending
 * only that one value, and the screen is replaced with the full settings the
 * server returns.
 */

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Bell,
  Image as ImageIcon,
  Link2,
  Loader2,
  Mail,
  Megaphone,
  MessageCircle,
  MoreHorizontal,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import {
  fetchNotificationSettings,
  saveNotificationSettings,
} from "@/(lib)/notificationsApi";
import { eventCategory } from "@/app/(components)/notifications/notificationLinks";

const CHANNELS = ["in_app", "email", "chat"];
const COLUMN = { in_app: "In the app", email: "Email", chat: "Chat" };

const GROUPS = [
  { id: "posts", title: "Posts", Icon: ImageIcon, cls: "bg-[#eef3ff] text-[#1447e6]" },
  { id: "ads", title: "Ads", Icon: Megaphone, cls: "bg-[#e9f8ef] text-[#15803d]" },
  { id: "inbox", title: "Smart Inbox", Icon: MessageCircle, cls: "bg-[#fff1e7] text-[#c2410c]" },
  { id: "copilot", title: "Copilot", Icon: Sparkles, cls: "bg-[#efe9ff] text-[#6d28d9]" },
  { id: "smartlinks", title: "SmartLinks", Icon: Link2, cls: "bg-[#eef4fe] text-[#1c64d6]" },
  { id: "other", title: "Other", Icon: MoreHorizontal, cls: "bg-gray-100 text-gray-600" },
];

// A line under each event's label. The server sends only `label`; if it ever
// sends `description`, that wins. Unknown events simply have no second line.
const HINT = {
  post_published: "When a post goes out, and on which platforms.",
  post_failed: "A post, or a planned post, did not go out.",
  posts_waiting: "Posts your copilot made that need your OK.",
  post_scheduled: "Your copilot put a post on the calendar.",
  post_deleted: "A post was removed from a platform.",
  ads_autopilot: "Changes it made, and suggestions waiting for you.",
  ad_created: "A new campaign or ad, and whether it is live.",
  ad_status_changed: "A campaign started or stopped spending.",
  ad_failed: "An ad could not be made, changed or deleted.",
  ad_deleted: "A campaign was deleted or archived.",
  inbox_needs_you: "A message or comment your copilot could not answer.",
  copilot_action: "Emails it sent and things it deleted for you.",
  smartlink_signup: "Someone left their email on one of your SmartLinks.",
};

function Switch({ checked, disabled, onChange, label, busy }) {
  return (
    <label className={`relative inline-block h-6.5 w-11 shrink-0 ${disabled ? "" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        className="peer absolute inset-0 z-10 m-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
        checked={!!checked}
        disabled={disabled || busy}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={label}
      />
      <i
        className={`absolute inset-0 rounded-full transition-colors ${checked ? "bg-[#1447e6]" : "bg-[#cfd6e4]"} ${
          disabled ? "opacity-40" : ""
        } peer-focus-visible:ring-3 peer-focus-visible:ring-[#dbe5ff]`}
      />
      <i
        className={`absolute top-0.75 left-0.75 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-4.5" : ""
        } ${disabled ? "opacity-60" : ""}`}
      />
    </label>
  );
}

export default function NotificationSettingsPage() {
  const { activeBrandId, activeBrand, user, token } = useAuth();
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(null); // key of the switch being saved
  const [email, setEmail] = useState("");

  // State is set only in the promise callbacks (this repo's rules reject a
  // synchronous setState in an effect).
  const load = useCallback(
    () =>
      fetchNotificationSettings({ brandId: activeBrandId })
        .then((r) => {
          setError(null);
          setSettings(r?.settings ?? null);
          setEmail(r?.settings?.email_to ?? "");
        })
        .catch((err) => setError(err.message)),
    [activeBrandId],
  );

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const save = async (patch, key, optimistic) => {
    setSaving(key);
    if (optimistic) setSettings(optimistic);
    try {
      const r = await saveNotificationSettings(patch, { brandId: activeBrandId });
      if (r?.settings) {
        setSettings(r.settings);
        setEmail(r.settings.email_to ?? "");
      }
      toast.success("Saved");
    } catch (err) {
      toast.error(err.message);
      load();
    } finally {
      setSaving(null);
    }
  };

  const setMaster = (ch, on) =>
    save({ channels: { [ch]: on } }, `m:${ch}`, {
      ...settings,
      channels: { ...settings.channels, [ch]: on },
    });

  const setEvent = (ev, ch, on) =>
    save({ events: { [ev]: { [ch]: on } } }, `${ev}:${ch}`, {
      ...settings,
      events: { ...settings.events, [ev]: { ...settings.events[ev], [ch]: on } },
    });

  const saveEmail = () => {
    const v = email.trim();
    if ((settings?.email_to ?? "") === v) return;
    if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      toast.error("Enter a full email address, or leave it empty to use your account email.");
      return;
    }
    save({ email_to: v || null }, "email_to");
  };

  const ownerEmail = user?.email || "";

  const channelCards = settings
    ? [
        {
          key: "in_app",
          title: "In the app",
          sub: "The bell at the top of every page",
          Icon: Bell,
          cls: "bg-[#eef3ff] text-[#1447e6]",
          foot: "Turning this off also stops the red badge.",
        },
        {
          key: "email",
          title: "Email",
          sub: settings.email_to || ownerEmail || "Your account email",
          Icon: Mail,
          cls: "bg-[#fff1e7] text-[#c2410c]",
          foot: (
            <label className="block">
              Send to a different address
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={saveEmail}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                placeholder={ownerEmail || "Your account email"}
                disabled={saving === "email_to"}
                className="mt-1.5 h-10.5 w-full rounded-[11px] border border-gray-200 bg-surface px-3 text-[14px] text-gray-900 outline-none focus:border-[#1447e6] focus:ring-3 focus:ring-[#dbe5ff]"
              />
            </label>
          ),
        },
        {
          key: "chat",
          title: "WhatsApp and Telegram",
          sub: "The chat you use with your copilot",
          Icon: MessageCircle,
          cls: "bg-[#e9f8ef] text-[#15803d]",
          foot: "Telegram always delivers. WhatsApp only delivers within 24 hours of your last message to your copilot.",
        },
      ]
    : [];

  // Every event the server sent, under its group — in the design's order
  // (HINT's), with any event the design doesn't know after those, in the
  // server's order.
  const ORDER = Object.keys(HINT);
  const rank = (k) => (ORDER.includes(k) ? ORDER.indexOf(k) : ORDER.length);
  const grouped = settings
    ? GROUPS.map((g) => ({
        ...g,
        events: Object.entries(settings.events ?? {})
          .filter(([k]) => eventCategory(k) === g.id)
          .sort(([a], [b]) => rank(a) - rank(b)),
      })).filter((g) => g.events.length)
    : [];

  return (
    <div style={{ fontFamily: "Inter, system-ui, sans-serif" }} className="pb-16">
      <div className="mx-auto flex max-w-305 flex-col gap-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11.5 w-11.5 shrink-0 items-center justify-center rounded-[14px] bg-[#1447e6] text-white">
            <Bell className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="m-0 text-[25px] font-extrabold tracking-tight text-gray-900">Notifications</h1>
            <div className="mt-0.5 text-[13.5px] text-gray-500">
              Choose what Creativeklux tells you about{activeBrand?.name ? ` for ${activeBrand.name}` : ""}, and where. Changes save as you go.
            </div>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-[14px] border border-[#fbd5d5] bg-[#fff5f5] px-4 py-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626]" />
            <div className="text-[13.5px] text-[#b91c1c]">
              {error}{" "}
              <button type="button" onClick={load} className="cursor-pointer font-semibold underline">
                Try again
              </button>
            </div>
          </div>
        )}

        {!settings && !error && (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-[#1447e6]" />
          </div>
        )}

        {settings && (
          <>
            <div className="grid grid-cols-1 gap-3.5 min-[1000px]:grid-cols-3">
              {channelCards.map((c) => (
                <div key={c.key} className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-surface p-4.5">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${c.cls}`}>
                      <c.Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <b className="block text-[14.5px] text-gray-900">{c.title}</b>
                      <span className="block truncate text-[12.5px] text-gray-500">{c.sub}</span>
                    </div>
                    <Switch
                      checked={settings.channels?.[c.key]}
                      busy={saving === `m:${c.key}`}
                      onChange={(on) => setMaster(c.key, on)}
                      label={c.title}
                    />
                  </div>
                  <div className="border-t border-gray-100 pt-3 text-[12.5px] leading-normal text-gray-500">{c.foot}</div>
                </div>
              ))}
            </div>

            <section className="rounded-[18px] border border-gray-200 bg-surface p-5.5">
              <div className="overflow-x-auto">
                <table className="w-full min-w-130 border-collapse">
                  <thead>
                    <tr>
                      <th className="px-2.5 pb-2.5 text-left text-[12px] font-semibold text-gray-500">Tell me when</th>
                      {CHANNELS.map((ch) => (
                        <th
                          key={ch}
                          className={`w-27.5 px-2.5 pb-2.5 text-center text-[12px] font-semibold ${
                            settings.channels?.[ch] ? "text-gray-500" : "text-gray-300"
                          }`}
                        >
                          {COLUMN[ch]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {grouped.map((g, gi) => (
                      <GroupRows key={g.id} group={g} first={gi === 0} settings={settings} saving={saving} onToggle={setEvent} />
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 border-t border-gray-100 pt-3 text-[12.5px] leading-normal text-gray-500">
                <b className="text-gray-700">Chat:</b> sent to the WhatsApp or Telegram chat you use with your copilot. WhatsApp only
                delivers if you&apos;ve messaged your copilot in the last 24 hours.
              </p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function GroupRows({ group, first, settings, saving, onToggle }) {
  return (
    <>
      <tr>
        <td colSpan={4} className={`px-2.5 pb-2 text-[13px] font-bold text-gray-900 ${first ? "pt-1" : "pt-5.5"}`}>
          <span className="inline-flex items-center gap-2.25">
            <span className={`flex h-6.5 w-6.5 items-center justify-center rounded-lg ${group.cls}`}>
              <group.Icon className="h-4 w-4" />
            </span>
            {group.title}
          </span>
        </td>
      </tr>
      {group.events.map(([key, ev]) => (
        <tr key={key}>
          <td className="border-t border-gray-100 px-2.5 py-3.25 align-middle">
            <b className="block text-[13.5px] font-semibold text-gray-900">{ev.label || key}</b>
            {(ev.description || HINT[key]) && (
              <span className="text-[12.5px] text-gray-500">{ev.description || HINT[key]}</span>
            )}
          </td>
          {CHANNELS.map((ch) => (
            <td key={ch} className="border-t border-gray-100 px-2.5 py-3.25 text-center align-middle">
              <div className="flex justify-center">
                <Switch
                  checked={ev[ch]}
                  disabled={!settings.channels?.[ch]}
                  busy={saving === `${key}:${ch}`}
                  onChange={(on) => onToggle(key, ch, on)}
                  label={`${ev.label || key}: ${COLUMN[ch]}`}
                />
              </div>
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
