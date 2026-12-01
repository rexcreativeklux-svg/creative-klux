"use client";

/**
 * /ad-intelligence/ads-autopilot — the Ads autopilot.
 *
 * Built from creativeklux-notifications-copilot-autopilot.html and wired to:
 *   GET  /ads-autopilot             settings, each account's live budget, waiting count, next_run
 *   GET  /ads-autopilot/campaigns   per account: limit, target, currency, campaigns + verdicts
 *   GET  /ads-autopilot/actions     every change made or suggested
 *   PUT  /ads-autopilot/settings    mode switch + Edit rules (only what changed)
 *   POST /ads-autopilot/run         Check now (300 s timeout)
 *   POST …/actions/{id}/approve|dismiss, …/actions/approve-all
 *
 * The three reads load independently: when one fails (on Nov 30 `/campaigns`
 * answered 404 "Endpoint not found."), its sections say so in the server's
 * words and the rest of the page still works.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { SkeletonStatRow, SkeletonTable } from "@/app/(components)/skeletons/PageSkeleton";
import { useAuth } from "@/context/AuthContext";
import {
  approveAllAutopilotActions,
  approveAutopilotAction,
  dismissAutopilotAction,
  fetchAutopilot,
  fetchAutopilotActions,
  fetchAutopilotCampaigns,
  pingAutopilot,
  runAutopilot,
  saveAutopilotSettings,
} from "@/(lib)/adsAutopilotApi";
import { pingNotifications } from "@/(lib)/notificationsApi";
import { listCopilots } from "../../copilot/_data/copilotApi";
import BudgetMap from "./_components/BudgetMap";
import { CampaignTable, History, Kpis } from "./_components/Sections";
import { ConfirmAuto, RulesCard, RulesDrawer, commonCurrency } from "./_components/Rules";
import { ErrorNote, btnGhost, timeAgo } from "./_components/shared";

const MODES = [
  ["off", "Off"],
  ["approve", "I approve changes"],
  ["auto", "Fully automatic"],
];

export default function AdsAutopilotPage() {
  const { activeBrandId, token } = useAuth();
  const router = useRouter();
  const brand = useMemo(() => ({ brandId: activeBrandId }), [activeBrandId]);

  // Each read remembers which brand it answered for; it is "loading" while that
  // isn't the brand on screen (derived, so a brand switch needs no setState in
  // an effect).
  const [ovRes, setOv] = useState({ data: null, error: null, brand: undefined });
  const [bdRes, setBd] = useState({ data: null, error: null, brand: undefined });
  const [acts, setActs] = useState({ list: [], error: null, at: null });
  const ov = { ...ovRes, loading: ovRes.brand !== activeBrandId };
  const bd = { ...bdRes, loading: bdRes.brand !== activeBrandId };
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(null); // action id | "all" | "run" | "mode"
  const [drawer, setDrawer] = useState(false);
  const [confirmAuto, setConfirmAuto] = useState(false);

  // `/ads-autopilot` can take 10 s+ on the server, so each read lands on its
  // own, and only the newest round may write (a brand switch mid-load must not
  // let the old brand's slower answer land last).
  const round = useRef(0);
  const load = useCallback(async () => {
    const id = ++round.current;
    const live = () => id === round.current;
    const settle = (p, ok, fail) => p.then((v) => live() && ok(v)).catch((e) => live() && fail(e.message));
    const b = brand.brandId;
    await Promise.allSettled([
      settle(fetchAutopilot(brand), (data) => setOv({ data, error: null, brand: b }), (error) => setOv({ data: null, error, brand: b })),
      settle(fetchAutopilotCampaigns(brand), (data) => setBd({ data, error: null, brand: b }), (error) => setBd({ data: null, error, brand: b })),
      // `at`: when the list was read — "changes this week" counts back from it.
      settle(
        fetchAutopilotActions(brand),
        (r) => setActs({ list: r?.actions ?? [], error: null, at: Date.now() }),
        (error) => setActs({ list: [], error, at: Date.now() }),
      ),
    ]);
  }, [brand]);

  useEffect(() => {
    if (!token || !activeBrandId) return;
    load();
  }, [token, activeBrandId, load]);

  const settings = ov.data?.settings ?? null;
  const goal = bd.data?.goal ?? settings?.goal ?? "clicks";
  const ovData = ovRes.data;
  const bdData = bdRes.data;
  const ovAccounts = useMemo(() => ovData?.accounts ?? [], [ovData]);
  const bdAccounts = useMemo(() => bdData?.accounts ?? [], [bdData]);

  // Tabs: every ad account either read knows about, in the server's order.
  const tabs = useMemo(() => {
    const seen = new Map();
    for (const a of [...bdAccounts, ...ovAccounts]) if (!seen.has(a.integration_id)) seen.set(a.integration_id, a);
    return [...seen.values()];
  }, [bdAccounts, ovAccounts]);

  // Open on the first account with live campaigns, else the first.
  const liveIn = (t) =>
    Math.max(t.campaigns?.length ?? 0, ovAccounts.find((o) => o.integration_id === t.integration_id)?.live_campaigns ?? 0);
  const fallback = (tabs.find((t) => liveIn(t) > 0) ?? tabs[0])?.integration_id ?? null;
  const current = tabs.some((t) => t.integration_id === selected) ? selected : fallback;
  const account = bdAccounts.find((a) => a.integration_id === current) ?? null;
  const overview = ovAccounts.find((a) => a.integration_id === current) ?? null;
  const waiting = acts.list.filter((a) => a.status === "suggested");
  const currency = commonCurrency(tabs);
  const mixed = new Set(tabs.map((t) => t.currency).filter(Boolean)).size > 1;

  const after = async () => {
    await load();
    pingAutopilot();
    pingNotifications();
  };

  /** Save settings; returns true, or the server's message. */
  const save = async (patch, msg) => {
    try {
      const r = await saveAutopilotSettings(patch, brand);
      if (r?.settings) setOv((s) => ({ ...s, data: { ...s.data, settings: r.settings } }));
      toast.success(msg);
      after();
      return true;
    } catch (err) {
      toast.error(err.message);
      return err.message;
    }
  };

  const mode = !settings?.enabled ? "off" : settings.mode;
  const pickMode = async (m) => {
    if (m === mode || busy) return;
    if (m === "auto") return setConfirmAuto(true);
    setBusy("mode");
    const res =
      m === "off" ? await save({ enabled: false }, "Ads autopilot is off") : await save({ enabled: true, mode: "approve" }, "You approve each change");
    setBusy(null);
    // The server refuses to turn on without a daily limit (422) — open the form.
    if (res !== true && !settings?.daily_spend_limit) setDrawer(true);
  };
  const turnOnAuto = async () => {
    setConfirmAuto(false);
    setBusy("mode");
    const res = await save({ enabled: true, mode: "auto" }, "Fully automatic is on");
    setBusy(null);
    if (res !== true && !settings?.daily_spend_limit) setDrawer(true);
  };

  const run = async () => {
    setBusy("run");
    try {
      const r = await runAutopilot(brand);
      const found = r?.actions?.length ?? 0;
      const problems = r?.summary?.problems ?? [];
      toast.success(found ? `Found ${found} change${found === 1 ? "" : "s"}` : "Checked — every campaign is within your rules");
      problems.forEach((p) => toast.error(typeof p === "string" ? p : p?.message ?? JSON.stringify(p)));
    } catch (err) {
      toast.error(
        err.timeout
          ? "The check is taking longer than usual. It keeps running on the server — you'll get a notification when it's done."
          : err.message,
      );
    } finally {
      setBusy(null);
      after();
    }
  };

  const approve = async (a) => {
    setBusy(a.id);
    try {
      const r = await approveAutopilotAction(a.id, brand);
      const done = r?.action ?? a;
      if (done.status === "failed") toast.error(done.error || r?.message || "That change couldn't be made");
      else toast.success(`Done: ${done.headline ?? a.headline}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
      after();
    }
  };

  const dismiss = async (a) => {
    setBusy(a.id);
    try {
      await dismissAutopilotAction(a.id, brand);
      toast.success("Dismissed");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
      after();
    }
  };

  const approveAll = async () => {
    setBusy("all");
    try {
      const r = await approveAllAutopilotActions(brand);
      const list = r?.actions ?? [];
      const failed = list.filter((x) => x.status === "failed");
      toast.success(list.length ? `${list.length - failed.length} change${list.length - failed.length === 1 ? "" : "s"} made` : "Nothing to approve");
      failed.forEach((x) => toast.error(`${x.headline}: ${x.error ?? "failed"}`));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
      after();
    }
  };

  // "Make creatives": approve the suggestion, then hand the job to the copilot
  // with the request filled in (the copilot runs its brief first).
  const fresh = async (a) => {
    setBusy(a.id);
    try {
      await approveAutopilotAction(a.id, brand);
    } catch (err) {
      toast.error(err.message);
      setBusy(null);
      after();
      return;
    }
    const task = `Make new ad creatives for “${a.campaign_name}” on ${a.platform_label} to replace the tired ones. Keep the same offer and audience.`;
    try {
      const r = await listCopilots();
      const rows = r?.copilots ?? r?.data?.copilots ?? r?.data ?? (Array.isArray(r) ? r : []);
      const first = Array.isArray(rows) ? rows[0] : null;
      pingAutopilot();
      if (first?.id != null) router.push(`/copilot/${first.id}?task=${encodeURIComponent(task)}`);
      else {
        toast.message("Create a copilot first, then ask it for the new creatives.");
        router.push("/copilot");
      }
    } catch (err) {
      toast.error(err.message);
      setBusy(null);
    }
  };

  const n = ovAccounts.length;
  const sub = ov.loading
    ? "Loading…"
    : !settings
      ? ""
      : !settings.enabled
        ? "Off. Your campaigns run as they are."
        : [
            `Managing ${n} ad account${n === 1 ? "" : "s"}`,
            `checks every ${settings.check_every_hours} hours`,
            settings.last_run_at ? `last check ${timeAgo(settings.last_run_at)}` : "not checked yet",
            ov.data?.next_run ? `next ${timeAgo(ov.data.next_run)}` : null,
          ]
            .filter(Boolean)
            .join(" · ");

  return (
    <div style={{ fontFamily: "Inter, system-ui, sans-serif" }} className="pb-16">
      <div className="flex flex-col gap-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11.5 w-11.5 shrink-0 items-center justify-center rounded-[14px] bg-[#1447e6] text-white">
              <Activity className="h-5.5 w-5.5" />
            </div>
            <div>
              <h1 className="m-0 text-[25px] font-extrabold tracking-tight text-gray-900">Ads autopilot</h1>
              <div className="mt-0.5 text-[13.5px] text-gray-500" suppressHydrationWarning>
                {sub}
              </div>
            </div>
          </div>
          {settings && (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex rounded-[11px] border border-gray-200 bg-surface p-0.75" role="radiogroup" aria-label="Autopilot mode">
                {MODES.map(([m, l]) => {
                  const on = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => pickMode(m)}
                      disabled={busy === "mode"}
                      className={`flex h-9 cursor-pointer items-center gap-1.75 rounded-lg px-3.5 text-[13px] font-semibold disabled:cursor-wait ${
                        on ? (m === "off" ? "bg-[#475569] text-white" : "bg-[#1447e6] text-white") : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      {m === "off" && <span className="h-1.75 w-1.75 rounded-full bg-current opacity-80" />}
                      {l}
                    </button>
                  );
                })}
              </div>
              <button type="button" onClick={run} disabled={!!busy} className={btnGhost}>
                {busy === "run" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {busy === "run" ? "Checking campaigns…" : "Check now"}
              </button>
            </div>
          )}
        </div>

        {!activeBrandId && <ErrorNote>Pick a brand in the top bar to use the ads autopilot.</ErrorNote>}
        {ov.error && <ErrorNote onRetry={load}>{ov.error}</ErrorNote>}

        {!activeBrandId ? null : ov.loading && !ov.data ? (
          <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading the ads autopilot">
            {/* The dark budget map + waiting panel */}
            <div className="grid grid-cols-1 overflow-hidden rounded-[22px] bg-[#0b1430] min-[1000px]:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
              <div className="flex flex-col gap-4 p-6.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="h-4 w-36 animate-pulse rounded bg-white/10" />
                  <div className="h-8 w-72 max-w-[60%] animate-pulse rounded-xl bg-white/10" />
                </div>
                <div className="h-16 animate-pulse rounded-xl bg-white/6" />
                <div className="h-16 animate-pulse rounded-xl bg-white/6" />
                <div className="h-3 w-3/4 animate-pulse rounded bg-white/10" />
                <div className="mt-2 h-4 w-1/2 animate-pulse rounded bg-white/10" />
              </div>
              <div className="flex flex-col gap-3 bg-[#111d45] p-6.5">
                <div className="h-4 w-32 animate-pulse rounded bg-white/10" />
                <div className="h-3 w-full animate-pulse rounded bg-white/6" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-white/6" />
              </div>
            </div>
            <SkeletonStatRow count={4} columns="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4" />
            <SkeletonTable rows={4} columns={6} />
          </div>
        ) : (
          <>
            <BudgetMap
              tabs={tabs}
              selected={current}
              onSelect={setSelected}
              account={account}
              overview={overview}
              campaignsError={bd.error}
              campaignsLoading={bd.loading}
              settings={settings}
              goal={goal}
              waiting={waiting}
              busy={busy}
              onApprove={approve}
              onDismiss={dismiss}
              onFresh={fresh}
              onApproveAll={approveAll}
            />

            {tabs.length > 0 && <Kpis account={account} overview={overview} settings={settings} goal={goal} actions={acts.list} now={acts.at} />}

            {tabs.length > 0 && <CampaignTable account={account} overview={overview} settings={settings} goal={goal} error={bd.error} loading={bd.loading} />}

            <div className="grid grid-cols-1 items-start gap-5 min-[1000px]:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
              <History actions={acts.list} error={acts.error} onRetry={load} />
              {settings && (
                <RulesCard
                  settings={settings}
                  currency={currency}
                  mixed={mixed}
                  // The account on screen first, so its average and currency match the map.
                  defaultTarget={(account?.target != null ? account : bdAccounts.find((a) => a.target != null))?.target ?? null}
                  targetCurrency={(account?.target != null ? account : bdAccounts.find((a) => a.target != null))?.currency ?? null}
                  onEdit={() => setDrawer(true)}
                />
              )}
            </div>
          </>
        )}
      </div>

      <RulesDrawer open={drawer} settings={settings} currency={currency} onClose={() => setDrawer(false)} onSave={save} />
      <ConfirmAuto open={confirmAuto} onCancel={() => setConfirmAuto(false)} onConfirm={turnOnAuto} />
    </div>
  );
}
