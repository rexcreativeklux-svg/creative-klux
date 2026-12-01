"use client";

/**
 * The navy summary: the daily budget map (one tab per ad account) beside
 * "Waiting for you".
 *
 * Map: two bars, "Live now" and "After suggestions". Each campaign is a segment
 * sized by its daily budget and coloured by the server's `verdict`; the limit is
 * a dashed line; a campaign the next check would pause is drawn hatched on the
 * second bar. Under it, one plain sentence of what approving would do — built
 * only from the campaigns' own numbers.
 *
 * When `/ads-autopilot/campaigns` can't be read, the map falls back to the
 * account's live budget from `/ads-autopilot` and says why the rest is missing.
 */

import { useState } from "react";
import { AlertCircle, Loader2, Pause, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { PlatIcon, VERDICT, btn, money, money0, unitFor, verdictOf, xs } from "./shared";

const TYPE_ICON = {
  pause: { Icon: Pause, cls: "bg-[rgba(248,113,113,.16)] text-[#f87171]" },
  scale_up: { Icon: TrendingUp, cls: "bg-[rgba(52,211,153,.16)] text-[#34d399]" },
  scale_down: { Icon: TrendingDown, cls: "bg-[rgba(251,191,36,.16)] text-[#fbbf24]" },
  refresh: { Icon: Sparkles, cls: "bg-[rgba(183,148,255,.16)] text-[#b794ff]" },
};
export const typeIcon = (t) => TYPE_ICON[t] ?? TYPE_ICON.refresh;

const STRIPES = "repeating-linear-gradient(135deg,#8792ad 0 6px,#7a849d 6px 12px)";
const GHOST =
  "repeating-linear-gradient(135deg,rgba(248,113,113,.22) 0 6px,rgba(248,113,113,.08) 6px 12px)";

const names = (cs) => cs.map((c) => `“${c.name}”`).join(" and ");

export default function BudgetMap({
  tabs,
  selected,
  onSelect,
  account, // the campaigns-response account, or null
  overview, // the /ads-autopilot account, or null
  campaignsError,
  campaignsLoading,
  settings,
  goal,
  waiting,
  busy,
  onApprove,
  onDismiss,
  onFresh,
  onApproveAll,
}) {
  const [tip, setTip] = useState(null);
  const currency = account?.currency ?? overview?.currency ?? null;
  const limit = Number(account?.limit ?? overview?.limit ?? settings?.daily_spend_limit) || 0;
  const cs = account?.campaigns ?? [];
  const managed = cs.reduce((s, c) => s + (Number(c.budget) || 0), 0);
  // `/ads-autopilot` counts EVERY live campaign; `/campaigns` lists only the
  // ones the autopilot manages (with "Only campaigns made in Creativeklux",
  // those made elsewhere are left out). The difference is drawn as a grey
  // "not managed" block so "Live now" is the account's real daily spend.
  const total = Number(overview?.live_budget) || 0;
  const unmanaged = account ? Math.max(0, total - managed) : 0;
  const unmanagedCount = account ? Math.max(0, (overview?.live_campaigns ?? 0) - cs.length) : 0;
  const now = account ? managed + unmanaged : total;
  const after = cs.reduce((s, c) => s + (Number(c.proposed_budget) || 0), 0) + unmanaged;
  const scale = Math.max(limit, now, after, 1) * 1.04;
  const UNMANAGED = "repeating-linear-gradient(135deg,rgba(255,255,255,.14) 0 6px,rgba(255,255,255,.06) 6px 12px)";
  const unmanagedSeg = unmanaged > 0 && (
    <div
      key="unmanaged"
      className="relative h-full min-w-1.5 overflow-hidden rounded-[9px] outline-1 -outline-offset-1 outline-dashed outline-white/25"
      style={{ flex: `0 0 calc(${(unmanaged / scale) * 100}% - 3px)`, background: UNMANAGED }}
      title={`${unmanagedCount || "Some"} campaign${unmanagedCount === 1 ? "" : "s"} the autopilot doesn't manage`}
    >
      {(unmanaged / scale) * 100 > 9 && (
        <span className="absolute top-3 right-2 left-2.5 truncate text-[12px] leading-tight font-bold text-[#dbe3f7]">
          Not managed
          <i className="block font-semibold not-italic opacity-75">{money0(unmanaged, currency)}</i>
        </span>
      )}
    </div>
  );
  const unit = unitFor(goal);

  const seg = (c, val, ghost) => {
    const v = verdictOf(c.verdict);
    const w = (val / scale) * 100;
    return (
      <div
        key={c.id}
        onMouseMove={(e) => setTip({ c, x: e.clientX, y: e.clientY })}
        onMouseLeave={() => setTip(null)}
        className="relative h-full min-w-1.5 overflow-hidden rounded-[9px] transition-[flex-basis] duration-500"
        style={{
          flex: `0 0 calc(${w}% - 3px)`,
          background: ghost ? GHOST : v.striped ? STRIPES : v.color,
          outline: ghost ? "1px dashed rgba(248,113,113,.6)" : undefined,
          outlineOffset: -1,
        }}
      >
        {w > 9 && (
          <span
            className={`absolute top-3 right-2 left-2.5 truncate text-[12px] leading-tight font-bold ${ghost ? "text-[#fca5a5]" : "text-[#0b1430]"}`}
          >
            {c.name}
            <i className="block font-semibold not-italic opacity-75">{money0(val, c.currency ?? currency)}</i>
          </span>
        )}
      </div>
    );
  };

  const limitLine = (label) =>
    limit > 0 && (
      <div className="absolute -top-2 -bottom-2 z-2 w-0 border-l-2 border-dashed border-white" style={{ left: `${(limit / scale) * 100}%` }}>
        {label && (
          <em className="absolute -top-5.5 -left-px -translate-x-1/2 rounded-md bg-[#1a2757] px-1.75 py-0.5 text-[11px] font-bold whitespace-nowrap text-white not-italic">
            Limit {money0(limit, currency)}
          </em>
        )}
      </div>
    );

  // One plain sentence of what approving the suggestions would do.
  let say = null;
  if (account) {
    const of = (v) => cs.filter((c) => c.verdict === v);
    const pauses = of("pause"), ups = of("scale_up"), downs = of("scale_down"), fresh = of("refresh");
    const parts = [];
    if (pauses.length)
      parts.push(<>stop <b className="text-white">{money0(pauses.reduce((s, c) => s + (+c.budget || 0), 0), currency)}</b> a day on {names(pauses)}</>);
    if (ups.length) {
      const costs = ups.map((c) => c.cost).filter((x) => x != null);
      parts.push(
        <>
          move <b className="text-white">{money0(ups.reduce((s, c) => s + (+c.proposed_budget || 0) - (+c.budget || 0), 0), currency)}</b> to {names(ups)}
          {costs.length > 0 && <>, your cheapest at <b className="text-white">{money(Math.min(...costs), currency)}</b> a {unit}</>}
        </>,
      );
    }
    if (downs.length)
      parts.push(
        <>cut <b className="text-white">{money0(downs.reduce((s, c) => s + (+c.budget || 0) - (+c.proposed_budget || 0), 0), currency)}</b> from {names(downs)} to get back under your limit</>,
      );
    say = (
      <>
        {cs.length === 0 ? (
          unmanagedCount > 0 || unmanaged > 0 ? (
            <>
              {account.platform_label} has {unmanagedCount || "some"} live campaign{unmanagedCount === 1 ? "" : "s"}, but{" "}
              {unmanagedCount === 1 ? "it wasn't" : "none were"} made in Creativeklux, so the autopilot leaves{" "}
              {unmanagedCount === 1 ? "it" : "them"} alone. To include {unmanagedCount === 1 ? "it" : "them"}, choose{" "}
              <b className="text-white">Every campaign in my ad accounts</b> in Edit rules.
            </>
          ) : (
            <>No live campaigns in {account.platform_label} right now.</>
          )
        ) : parts.length ? (
          <>
            Approving the suggestions would{" "}
            {parts.map((p, i) => (
              <span key={i}>
                {i > 0 && ", and "}
                {p}
              </span>
            ))}
            .
          </>
        ) : (
          <>
            Every campaign in {account.platform_label} is within your rules
            {account.target ? <> — the target is <b className="text-white">{money(account.target, currency)}</b> a {unit}</> : null}.
          </>
        )}
        {fresh.length > 0 && <> {names(fresh)} {fresh.length > 1 ? "need" : "needs"} new creatives.</>}
        {cs.length > 0 && unmanaged > 0 && (
          <> {money0(unmanaged, currency)} a day on campaigns made outside Creativeklux isn&apos;t managed.</>
        )}
      </>
    );
  }

  const cantMove = (account ?? overview) && (account?.can_move_budget ?? overview?.can_move_budget) === false;
  const label = account?.platform_label ?? overview?.platform_label;
  const nonRefresh = waiting.some((a) => a.type !== "refresh");

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-[22px] bg-[#0b1430] text-white min-[1000px]:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      {/* ── Map ── */}
      <div className="flex flex-col bg-[linear-gradient(180deg,#0e1a40,#0b1430)] px-7 pt-6 pb-6.5">
        <div className="mb-5.5 flex flex-wrap items-center gap-3">
          <h3 className="m-0 text-[15px] font-bold">Daily budget map</h3>
          {tabs.length > 0 && (
            <div className="ml-auto flex flex-wrap gap-1 rounded-[11px] bg-white/6 p-0.75">
              {tabs.map((t) => (
                <button
                  key={t.integration_id}
                  type="button"
                  onClick={() => onSelect(t.integration_id)}
                  aria-pressed={t.integration_id === selected}
                  className={`flex h-8 cursor-pointer items-center gap-1.75 rounded-lg px-2.75 text-[12.5px] font-semibold ${
                    t.integration_id === selected ? "bg-white/12 text-white" : "text-[#a5b4d8] hover:text-white"
                  }`}
                  title={t.account_name || undefined}
                >
                  <PlatIcon platform={t.platform} size={14} onNavy />
                  {t.platform_label}
                </button>
              ))}
            </div>
          )}
        </div>

        {!tabs.length ? (
          <p className="m-0 text-[14px] leading-relaxed text-[#dbe3f7]">
            Connect an ad account in Connections to use the autopilot.
          </p>
        ) : (
          <>
            <div className="mb-4.5 grid grid-cols-1 items-center gap-3.5 sm:grid-cols-[118px_minmax(0,1fr)]">
              <div className="text-[12.5px] leading-snug text-[#a5b4d8]">
                Live now<b className="block text-[20px] font-extrabold tracking-tight text-white">{money0(now, currency)} a day</b>
              </div>
              <div className="relative h-16 rounded-xl bg-white/4">
                <div className="absolute inset-0 flex gap-0.75">
                  {account
                    ? [...cs.map((c) => seg(c, Number(c.budget) || 0)), unmanagedSeg]
                    : now > 0 && (
                        <div className="h-full rounded-[9px] bg-[#6d8cff]" style={{ flex: `0 0 ${(now / scale) * 100}%` }} />
                      )}
                </div>
                {limitLine(true)}
                {limit > 0 && now > limit && (
                  <span className="absolute top-1/2 right-1.5 z-3 -translate-y-1/2 rounded-md bg-[#7f1d1d] px-1.5 py-0.5 text-[11px] font-extrabold text-[#fecaca]">
                    {money0(now - limit, currency)} over
                  </span>
                )}
              </div>
            </div>

            {account && (
              <div className="mb-4.5 grid grid-cols-1 items-center gap-3.5 sm:grid-cols-[118px_minmax(0,1fr)]">
                <div className="text-[12.5px] leading-snug text-[#a5b4d8]">
                  After suggestions<b className="block text-[20px] font-extrabold tracking-tight text-white">{money0(after, currency)} a day</b>
                </div>
                <div className="relative h-16 rounded-xl bg-white/4">
                  <div className="absolute inset-0 flex gap-0.75">
                    {cs.map((c) => (c.verdict === "pause" ? seg(c, Number(c.budget) || 0, true) : seg(c, Number(c.proposed_budget) || 0)))}
                    {unmanagedSeg}
                  </div>
                  {limitLine(false)}
                </div>
              </div>
            )}

            {account && (
              <div className="mt-1.5 mb-4 flex flex-wrap gap-3.5 text-[12px] text-[#a5b4d8]">
                {Object.entries(VERDICT).map(([k, v]) => (
                  <span key={k} className="inline-flex items-center gap-1.5">
                    <i className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ background: v.striped ? STRIPES : v.color }} />
                    {v.legend}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-auto border-t border-white/8 pt-4 text-[15px] leading-relaxed text-[#dbe3f7]">
              {campaignsLoading ? (
                <span className="flex flex-col gap-2" aria-busy="true" aria-label="Reading your campaigns">
                  <span className="block h-3.5 w-4/5 animate-pulse rounded bg-white/10" />
                  <span className="block h-3.5 w-1/2 animate-pulse rounded bg-white/10" />
                </span>
              ) : campaignsError ? (
                <span className="flex items-start gap-2 text-[13.5px] text-[#fecaca]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Campaign details couldn&apos;t be loaded: {campaignsError}</span>
                </span>
              ) : account ? (
                say
              ) : (
                <span className="text-[13.5px] text-[#a5b4d8]">No campaign details for this account yet.</span>
              )}
            </div>
            {cantMove && (
              <div className="mt-3 flex items-start gap-2 text-[12.5px] text-[#fde68a]">
                <AlertCircle className="mt-px h-4 w-4 shrink-0" />
                {label} budgets can&apos;t be changed from Creativeklux yet. The autopilot can pause campaigns here; change budgets in {label}&apos;s own ads manager.
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Waiting for you ── */}
      <div className="flex flex-col gap-2.5 bg-[#111d45] px-6 py-5.5">
        <div className="mb-0.5 flex items-center gap-2.5">
          <h3 className="m-0 text-[15px] font-bold">Waiting for you</h3>
          <span className="rounded-full bg-[#1447e6] px-2.25 py-0.5 text-[12px] font-extrabold">{waiting.length}</span>
          <div className="flex-1" />
          {nonRefresh && (
            <button
              type="button"
              onClick={onApproveAll}
              disabled={!!busy}
              className={`${btn} ${xs} bg-white! text-[#0b1430]! hover:bg-[#e6ecff]!`}
            >
              {busy === "all" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Approve all
            </button>
          )}
        </div>
        {waiting.length === 0 ? (
          <p className="m-0 px-0.5 py-1.5 text-[13.5px] leading-relaxed text-[#a5b4d8]">
            {!settings?.enabled
              ? "The autopilot is off. Turn it on to get suggestions for your campaigns."
              : settings.mode === "auto"
                ? "Nothing waiting. In fully automatic mode, changes are made for you and listed under “What the autopilot did”."
                : "Nothing waiting. Suggestions from the next check land here, and you get a notification."}
          </p>
        ) : (
          waiting.map((a) => {
            const { Icon, cls } = typeIcon(a.type);
            return (
              <div key={a.id} className="flex items-start gap-3 rounded-[14px] border border-white/8 bg-white/6 px-3.5 py-3">
                <div className={`flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-[9px] ${cls}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <b className="block text-[13.5px] leading-snug">{a.headline}</b>
                  <p className="mt-0.75 mb-2.25 text-[12.5px] leading-[1.45] text-[#b9c4e2]">{a.reason}</p>
                  <div className="flex gap-1.5">
                    {a.type === "refresh" ? (
                      <button type="button" onClick={() => onFresh(a)} disabled={!!busy} className={`${btn} ${xs} bg-white! text-[#0b1430]! hover:bg-[#e6ecff]!`}>
                        {busy === a.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Make creatives
                      </button>
                    ) : (
                      <button type="button" onClick={() => onApprove(a)} disabled={!!busy} className={`${btn} ${xs} bg-white! text-[#0b1430]! hover:bg-[#e6ecff]!`}>
                        {busy === a.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Approve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDismiss(a)}
                      disabled={!!busy}
                      className={`${btn} ${xs} border! border-white/18! bg-transparent! text-[#dbe3f7]! hover:bg-white/8!`}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {tip && (
        <div
          className="pointer-events-none fixed z-150 max-w-70 rounded-xl bg-white px-3.25 py-2.75 text-[12.5px] leading-[1.45] text-[#0b1220] shadow-[0_14px_34px_rgba(11,20,48,.28)]"
          style={{ left: Math.min(tip.x + 14, (typeof window !== "undefined" ? window.innerWidth : 1200) - 300), top: tip.y + 16 }}
        >
          <b className="mb-0.5 block text-[13px]">{tip.c.name}</b>
          {money(tip.c.budget, tip.c.currency ?? currency)} a day
          {tip.c.proposed_budget !== tip.c.budget && (
            <> → {tip.c.verdict === "pause" ? "paused" : money(tip.c.proposed_budget, tip.c.currency ?? currency)}</>
          )}
          <br />
          <span className={`my-1.5 inline-block rounded-full px-2.5 py-1 text-[11.5px] font-bold ${verdictOf(tip.c.verdict).chip}`}>
            {verdictOf(tip.c.verdict).label}
          </span>
          {tip.c.reason && <span className="block text-[#64748b]">{tip.c.reason}</span>}
        </div>
      )}
    </div>
  );
}
