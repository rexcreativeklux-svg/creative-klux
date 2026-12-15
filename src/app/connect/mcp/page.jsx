"use client";

/**
 * /connect/mcp?mcp_request=<id> — an AI app (Claude, ChatGPT, Cursor) asking to
 * work for one of the user's brands over MCP.
 *
 * The server sends users here once CREATIVEKLUX_CONNECT_URL points at this page
 * (server setting). Until then the AI app uses the server's own sign-in page.
 *
 *   GET  /oauth/requests/{id}           {data: {client_name, redirect_host,
 *                                        active_brand_id, brands[{id,name}], can[]}}
 *                                        · 410 expired (15 minutes)
 *   POST /oauth/requests/{id}/approve   {brand_id} → {redirect, key}
 *   POST /oauth/requests/{id}/deny      → {redirect}
 *
 * Both answers carry `redirect`, back to the AI app — the page goes there.
 *
 * Top level (outside (dashboard)), so there is no app chrome around a consent
 * screen. Signed out → /login?returnTo=<this page>, then back here.
 */

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { approveMcpRequest, denyMcpRequest, fetchMcpRequest } from "@/(lib)/developerApi";

export default function ConnectMcpPage() {
  return (
    <Suspense fallback={<Shell><Loading /></Shell>}>
      <ConnectMcp />
    </Suspense>
  );
}

function ConnectMcp() {
  const params = useSearchParams();
  const router = useRouter();
  const requestId = params.get("mcp_request") || "";
  const { token, loading } = useAuth();

  const [request, setRequest] = useState(null);
  const [error, setError] = useState(null); // {message, expired} — 410 says so in its own words
  const [brandId, setBrandId] = useState(null); // null = the server's default
  const [busy, setBusy] = useState(null); // "allow" | "deny"
  const [actionError, setActionError] = useState(null);

  // Signed out: log in, then come back to this exact request.
  useEffect(() => {
    if (loading || token) return;
    const here = `/connect/mcp${requestId ? `?mcp_request=${encodeURIComponent(requestId)}` : ""}`;
    router.replace(`/login?returnTo=${encodeURIComponent(here)}`);
  }, [loading, token, requestId, router]);

  useEffect(() => {
    if (!token || !requestId) return;
    fetchMcpRequest(requestId)
      .then((r) => {
        setError(null);
        setRequest(r?.data ?? null);
      })
      .catch((err) => setError({ message: err.message, expired: err.status === 410 }));
  }, [token, requestId]);

  const go = (redirect) => {
    if (redirect) window.location.href = redirect;
  };

  const chosenBrand = brandId ?? (request?.active_brand_id != null ? String(request.active_brand_id) : "");

  const allow = async () => {
    setBusy("allow");
    setActionError(null);
    try {
      const r = await approveMcpRequest(requestId, chosenBrand);
      go(r?.redirect);
    } catch (err) {
      setActionError(err.message);
      setBusy(null);
    }
  };

  const deny = async () => {
    setBusy("deny");
    setActionError(null);
    try {
      const r = await denyMcpRequest(requestId);
      go(r?.redirect);
    } catch (err) {
      setActionError(err.message);
      setBusy(null);
    }
  };

  if (!requestId) {
    return (
      <Shell>
        <Problem message="This link is missing its connection request. Start the connection again from your AI app." />
      </Shell>
    );
  }
  if (loading || !token) return <Shell><Loading /></Shell>;
  if (error) {
    return (
      <Shell>
        <Problem message={error.message} />
      </Shell>
    );
  }
  if (!request) return <Shell><Loading /></Shell>;

  const brands = Array.isArray(request.brands) ? request.brands : [];
  const can = Array.isArray(request.can) ? request.can : [];

  return (
    <Shell>
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="text-[20px] font-extrabold leading-snug tracking-tight text-gray-900">
            <span className="text-[#1447e6]">{request.client_name}</span> wants to work for your brand
          </h1>
          {request.redirect_host && (
            <p className="mt-1 text-[13px] text-gray-500">
              You&apos;ll be sent back to <b className="font-semibold text-gray-700">{request.redirect_host}</b>.
            </p>
          )}
        </div>

        {can.length > 0 && (
          <div>
            <p className="mb-2 text-[13px] font-semibold text-gray-700">It will be able to</p>
            <ul className="flex flex-col gap-1.5">
              {can.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-[13.5px] text-gray-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#16a34a]" />
                  {typeof item === "string" ? item : item?.label ?? JSON.stringify(item)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {brands.length > 0 && (
          <label className="block text-[13px] font-semibold text-gray-700">
            Brand
            <select
              value={chosenBrand}
              onChange={(e) => setBrandId(e.target.value)}
              className="mt-1.5 h-10.5 w-full cursor-pointer rounded-[11px] border border-gray-200 bg-surface px-3 text-[14px] font-normal text-gray-900 outline-none focus:border-[#1447e6] focus:ring-3 focus:ring-[#dbe5ff]"
            >
              {brands.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {actionError && <p className="text-[13px] text-[#dc2626]">{actionError}</p>}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={deny}
            disabled={!!busy}
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-gray-200 text-[14px] font-semibold text-gray-700 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy === "deny" && <Loader2 className="h-4 w-4 animate-spin" />}
            Cancel
          </button>
          <button
            type="button"
            onClick={allow}
            disabled={!!busy}
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1447e6] text-[14px] font-semibold text-white transition-colors hover:bg-[#0f3bbf] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy === "allow" && <Loader2 className="h-4 w-4 animate-spin" />}
            Allow
          </button>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div
      className="fixed inset-0 overflow-y-auto bg-page"
      style={{ fontFamily: "Inter, system-ui, sans-serif" }}
    >
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-6 px-4 py-10">
        <div className="flex items-center gap-2.5">
          <img src="/logoblue.svg" alt="" className="h-8 w-8" />
          <span className="text-[16px] font-semibold text-gray-900">Creative Klux</span>
        </div>
        <div className="w-full rounded-2xl border border-gray-200 bg-surface p-6 shadow-sm">{children}</div>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="flex justify-center py-10">
      <Loader2 className="h-6 w-6 animate-spin text-[#1447e6]" />
    </div>
  );
}

function Problem({ message, hint }) {
  return (
    <div className="flex items-start gap-2.5">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#dc2626]" />
      <div className="text-[14px] text-gray-700">
        {message}
        {hint && <p className="mt-1 text-[13px] text-gray-500">{hint}</p>}
      </div>
    </div>
  );
}
