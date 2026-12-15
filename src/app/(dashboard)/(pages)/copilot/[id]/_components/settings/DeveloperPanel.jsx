"use client";

/**
 * Developer — driving this copilot from your own code.
 *
 * Keys come from `GET /api-keys` (the brand's keys), filtered to the ones made
 * for this copilot (`copilot_id`). Create makes one for this copilot with the
 * same copy-once modal as Settings › API keys; revoking and the full list live
 * there.
 *
 * The base URL and example are the external API's (`servers` and `POST /ask`
 * in https://api.creativeklux.com/docs/openapi.json): a key answers as the
 * copilot it was made for, so the request names no copilot.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, ExternalLink, KeyRound, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { API_DOCS_URL, EXTERNAL_API_BASE, fetchApiKeys } from "@/(lib)/developerApi";
import CreateKeyModal from "@/app/(dashboard)/(pages)/(settings)/(account)/_developer/CreateKeyModal";
import { ago } from "@/app/(dashboard)/(pages)/(settings)/(account)/_developer/ui";
import { Section, GhostButton } from "./settingsUi";

export default function DeveloperPanel({ copilot }) {
  const { activeBrandId, token } = useAuth();
  const [keys, setKeys] = useState(null);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(
    () =>
      fetchApiKeys({ brandId: activeBrandId })
        .then((r) => {
          setError(null);
          const all = Array.isArray(r?.keys) ? r.keys : [];
          setKeys(all.filter((k) => String(k.copilot_id) === String(copilot.id)));
        })
        .catch((err) => setError(err.message)),
    [activeBrandId, copilot.id],
  );

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const example = `curl ${EXTERNAL_API_BASE}/ask \\
  -H "Authorization: Bearer $CREATIVE_KLUX_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"message": "${(copilot.description || "What can you do?").replace(/'/g, "")}"}'`;

  const copy = async (value, what) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${what} copied`);
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Section title="API reference" description="Connect this copilot to your own code or product.">
        {/* ── Keys ─────────────────────────────────────────── */}
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <p className="flex-1 text-[12px] font-medium text-gray-500">API keys for this copilot</p>
            <Link href="/api-keys" className="text-[12px] font-medium text-gray-500 underline underline-offset-2 hover:text-gray-900">
              Manage all keys
            </Link>
          </div>

          {error && <p className="mb-2 text-[12.5px] text-red-600">{error}</p>}
          {!keys && !error && <p className="text-[12.5px] text-gray-400">Loading keys…</p>}

          {keys && keys.length > 0 && (
            <ul className="mb-2 flex flex-col divide-y divide-gray-100 rounded-xl border border-gray-200">
              {keys.map((k) => (
                <li key={k.id} className="flex items-center gap-3 px-4 py-2.5">
                  <KeyRound className="h-4 w-4 shrink-0 text-gray-400" />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-gray-900">{k.name}</span>
                  <span className="font-mono text-[12px] text-gray-500">{k.key_prefix}</span>
                  <span className="hidden text-[12px] text-gray-400 sm:inline">{ago(k.last_used_at)}</span>
                </li>
              ))}
            </ul>
          )}
          {keys && keys.length === 0 && (
            <p className="mb-2 text-[12.5px] text-gray-500">No keys for this copilot yet.</p>
          )}

          <GhostButton onClick={() => setCreating(true)} className="px-3 py-2.5">
            <Plus className="h-4 w-4" />
            Create key
          </GhostButton>
        </div>

        {/* ── Base URL ─────────────────────────────────────── */}
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-gray-500">Base URL</p>
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 font-mono text-[12.5px] text-gray-700">
              {EXTERNAL_API_BASE}
            </p>
            <GhostButton onClick={() => copy(EXTERNAL_API_BASE, "Base URL")} className="px-3 py-2.5">
              <Copy className="h-4 w-4" />
              Copy
            </GhostButton>
          </div>
        </div>

        {/* ── Example ──────────────────────────────────────── */}
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-gray-500">Quick example</p>
          {/* Scrolls in both directions rather than wrapping: a wrapped curl
              line pasted into a terminal is a broken curl line. */}
          <div className="relative rounded-xl border border-gray-200 bg-gray-50">
            <pre className="max-h-32 overflow-auto overscroll-contain p-4 pr-12 font-mono text-[12px] leading-relaxed text-gray-700">
              {example}
            </pre>
            <button
              type="button"
              onClick={() => copy(example, "Example")}
              aria-label="Copy example"
              className="absolute top-2 right-2 rounded-lg border border-gray-200 bg-surface p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <a
          href={API_DOCS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 self-start text-[13px] font-medium text-gray-900 underline underline-offset-2 transition-colors hover:text-gray-500 cursor-pointer"
        >
          View full API documentation
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </Section>

      <CreateKeyModal
        open={creating}
        brandId={activeBrandId}
        copilots={[]}
        fixedCopilot={String(copilot.id)}
        onCreated={(key) => key && setKeys((list) => [key, ...(list ?? [])])}
        onClose={() => setCreating(false)}
      />
    </div>
  );
}
