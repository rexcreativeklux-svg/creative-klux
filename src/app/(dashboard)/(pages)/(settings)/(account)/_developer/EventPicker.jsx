"use client";

/**
 * The webhook event picker. Every event, group and label comes from
 * `GET /webhooks/events`, so a new event on the server shows up here on its own.
 *
 * What gets sent, per the guide:
 *   All events         ["*"]
 *   a whole group      "<prefix>.*"  (e.g. Social → "post.*")
 *   single events      their own names
 *
 * A group's prefix is read off its events ("post.published" → "post"), not
 * kept in a table here.
 */

import { useMemo } from "react";

const prefixOf = (event) => String(event).split(".")[0];

/** [{name, events: [{event, label}], prefixes: ["post"]}] in the server's order. */
export function groupEvents(events) {
  const groups = [];
  const byName = new Map();
  for (const e of events ?? []) {
    const name = e.group || "Other";
    if (!byName.has(name)) {
      const g = { name, events: [], prefixes: [] };
      byName.set(name, g);
      groups.push(g);
    }
    const g = byName.get(name);
    g.events.push(e);
    const p = prefixOf(e.event);
    if (!g.prefixes.includes(p)) g.prefixes.push(p);
  }
  return groups;
}

/** Is this one event covered by the selection? */
export function isPicked(selection, event) {
  return selection.includes("*") || selection.includes(event) || selection.includes(`${prefixOf(event)}.*`);
}

/** A group's own prefixes, unless another group shares one (then it can't use the wildcard). */
const ownWildcards = (group, groups) =>
  group.prefixes.every((p) => groups.filter((g) => g.prefixes.includes(p)).length === 1)
    ? group.prefixes.map((p) => `${p}.*`)
    : null;

/** Rewrite the selection as wildcards where a whole group is picked, single events elsewhere. */
function normalise(picked, groups, allEvents) {
  if (allEvents.length && allEvents.every((e) => picked.has(e.event))) return ["*"];
  const out = [];
  for (const g of groups) {
    const all = g.events.every((e) => picked.has(e.event));
    const wild = ownWildcards(g, groups);
    if (all && wild) out.push(...wild);
    else g.events.forEach((e) => picked.has(e.event) && out.push(e.event));
  }
  return out;
}

export default function EventPicker({ events, value, onChange }) {
  const groups = useMemo(() => groupEvents(events), [events]);
  const allEvents = events ?? [];

  // Expanded view: the set of single events the current selection covers.
  const picked = new Set(allEvents.filter((e) => isPicked(value, e.event)).map((e) => e.event));
  const allOn = value.includes("*");

  const set = (next) => onChange(normalise(next, groups, allEvents));

  const toggleAll = () => onChange(allOn ? [] : ["*"]);

  const toggleGroup = (g) => {
    const next = new Set(picked);
    const on = g.events.every((e) => next.has(e.event));
    g.events.forEach((e) => (on ? next.delete(e.event) : next.add(e.event)));
    set(next);
  };

  const toggleEvent = (event) => {
    const next = new Set(picked);
    if (next.has(event)) next.delete(event);
    else next.add(event);
    set(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-gray-200 px-3.5 py-2.5">
        <input type="checkbox" checked={allOn} onChange={toggleAll} className="h-4 w-4 cursor-pointer accent-[#1447e6]" />
        <span className="text-[13.5px] font-semibold text-gray-900">All events</span>
        <span className="ml-auto font-mono text-[11.5px] text-gray-400">*</span>
      </label>

      {groups.map((g) => {
        const on = g.events.filter((e) => picked.has(e.event)).length;
        const full = on === g.events.length;
        const wild = ownWildcards(g, groups);
        return (
          <div key={g.name} className="rounded-xl border border-gray-200">
            <label className="flex cursor-pointer items-center gap-2.5 border-b border-gray-100 px-3.5 py-2.5">
              <input
                type="checkbox"
                checked={full}
                ref={(el) => el && (el.indeterminate = on > 0 && !full)}
                onChange={() => toggleGroup(g)}
                className="h-4 w-4 cursor-pointer accent-[#1447e6]"
              />
              <span className="text-[13.5px] font-semibold text-gray-900">{g.name}</span>
              {wild && <span className="ml-auto font-mono text-[11.5px] text-gray-400">{wild.join(", ")}</span>}
            </label>
            <div className="flex flex-col py-1">
              {g.events.map((e) => (
                <label key={e.event} className="flex cursor-pointer items-center gap-2.5 px-3.5 py-1.5 pl-9.5">
                  <input
                    type="checkbox"
                    checked={picked.has(e.event)}
                    onChange={() => toggleEvent(e.event)}
                    className="h-4 w-4 cursor-pointer accent-[#1447e6]"
                  />
                  <span className="text-[13px] text-gray-700">{e.label || e.event}</span>
                  <span className="ml-auto font-mono text-[11.5px] text-gray-400">{e.event}</span>
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** "All events", "3 events", "Social, 1 more" — for list rows. */
export function describeEvents(selection, events) {
  if (!Array.isArray(selection) || selection.length === 0) return "No events";
  if (selection.includes("*")) return "All events";
  const groups = groupEvents(events);
  const parts = selection.map((s) => {
    if (s.endsWith(".*")) {
      const g = groups.find((x) => x.prefixes.includes(s.slice(0, -2)));
      return g ? `All ${g.name}` : s;
    }
    return (events ?? []).find((e) => e.event === s)?.label || s;
  });
  return parts.length > 2 ? `${parts.slice(0, 2).join(", ")} +${parts.length - 2} more` : parts.join(", ");
}
