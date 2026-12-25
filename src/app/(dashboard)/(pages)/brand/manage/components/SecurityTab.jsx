"use client";

/**
 * Auth and Security — who on this brand is signed in, and where.
 *
 * GET /brands/{id}/security: every member with their role, when they were last
 * active and how many devices they're signed in on. Owners and admins can sign
 * a member out of every device (POST …/members/{id}/sign-out) — what to do when
 * someone leaves or loses a laptop. Admins can sign out members; only the owner
 * can sign out an admin; the owner can't be signed out from here.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, LogOut, ShieldCheck, Monitor, Users } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import ConfirmDialog from "@/app/(components)/ConfirmDialog";
import { useManageApi } from "../lib/useManageApi";

const ROLE_LABEL = { owner: "Owner", admin: "Admin", member: "Member" };

const ago = (iso) => {
  if (!iso) return "Not signed in";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : `Active ${formatDistanceToNow(d, { addSuffix: true })}`;
};

export default function SecurityTab({ brandId }) {
  const api = useManageApi();
  const [data, setData] = useState(null); // { members, your_role }
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(null); // member to sign out
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    if (!brandId) return;
    const res = await api.getBrandSecurity(brandId);
    if (res.ok) {
      setData(res.data?.data || { members: [], your_role: null });
      setError("");
    } else {
      setError(res.message || "Couldn't load this brand's security.");
    }
  }, [api, brandId]);

  useEffect(() => {
    let alive = true;
    api.getBrandSecurity(brandId).then((res) => {
      if (!alive) return;
      if (res.ok) setData(res.data?.data || { members: [], your_role: null });
      else setError(res.message || "Couldn't load this brand's security.");
    });
    return () => {
      alive = false;
    };
  }, [api, brandId]);

  const canSignOut = (m) => {
    const me = data?.your_role;
    if (m.is_you || m.role === "owner") return false;
    if (m.role === "admin") return me === "owner";
    return me === "owner" || me === "admin";
  };

  const signOut = async () => {
    const m = confirm;
    if (!m || busyId != null) return;
    setBusyId(m.id);
    const res = await api.signOutMember(brandId, m.id);
    setBusyId(null);
    setConfirm(null);
    if (res.ok) {
      toast.success(`${m.name}: ${res.data?.message || "signed out of every device."}`);
      load();
    } else {
      toast.error(res.message || "Couldn't sign them out.");
    }
  };

  if (error) {
    return (
      <div className="rounded-xl border border-gray-200 bg-surface px-5 py-10 text-center">
        <ShieldCheck className="mx-auto h-6 w-6 text-gray-300" />
        <p className="mt-3 text-sm text-gray-600">{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-surface px-5 py-6 text-sm text-gray-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading members…
      </div>
    );
  }

  const signedIn = data.members.filter((m) => m.devices > 0).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat icon={Users} label="Members" value={data.members.length} />
        <Stat icon={Monitor} label="Signed in now" value={signedIn} />
        <Stat icon={ShieldCheck} label="Your role" value={ROLE_LABEL[data.your_role] || "—"} />
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-surface">
        <div className="border-b border-gray-100 px-4 py-3 sm:px-5">
          <p className="text-sm font-semibold text-gray-900">Sign-in activity</p>
          <p className="mt-0.5 text-xs text-gray-500">
            Signing someone out ends every session they have, on every device. They can sign back in unless you also remove them in{" "}
            <Link href="/brand/manage?tab=members" className="font-medium text-[#155dfc] hover:underline">
              Members
            </Link>
            .
          </p>
        </div>
        <ul className="divide-y divide-gray-100">
          {data.members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100 text-xs font-semibold text-gray-500">
                {m.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.avatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  (m.name || "?").slice(0, 1).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900">
                  {m.name}
                  {m.is_you && <span className="ml-1.5 text-xs font-normal text-gray-400">(you)</span>}
                </p>
                <p className="truncate text-xs text-gray-500">{m.email}</p>
              </div>
              <span className="rounded-full border border-gray-200 px-2 py-0.5 text-xs text-gray-600">
                {ROLE_LABEL[m.role] || m.role}
              </span>
              <div className="w-40 text-right text-xs text-gray-500">
                <p>{ago(m.last_active)}</p>
                <p className="text-gray-400">
                  {m.devices} {m.devices === 1 ? "device" : "devices"}
                </p>
              </div>
              {canSignOut(m) ? (
                <button
                  onClick={() => setConfirm(m)}
                  disabled={busyId === m.id || m.devices === 0}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                  title={m.devices === 0 ? "Not signed in anywhere" : "Sign out of every device"}
                >
                  {busyId === m.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
                  Sign out
                </button>
              ) : (
                <span className="w-[86px] shrink-0" />
              )}
            </li>
          ))}
        </ul>
      </div>

      <p className="text-xs text-gray-400">
        Your own sessions are in{" "}
        <Link href="/profile" className="font-medium text-gray-600 hover:underline">
          Profile › Active sessions
        </Link>
        .
      </p>

      <ConfirmDialog
        open={!!confirm}
        onCancel={() => setConfirm(null)}
        onConfirm={signOut}
        busy={busyId != null}
        title={`Sign ${confirm?.name || "this member"} out?`}
        message={`This ends every session ${confirm?.name || "they"} has on every device. They can sign back in.`}
        confirmLabel="Sign out everywhere"
        variant="danger"
      />
    </div>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-surface px-4 py-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#155dfc]">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-base font-semibold text-gray-900">{value}</p>
      </div>
    </div>
  );
}
