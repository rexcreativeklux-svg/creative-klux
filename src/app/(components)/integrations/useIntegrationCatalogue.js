"use client";

// useIntegrationCatalogue
// ─────────────────────────────────────────────────────────────────────────────
// The brand's connected accounts, and the only way to change them. Shared by the
// Integrations page and the copilot's Plugins screen so the two cannot connect
// the same account differently.
//
// Everything is server-side: the API runs each platform's OAuth and holds the
// tokens. This hook only
//   1. reads GET integrations/catalogue — the one source for what is connected,
//      what is waiting for an account choice, and each row's label;
//   2. opens the consent tab for a connect (serverOAuth.js);
//   3. drives the account chooser for the platforms that need one (a Facebook
//      Page, an Instagram business account, an ad account);
//   4. disconnects by platform.
//
// A connection that still needs its account chosen is NOT connected — a tool
// firing with no account id is the bug that state exists to prevent — so it is
// surfaced as `awaitingSelection` ("Finish connecting"), never as connected.
//
// Failures are reported through `notify(message, type)` in the server's own
// words: they name the actual problem ("OAuth client for x is not configured"),
// which is more use than "connection failed".

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { toApiPlatform } from "@/(lib)/creativesApi";
import { runServerOAuth } from "./serverOAuth";
import { invalidate } from "@/(lib)/requestCache";
import { HIDDEN_PROVIDER_IDS, COMING_SOON_PLATFORMS } from "@/(lib)/integrations/platforms";

// The API's keys, mapped back to the app's ids where they differ (X).
const FROM_API_PLATFORM = { x: "twitter" };
const fromApiPlatform = (provider) => FROM_API_PLATFORM[provider] || provider;

/**
 * Fired on `window` every time a catalogue is read, carrying the new connected
 * count — so the sidebar's badge follows a connect/disconnect made on the
 * Connections page (or the copilot's Plugins screen) without refetching.
 */
const COUNT_EVENT = "ck:connections-count";

/**
 * How many accounts are connected: rows the app actually offers (hidden
 * providers don't count) that are fully connected. "Choose an account to
 * finish" is NOT connected, so it isn't counted either.
 */
export const countConnected = (rows) =>
  rows.filter((r) => r.connected && !HIDDEN_PROVIDER_IDS.has(r.id)).length;

/** A catalogue response's rows, in the app's shape. */
const toRows = (res) =>
  res.integrations
    .filter((e) => e?.provider)
    .map((e) => ({
      id: fromApiPlatform(e.provider),
      provider: e.provider,
      label: e.label || e.provider,
      family: e.family ?? null,
      isOauth: !!e.is_oauth,
      connected: !!e.connected,
      awaitingSelection: !!e.awaiting_selection,
      selects: !!e.selects,
      accountLabel: e.account_label || null,
      // "form" for Bluesky, Telegram and Discord: connected by typing details
      // into ConnectFormModal rather than through a sign-in window.
      connectMode: e.connect || "oauth",
      fields: Array.isArray(e.fields) ? e.fields : [],
    }));

/**
 * Just the number of connected accounts for the active brand — for the
 * sidebar's Connections badge. Reads the catalogue once per brand, then follows
 * every later read made by useIntegrationCatalogue (COUNT_EVENT).
 *
 * @returns {number|null} The count, 0 when nothing is connected, or null while
 *   loading / when the catalogue couldn't be read (so no badge is shown rather
 *   than a misleading 0).
 */
export function useConnectedCount() {
  const { activeBrandId, fetchIntegrationCatalogue } = useAuth();
  const [count, setCount] = useState(null);

  useEffect(() => {
    let alive = true;
    fetchIntegrationCatalogue(activeBrandId).then((res) => {
      if (alive) setCount(res?.ok ? countConnected(toRows(res)) : null);
    });
    return () => {
      alive = false;
    };
  }, [fetchIntegrationCatalogue, activeBrandId]);

  useEffect(() => {
    const onCount = (e) => setCount(e.detail);
    window.addEventListener(COUNT_EVENT, onCount);
    return () => window.removeEventListener(COUNT_EVENT, onCount);
  }, []);

  return count;
}

/**
 * @param {object}   [options]
 * @param {(message: string, type: "success"|"error") => void} [options.notify]
 * @returns catalogue state + connect / chooser / disconnect actions.
 */
export function useIntegrationCatalogue({ notify } = {}) {
  const {
    activeBrandId,
    fetchIntegrationCatalogue,
    connectIntegrationProvider,
    connectIntegrationCredentials,
    fetchIntegrationAccounts,
    selectIntegrationAccount,
    disconnectIntegrationPlatform,
  } = useAuth();

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  // Why the catalogue couldn't be read (server's words), or null.
  const [error, setError] = useState(null);
  const [connectingId, setConnectingId] = useState(null);
  const [disconnectingId, setDisconnectingId] = useState(null);
  // The open account chooser: { platformId, accounts, message, loadingId }.
  const [picker, setPicker] = useState(null);
  // The open details form for a form-connected network: { platformId, label, fields, error }.
  const [form, setForm] = useState(null);
  const [formBusy, setFormBusy] = useState(false);

  const say = useCallback(
    (message, type = "success") => {
      if (message) notify?.(message, type);
    },
    [notify],
  );

  /** Store a catalogue response. Returns its rows (or null when it failed). */
  const applyCatalogue = useCallback((res) => {
    if (!res?.ok) {
      setError(res?.message || "Couldn't load your integrations.");
      return null;
    }
    const rows = toRows(res);
    setEntries(rows);
    setError(null);
    window.dispatchEvent(
      new CustomEvent(COUNT_EVENT, { detail: countConnected(rows) }),
    );
    return rows;
  }, []);

  /** Re-read the catalogue. Safe from an event handler. */
  const refresh = useCallback(
    // Always the server's current answer — this runs after a connect, a
    // choice or a disconnect, which the shared cache can't know about.
    async () => {
      // The pages' integrations list is stale now too.
      invalidate("integrations|");
      return applyCatalogue(
        await fetchIntegrationCatalogue(activeBrandId, { fresh: true }),
      );
    },
    [applyCatalogue, fetchIntegrationCatalogue, activeBrandId],
  );

  // Load on mount and whenever the active brand changes. State is only set in
  // the response callbacks, never synchronously in the effect body. `alive`
  // drops a response that lands after a brand switch.
  useEffect(() => {
    let alive = true;
    fetchIntegrationCatalogue(activeBrandId)
      .then((res) => {
        if (alive) applyCatalogue(res);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [fetchIntegrationCatalogue, activeBrandId, applyCatalogue]);

  /** app platform id → its catalogue row. */
  const byPlatform = useMemo(
    () => new Map(entries.map((e) => [e.id, e])),
    [entries],
  );

  /**
   * Open the account chooser for a platform: fetch what can be picked. An empty
   * list arrives with a `message` saying why (no Pages, a personal Instagram
   * account, no ad accounts shared) — the chooser shows that instead of nothing.
   * A refused lookup opens it too, with the server's error as the message, so
   * Disconnect is still reachable however the backend chooses to say "nothing
   * to pick".
   */
  const openChooser = useCallback(
    async (platformId) => {
      const res = await fetchIntegrationAccounts(
        toApiPlatform(platformId),
        activeBrandId,
      );
      if (!res.ok) {
        say(res.message, "error");
        setPicker({
          platformId,
          accounts: [],
          message: res.message,
          loadingId: null,
        });
        return;
      }
      setPicker({
        platformId,
        accounts: res.accounts,
        message: res.message,
        loadingId: null,
      });
    },
    [fetchIntegrationAccounts, activeBrandId, say],
  );

  /** Start a connect: consent tab → (maybe) account chooser → refreshed row. */
  const connect = useCallback(
    async (platformId) => {
      if (!activeBrandId) {
        say("Select a brand first.", "error");
        return;
      }

      if (COMING_SOON_PLATFORMS.has(platformId)) {
        say(`${byPlatform.get(platformId)?.label || "This network"} is coming soon.`, "info");
        return;
      }

      // Bluesky, Telegram and Discord have no sign-in window — ask for the
      // details instead.
      const row = byPlatform.get(platformId);
      if (row?.connectMode === "form") {
        setForm({ platformId, label: row.label, fields: row.fields, error: null });
        return;
      }

      setConnectingId(platformId);
      try {
        const result = await runServerOAuth(() =>
          connectIntegrationProvider(toApiPlatform(platformId), activeBrandId),
        );

        if (result.status === "blocked") {
          say("Allow pop-ups for this site, then try again.", "error");
          return;
        }
        if (result.status === "error") say(result.message, "error");

        // Whatever the tab reported — or didn't: a closed tab and a dropped
        // message look the same from here — the catalogue says what was stored.
        const rows = await refresh();
        const row = rows?.find((e) => e.id === platformId);

        if (result.needsSelection || row?.awaitingSelection) {
          await openChooser(platformId);
        } else if (result.status === "success") {
          say(result.message || "Connected", "success");
        }
      } finally {
        setConnectingId(null);
      }
    },
    [activeBrandId, connectIntegrationProvider, refresh, openChooser, say, byPlatform],
  );

  /** The details form was sent — the server checks them with the network. */
  const submitForm = useCallback(
    async (values) => {
      if (!form) return;
      const { platformId, label } = form;
      setFormBusy(true);
      setConnectingId(platformId);
      try {
        const res = await connectIntegrationCredentials(
          toApiPlatform(platformId),
          values,
          activeBrandId,
        );
        if (!res.ok) {
          setForm((f) => (f ? { ...f, error: res.message } : f));
          return;
        }
        setForm(null);
        say(res.data?.message || `${label} connected`);
        await refresh();
      } finally {
        setFormBusy(false);
        setConnectingId(null);
      }
    },
    [form, connectIntegrationCredentials, activeBrandId, refresh, say],
  );

  const closeForm = useCallback(() => setForm(null), []);

  /** The user picked an account in the chooser — finish the connection. */
  const pickAccount = useCallback(
    async (account) => {
      if (!picker) return;
      const { platformId } = picker;
      setPicker((p) => (p ? { ...p, loadingId: account.id } : p));

      const res = await selectIntegrationAccount(
        toApiPlatform(platformId),
        account.id,
        activeBrandId,
      );
      if (!res.ok) {
        say(res.message, "error");
        // A refused choice usually means a stale list — fetch it again.
        await openChooser(platformId);
        return;
      }
      setPicker(null);
      say(res.data?.message || `${account.name || "Account"} connected`);
      await refresh();
    },
    [picker, selectIntegrationAccount, activeBrandId, openChooser, refresh, say],
  );

  const closeChooser = useCallback(() => setPicker(null), []);

  const disconnect = useCallback(
    async (platformId) => {
      setDisconnectingId(platformId);
      try {
        const res = await disconnectIntegrationPlatform(
          toApiPlatform(platformId),
          activeBrandId,
        );
        if (!res.ok) {
          say(res.message || "Failed to disconnect", "error");
          return false;
        }
        say("Integration disconnected.");
        await refresh();
        return true;
      } finally {
        setDisconnectingId(null);
      }
    },
    [disconnectIntegrationPlatform, activeBrandId, refresh, say],
  );

  // Drop the connection the chooser is for — the way out when the login that
  // was approved has nothing to pick (e.g. a Google account with no ad account).
  const disconnectFromChooser = useCallback(async () => {
    if (!picker) return;
    if (await disconnect(picker.platformId)) setPicker(null);
  }, [picker, disconnect]);

  return {
    entries,
    byPlatform,
    loading,
    error,
    refresh,
    connect,
    connectingId,
    disconnect,
    disconnectingId,
    openChooser,
    // Props ready to spread into <ConnectFormModal /> (rendered when open).
    connectForm: {
      open: !!form,
      platformId: form?.platformId || null,
      label: form?.label || "",
      fields: form?.fields || [],
      error: form?.error || null,
      submitting: formBusy,
      onSubmit: submitForm,
      onClose: closeForm,
    },
    // Props ready to spread into <PlatformPageModal /> (rendered when open).
    chooser: {
      open: !!picker,
      pages: picker?.accounts || [],
      message: picker?.message || null,
      loadingPageId: picker?.loadingId || null,
      onSelect: pickAccount,
      onClose: closeChooser,
      onDisconnect: disconnectFromChooser,
      disconnecting: !!picker && disconnectingId === picker.platformId,
    },
  };
}
