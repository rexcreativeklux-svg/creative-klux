"use client";

/**
 * Ads autopilot — the four totals, the campaign table and the history.
 * Each reads only what the server sent; nothing is estimated.
 */

import { useState } from "react";
import { Card, Chip, Empty, PlatIcon, STATUS, costOf, dayLabel, int, money, money0, unitFor, verdictOf } from "./shared";
import { typeIcon } from "./BudgetMap";
import Skeleton from "@/app/(components)/skeletons/Skeleton";

/* ─── four totals (for the account on screen) ─────────────────── */

export function Kpis({ account, overview, settings, goal, actions, now }) {
  const currency = account?.currency ?? overview?.currency ?? null;
  const cs = account?.campaigns ?? [];
  // The account's real daily spend (every live campaign) when `/ads-autopilot`
  // gives it; the managed campaigns' sum only as a fallback.
  const live = overview?.live_budget != null ? Number(overview.live_budget) || 0 : cs.reduce((s, c) => s + (Number(c.budget) || 0), 0);
  const limit = Number(account?.limit ?? overview?.limit ?? settings?.daily_spend_limit) || 0;
  const sum = (k) => cs.reduce((s, c) => s + (Number(c.last_7_days?.[k]) || 0), 0);
  const spend = sum("spend"), clicks = sum("clicks"), views = sum("impressions"), results = sum("conversions");
  const cost = account ? costOf(goal, { spend, clicks, impressions: views, conversions: results }) : null;
  const target = account?.target ?? settings?.target_cost ?? null;
  const unit = unitFor(goal);

  const id = account?.integration_id ?? overview?.integration_id;
  // `now` is when the actions were read (passed in — a render must stay pure).
  const week = (now ?? 0) - 7 * 864e5;
  const done = actions.filter(
    (a) => a.status === "applied" && (id == null || a.integration_id === id) && Date.parse(a.applied_at || a.created_at) >= week,
  );
  const stopped = done.filter((a) => a.type === "pause").reduce((s, a) => s + (Number(a.before?.daily_budget) || 0), 0);
  const pct = limit ? Math.min(100, (live / limit) * 100) : 0;

  const tile = "rounded-2xl border border-gray-200 bg-surface px-4.5 py-4";
  const k = "text-[12.5px] font-semibold text-gray-500";
  const v = "mt-1.5 text-[26px] font-extrabold tracking-tight text-gray-900";
  const d = "mt-1 text-[12.5px] text-gray-500";

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      <div className={tile}>
        <div className={k}>Live budget today</div>
        <div className={v}>
          {money0(live, currency)}{" "}
          {limit > 0 && <small className="text-[14px] font-semibold tracking-normal text-gray-500">of {money0(limit, currency)}</small>}
        </div>
        <div className={d}>
          {(() => {
            const n = overview?.live_campaigns ?? (account ? cs.length : null);
            if (n == null) return " ";
            const base = `${n} live campaign${n === 1 ? "" : "s"}`;
            return account && cs.length !== n ? `${base} · ${cs.length} managed` : base;
          })()}
          {!limit && " · no daily limit set"}
        </div>
        {limit > 0 && (
          <div className="mt-2.5 flex h-1.5 overflow-hidden rounded-full bg-[#eef1f7]">
            <i className="block h-full" style={{ width: `${pct}%`, background: pct > 99 ? "#b91c1c" : "#1447e6" }} />
          </div>
        )}
      </div>
      <div className={tile}>
        <div className={k}>Spent in the last 7 days</div>
        <div className={v}>{account && cs.length ? money0(spend, currency) : "—"}</div>
        <div className={d}>
          {!account
            ? "Needs campaign details"
            : !cs.length
              ? "No managed campaigns"
              : `${int(clicks)} clicks · ${int(views)} views${goal === "results" ? ` · ${int(results)} results` : ""}${
                  cs.length !== (overview?.live_campaigns ?? cs.length) ? " · managed campaigns" : ""
                }`}
        </div>
      </div>
      <div className={tile}>
        <div className={k}>Cost per {unit}</div>
        <div className={v}>{money(cost, currency)}</div>
        <div className={d}>
          {cost != null && target ? (
            cost <= target ? (
              <>
                <span className="font-bold text-[#15803d]">{Math.round((1 - cost / target) * 100)}% under</span> the {money(target, currency)} target
              </>
            ) : (
              <>
                <span className="font-bold text-[#b91c1c]">{Math.round((cost / target - 1) * 100)}% over</span> the {money(target, currency)} target
              </>
            )
          ) : target ? (
            `Target ${money(target, currency)}`
          ) : (
            "No target yet"
          )}
        </div>
      </div>
      <div className={tile}>
        <div className={k}>Changes this week</div>
        <div className={v}>{done.length}</div>
        <div className={d}>
          {stopped ? (
            <>
              Stopped <b className="text-gray-900">{money0(stopped, currency)}</b> a day on campaigns that weren&apos;t working
            </>
          ) : (
            "Nothing paused this week"
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── campaign table ──────────────────────────────────────────── */

const ORDER = { pause: 0, scale_down: 1, refresh: 2, scale_up: 3, keep: 4, learning: 5 };

export function CampaignTable({ account, overview, settings, goal, error, loading }) {
  const [sort, setSort] = useState("budget");
  const unit = unitFor(goal);
  const currency = account?.currency ?? null;
  const target = account?.target ?? null;
  const cs = (account?.campaigns ?? []).slice().sort((x, y) =>
    sort === "cost"
      ? (y.cost ?? -1) - (x.cost ?? -1)
      : sort === "verdict"
        ? (ORDER[x.verdict] ?? 9) - (ORDER[y.verdict] ?? 9)
        : (Number(y.budget) || 0) - (Number(x.budget) || 0),
  );
  const maxCost = Math.max((target || 0) * 2, ...cs.map((c) => c.cost || 0), 0.0001);

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="m-0 flex items-center gap-2 text-[16.5px] font-bold text-gray-900">
            {account && <PlatIcon platform={account.platform} />}
            {account ? `${account.platform_label} campaigns` : "Campaigns"}
          </h2>
          <div className="mt-0.75 text-[13px] text-gray-500">What the autopilot sees in the last 7 days, and what the next check will do.</div>
        </div>
        <div className="flex rounded-[11px] border border-gray-200 bg-surface p-0.75" role="group" aria-label="Sort campaigns">
          {[
            ["budget", "Budget"],
            ["cost", "Cost"],
            ["verdict", "Action"],
          ].map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSort(k)}
              aria-pressed={sort === k}
              className={`h-8 cursor-pointer rounded-lg px-3.5 text-[13px] font-semibold ${sort === k ? "bg-[#1447e6] text-white" : "text-gray-600 hover:text-gray-900"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col" aria-busy="true" aria-label="Loading campaigns">
          <div className="grid grid-cols-[2fr_repeat(5,minmax(0,1fr))] gap-4 border-b border-gray-200 px-3 pb-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-2.5 w-16" tone="soft" />
            ))}
          </div>
          {Array.from({ length: 4 }).map((_, r) => (
            <div key={r} className="grid grid-cols-[2fr_repeat(5,minmax(0,1fr))] items-center gap-4 border-b border-gray-100 px-3 py-4">
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-2.5 w-1/3" tone="soft" />
              </div>
              {Array.from({ length: 5 }).map((_, c) => (
                <Skeleton key={c} className="h-3 w-2/3" tone="soft" />
              ))}
            </div>
          ))}
        </div>
      ) : error ? (
        <Empty title="Campaign details couldn't be loaded">{error}</Empty>
      ) : (!account || cs.length === 0) && (overview?.live_campaigns ?? 0) > 0 && settings?.manage !== "all" ? (
        <Empty title="No campaigns made in Creativeklux here">
          This account has {overview.live_campaigns} live campaign{overview.live_campaigns === 1 ? "" : "s"} made elsewhere. The
          autopilot only manages campaigns made in Creativeklux — choose “Every campaign in my ad accounts” in Edit rules to include
          them.
        </Empty>
      ) : !account || cs.length === 0 ? (
        <Empty title="No live campaigns">Live campaigns in this ad account show up here with what the next check would do.</Empty>
      ) : (
        <div className="-mx-5.5 overflow-x-auto px-5.5">
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-left text-[12px] font-semibold whitespace-nowrap text-gray-500">
                <th className="border-b border-gray-200 px-3 pb-2.5">Campaign</th>
                <th className="border-b border-gray-200 px-3 pb-2.5">Daily budget</th>
                <th className="border-b border-gray-200 px-3 pb-2.5 text-right">Spent (7 days)</th>
                <th className="border-b border-gray-200 px-3 pb-2.5">Cost per {unit}</th>
                <th className="border-b border-gray-200 px-3 pb-2.5">Click rate</th>
                <th className="border-b border-gray-200 px-3 pb-2.5">Next check</th>
              </tr>
            </thead>
            <tbody>
              {cs.map((c) => {
                const v = verdictOf(c.verdict);
                const cur = c.currency ?? currency;
                const budget = Number(c.budget) || 0;
                const next = Number(c.proposed_budget);
                const col =
                  c.cost == null || !target ? "#8792ad" : c.cost > target * 1.5 ? "#ef4444" : c.cost <= target * 0.8 ? "#22c55e" : "#1447e6";
                const ctrD = c.ctr != null && c.ctr_30_days ? ((c.ctr - c.ctr_30_days) / c.ctr_30_days) * 100 : null;
                return (
                  <tr key={c.id} className="hover:bg-gray-50/60">
                    <td className="border-b border-gray-100 px-3 py-3.5 align-middle">
                      <div className="min-w-55">
                        <b className="block text-[13.5px] font-semibold text-gray-900">{c.name}</b>
                        <span className="text-[12px] text-gray-500">ID {c.id}</span>
                      </div>
                    </td>
                    <td className="border-b border-gray-100 px-3 py-3.5 align-middle font-semibold whitespace-nowrap tabular-nums text-gray-900">
                      {c.verdict === "pause" ? (
                        <>
                          {money0(budget, cur)}
                          <span className="mx-1 text-gray-400">→</span>
                          <span className="text-[#b91c1c]">Paused</span>
                        </>
                      ) : Number.isFinite(next) && next !== budget ? (
                        <>
                          <span className="font-medium text-gray-500">{money0(budget, cur)}</span>
                          <span className="mx-1 text-gray-400">→</span>
                          <span className={next > budget ? "text-[#15803d]" : "text-[#92400e]"}>{money0(next, cur)}</span>
                        </>
                      ) : (
                        money0(budget, cur)
                      )}
                    </td>
                    <td className="border-b border-gray-100 px-3 py-3.5 text-right align-middle tabular-nums text-gray-900">
                      {money(c.last_7_days?.spend, cur)}
                    </td>
                    <td className="border-b border-gray-100 px-3 py-3.5 align-middle">
                      <div className="w-37.5">
                        <div className="font-bold tabular-nums text-gray-900">
                          {c.cost == null ? "—" : money(c.cost, cur)}{" "}
                          {target ? <small className="font-medium text-gray-500">target {money(target, cur)}</small> : null}
                        </div>
                        {c.cost != null && (
                          <div className="relative mt-1.75 h-1.5 rounded-full bg-[#eef1f7]">
                            <i
                              className="absolute top-0 bottom-0 left-0 rounded-full"
                              style={{ width: `${Math.min(100, (c.cost / maxCost) * 100)}%`, background: col }}
                            />
                            {target ? (
                              <em className="absolute -top-1 -bottom-1 w-0.5 rounded-sm bg-gray-900" style={{ left: `${(target / maxCost) * 100}%` }} />
                            ) : null}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="border-b border-gray-100 px-3 py-3.5 align-middle whitespace-nowrap tabular-nums text-gray-900">
                      {c.ctr == null ? "—" : `${Number(c.ctr).toFixed(2)}%`}
                      {ctrD != null && (
                        <small
                          className={`block text-[12px] ${ctrD < -15 ? "text-[#b91c1c]" : ctrD > 5 ? "text-[#15803d]" : "text-gray-500"}`}
                        >
                          {ctrD > 0 ? "+" : ""}
                          {Math.round(ctrD)}% vs 30 days
                        </small>
                      )}
                    </td>
                    <td className="border-b border-gray-100 px-3 py-3.5 align-middle">
                      <Chip className={v.chip}>{v.label}</Chip>
                      {c.reason && <div className="mt-1.25 max-w-65 text-[12px] leading-snug text-gray-500">{c.reason}</div>}
                      {c.judged === false && c.verdict !== "learning" && (
                        <div className="mt-1 text-[11.5px] text-gray-400">Not judged yet</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/* ─── history ─────────────────────────────────────────────────── */

const HIST_ICON = {
  pause: "bg-[#fee2e2] text-[#b91c1c]",
  scale_up: "bg-[#dcfce7] text-[#15803d]",
  scale_down: "bg-[#fef3c7] text-[#92400e]",
  refresh: "bg-[#efe9ff] text-[#6d28d9]",
};

export function History({ actions, error, onRetry }) {
  const [filter, setFilter] = useState("");
  const list = actions.filter((a) => a.status !== "suggested" && (!filter || a.status === filter));
  let last = "";

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="m-0 text-[16.5px] font-bold text-gray-900">What the autopilot did</h2>
          <div className="mt-0.75 text-[13px] text-gray-500">Every change, newest first.</div>
        </div>
        <div className="flex rounded-[11px] border border-gray-200 bg-surface p-0.75" role="group" aria-label="Filter history">
          {[
            ["", "All"],
            ["applied", "Done"],
            ["failed", "Failed"],
            ["dismissed", "Dismissed"],
          ].map(([k, l]) => (
            <button
              key={k || "all"}
              type="button"
              onClick={() => setFilter(k)}
              aria-pressed={filter === k}
              className={`h-8 cursor-pointer rounded-lg px-3 text-[13px] font-semibold ${filter === k ? "bg-[#1447e6] text-white" : "text-gray-600 hover:text-gray-900"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      {error ? (
        <Empty title="Couldn't load the history">
          {error}{" "}
          <button type="button" onClick={onRetry} className="cursor-pointer font-semibold text-[#1447e6] underline">
            Try again
          </button>
        </Empty>
      ) : list.length === 0 ? (
        <Empty title="No changes yet">Changes the autopilot makes, and the ones you approve or dismiss, are listed here.</Empty>
      ) : (
        list.map((a) => {
          const when = a.applied_at || a.created_at;
          const day = dayLabel(when);
          const head = day !== last ? day : null;
          const first = last === "";
          last = day;
          const { Icon } = typeIcon(a.type);
          const st = STATUS[a.status] ?? { label: a.status, chip: "bg-gray-100 text-gray-600" };
          return (
            <div key={a.id}>
              {head && <div className={`mb-1.5 text-[12.5px] font-bold text-gray-500 ${first ? "" : "mt-4.5"}`}>{head}</div>}
              <div className={`flex gap-3 py-3 ${head ? "" : "border-t border-gray-100"}`}>
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${HIST_ICON[a.type] ?? HIST_ICON.refresh}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <b className="text-[13.5px] leading-snug font-semibold text-gray-900">{a.headline}</b>
                  {a.reason && <p className="mt-0.75 mb-0 text-[12.5px] leading-[1.45] text-gray-500">{a.reason}</p>}
                  {a.error && <p className="mt-0.75 mb-0 text-[12.5px] leading-[1.45] text-[#b91c1c]">{a.error}</p>}
                  <div className="mt-1.75 flex flex-wrap items-center gap-2 text-[12px] text-gray-500">
                    <Chip className={st.chip}>{st.label}</Chip>
                    <PlatIcon platform={a.platform} size={14} />
                    <span suppressHydrationWarning>
                      {a.platform_label} · {new Date(when).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })
      )}
    </Card>
  );
}
