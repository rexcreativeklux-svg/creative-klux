"use client";

/**
 * /api-keys — Settings › API keys.
 *
 *   GET    /api-keys       the brand's live keys, newest first
 *   POST   /api-keys       {name, copilot_id?} → the full key, ONCE
 *   DELETE /api-keys/{id}  revoke
 *
 * The full key (`api_key`) lives only in the create modal's state and is
 * dropped when the modal closes — only its hash is kept on the server, and the
 * list shows `key_prefix`.
 *
 * AI apps connected over MCP are keys too (named "<App> (MCP)"), so they are
 * listed — and disconnected — here.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bot, KeyRound, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import ConfirmDialog from "@/app/(components)/ConfirmDialog";
import { useCopilotsState } from "@/app/(dashboard)/(pages)/copilot/_data/copilots";
import { fetchApiKeys, MCP_SERVER_URL, revokeApiKey } from "@/(lib)/developerApi";
import CreateKeyModal from "../_developer/CreateKeyModal";
import { ago, CopyField, day, EmptyState, ErrorBanner, GhostButton, PageHeader, PrimaryButton, Spinner } from "../_developer/ui";

const isMcpKey = (key) => /\(MCP\)\s*$/.test(key?.name ?? "");

export default function ApiKeysPage() {
  const { activeBrandId, activeBrand, token } = useAuth();
  const [keys, setKeys] = useState(null);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState(null); // the key row
  const [revokeBusy, setRevokeBusy] = useState(false);
  const { items: copilots } = useCopilotsState();

  const load = useCallback(
    () =>
      fetchApiKeys({ brandId: activeBrandId })
        .then((r) => {
          setError(null);
          setKeys(Array.isArray(r?.keys) ? r.keys : []);
        })
        .catch((err) => setError(err.message)),
    [activeBrandId],
  );

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const copilotName = useMemo(() => {
    const map = new Map(copilots.map((c) => [String(c.id), c.name]));
    return (id) => (id == null ? null : map.get(String(id)) ?? null);
  }, [copilots]);

  const confirmRevoke = async () => {
    if (!revoking) return;
    setRevokeBusy(true);
    try {
      await revokeApiKey(revoking.id, { brandId: activeBrandId });
      setKeys((list) => (list ?? []).filter((k) => k.id !== revoking.id));
      toast.success(isMcpKey(revoking) ? "Disconnected" : "Key revoked");
      setRevoking(null);
    } catch (err) {
      toast.error(err.message);
      if (err.status === 404) {
        setRevoking(null);
        load();
      }
    } finally {
      setRevokeBusy(false);
    }
  };

  return (
    <div style={{ fontFamily: "Inter, system-ui, sans-serif" }} className="pb-16">
      <div className="mx-auto flex max-w-305 flex-col gap-5">
        <PageHeader
          Icon={KeyRound}
          title="API keys"
          sub={`Let your own app or an AI assistant work for ${activeBrand?.name || "this brand"}.`}
          action={
            <PrimaryButton onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" />
              Create API key
            </PrimaryButton>
          }
        />

        <ErrorBanner message={error} onRetry={load} />

        {!keys && !error && <Spinner />}

        {keys && keys.length === 0 && (
          <EmptyState
            Icon={KeyRound}
            text="Connect your own app or an AI assistant. Each key works for this brand and uses its credits."
            action={
              <PrimaryButton onClick={() => setCreating(true)}>
                <Plus className="h-4 w-4" />
                Create API key
              </PrimaryButton>
            }
          />
        )}

        {keys && keys.length > 0 && (
          <section className="overflow-hidden rounded-[18px] border border-gray-200 bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-180 border-collapse text-left">
                <thead>
                  <tr className="text-[12px] font-semibold text-gray-500">
                    <th className="px-5 py-3">Name</th>
                    <th className="px-3 py-3">Key</th>
                    <th className="px-3 py-3">Last used</th>
                    <th className="px-3 py-3 text-right">Uses</th>
                    <th className="px-3 py-3">Created</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {keys.map((k) => {
                    const mcp = isMcpKey(k);
                    const copilot = copilotName(k.copilot_id);
                    return (
                      <tr key={k.id} className="border-t border-gray-100 align-middle">
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <b className="text-[13.5px] font-semibold text-gray-900">{k.name}</b>
                            {mcp && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#efe9ff] px-2 py-0.5 text-[11px] font-semibold text-[#6d28d9]">
                                <Bot className="h-3 w-3" />
                                AI app
                              </span>
                            )}
                            {k.paid_by && (
                              <span className="rounded-full bg-[#e9f8ef] px-2 py-0.5 text-[11px] font-semibold text-[#15803d]">
                                {k.paid_by === "dexisphere" ? "Paid by Dexisphere" : `Paid by ${k.paid_by}`}
                              </span>
                            )}
                          </div>
                          {copilot && <span className="text-[12px] text-gray-500">Copilot: {copilot}</span>}
                        </td>
                        <td className="px-3 py-3.5 font-mono text-[12.5px] text-gray-600">{k.key_prefix}</td>
                        <td className="px-3 py-3.5 text-[13px] text-gray-600">{ago(k.last_used_at)}</td>
                        <td className="px-3 py-3.5 text-right text-[13px] text-gray-600">{k.use_count ?? 0}</td>
                        <td className="px-3 py-3.5 text-[13px] text-gray-600">{day(k.created_at)}</td>
                        <td className="px-5 py-3.5 text-right">
                          <GhostButton danger onClick={() => setRevoking(k)}>
                            <Trash2 className="h-3.5 w-3.5" />
                            {mcp ? "Disconnect" : "Revoke"}
                          </GhostButton>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <McpCard />
      </div>

      <CreateKeyModal
        open={creating}
        brandId={activeBrandId}
        copilots={copilots}
        onCreated={(key) => key && setKeys((list) => [key, ...(list ?? []).filter((k) => k.id !== key.id)])}
        onClose={() => setCreating(false)}
      />

      <ConfirmDialog
        open={!!revoking}
        title={revoking && isMcpKey(revoking) ? `Disconnect ${revoking.name}?` : `Revoke "${revoking?.name ?? ""}"?`}
        message="Apps using this key stop working straight away."
        confirmLabel={revoking && isMcpKey(revoking) ? "Disconnect" : "Revoke"}
        variant="danger"
        busy={revokeBusy}
        onConfirm={confirmRevoke}
        onCancel={() => !revokeBusy && setRevoking(null)}
      />
    </div>
  );
}

function McpCard() {
  return (
    <section className="flex flex-col gap-3 rounded-[18px] border border-gray-200 bg-surface p-5.5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#efe9ff] text-[#6d28d9]">
          <Bot className="h-5 w-5" />
        </div>
        <div>
          <b className="block text-[14.5px] text-gray-900">Connect an AI app (MCP)</b>
          <span className="text-[12.5px] text-gray-500">Add it as a custom connector in Claude, ChatGPT or Cursor.</span>
        </div>
      </div>
      <CopyField value={MCP_SERVER_URL} what="Server URL copied" />
      <p className="text-[12.5px] leading-normal text-gray-500">
        Each connected app shows up above as <b className="text-gray-700">&lt;App&gt; (MCP)</b> — disconnect it there.
        Writing-only work is free over MCP; images and video use the brand&apos;s credits.
      </p>
    </section>
  );
}
