"use client";

/**
 * /webhooks/[id] — one endpoint.
 *
 * There is no GET /webhooks/{id}; the delivery log answers with the endpoint
 * too, so one call fills the whole page:
 *   GET    /webhooks/{id}/deliveries?status=&limit=50   {webhook, deliveries}
 *   PATCH  /webhooks/{id}                               switch / edit
 *   POST   /webhooks/{id}/test · /rotate-secret
 *   DELETE /webhooks/{id}
 *   GET    /webhooks/{id}/deliveries/{did}               payload + response_body
 *   POST   /webhooks/{id}/deliveries/{did}/resend
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, Pencil, RefreshCw, RotateCw, Trash2, Webhook } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import ConfirmDialog from "@/app/(components)/ConfirmDialog";
import {
  deleteWebhook,
  fetchWebhookDeliveries,
  fetchWebhookDelivery,
  resendWebhookDelivery,
  rotateWebhookSecret,
  updateWebhook,
} from "@/(lib)/developerApi";
import { describeEvents } from "../../_developer/EventPicker";
import {
  DeliveryResult,
  DeliveryStatus,
  SecretOnce,
  SendTest,
  useWebhookEvents,
  WebhookForm,
} from "../../_developer/webhookParts";
import {
  ago,
  DocsLink,
  EmptyState,
  ErrorBanner,
  GhostButton,
  Modal,
  moment,
  PrimaryButton,
  Spinner,
  Switch,
} from "../../_developer/ui";

const FILTERS = [
  { id: "", label: "All" },
  { id: "delivered", label: "Delivered" },
  { id: "failed", label: "Failed" },
  { id: "pending", label: "Pending" },
];

export default function WebhookPage() {
  const { id } = useParams();
  const router = useRouter();
  const { activeBrandId, token } = useAuth();
  const brand = { brandId: activeBrandId };
  const { events, error: eventsError } = useWebhookEvents(activeBrandId, token);

  const [hook, setHook] = useState(null);
  const [deliveries, setDeliveries] = useState(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState(null);

  const [toggling, setToggling] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(null); // "rotate" | "delete"
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [newSecret, setNewSecret] = useState(null); // {secret, message}
  const [open, setOpen] = useState(null); // delivery row being viewed
  const [resending, setResending] = useState(null);

  const load = useCallback(
    () =>
      fetchWebhookDeliveries(id, { status: filter, limit: 50 }, { brandId: activeBrandId })
        .then((r) => {
          setError(null);
          if (r?.webhook) setHook(r.webhook);
          setDeliveries(Array.isArray(r?.deliveries) ? r.deliveries : []);
        })
        .catch((err) => setError(err.message)),
    [id, filter, activeBrandId],
  );

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const toggle = async (on) => {
    setToggling(true);
    try {
      const r = await updateWebhook(id, { is_active: on }, brand);
      if (r?.webhook) setHook(r.webhook);
      toast.success(on ? "Turned on" : "Turned off");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setToggling(false);
    }
  };

  const saveEdit = async (input) => {
    const r = await updateWebhook(
      id,
      { url: input.url, events: input.events, description: input.description || null },
      brand,
    );
    if (r?.webhook) setHook(r.webhook);
    setEditing(false);
    toast.success("Saved");
  };

  const runConfirm = async () => {
    setConfirmBusy(true);
    try {
      if (confirm === "rotate") {
        const r = await rotateWebhookSecret(id, brand);
        if (r?.webhook) setHook(r.webhook);
        setNewSecret({ secret: r?.secret, message: r?.message });
      } else {
        await deleteWebhook(id, brand);
        toast.success("Endpoint deleted");
        router.push("/webhooks");
      }
      setConfirm(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setConfirmBusy(false);
    }
  };

  const resend = async (d) => {
    setResending(d.id);
    try {
      const r = await resendWebhookDelivery(id, d.id, brand);
      if (r?.ok) toast.success("Delivered");
      else toast.error(r?.delivery?.error || "The endpoint did not accept it");
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResending(null);
    }
  };

  if (!hook && error) {
    return (
      <div className="mx-auto flex max-w-305 flex-col gap-4">
        <BackLink />
        <ErrorBanner message={error} onRetry={load} />
      </div>
    );
  }
  if (!hook) return <Spinner />;

  const off = !hook.is_active;

  return (
    <div style={{ fontFamily: "Inter, system-ui, sans-serif" }} className="pb-16">
      <div className="mx-auto flex max-w-305 flex-col gap-5">
        <BackLink />

        {/* ── Header ── */}
        <section className="flex flex-col gap-4 rounded-[18px] border border-gray-200 bg-surface p-5.5">
          <div className="flex flex-wrap items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#1447e6] text-white">
              <Webhook className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="m-0 font-mono text-[16px] font-bold break-all text-gray-900">{hook.url}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-gray-500">
                <span
                  className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${
                    off ? "bg-gray-100 text-gray-600" : "bg-[#e9f8ef] text-[#15803d]"
                  }`}
                >
                  {off ? (hook.disabled_reason ? `Off: ${hook.disabled_reason}` : "Off") : "Active"}
                </span>
                {hook.description && <span>{hook.description}</span>}
                <span>· {describeEvents(hook.events, events)}</span>
                {hook.secret_hint && <span className="font-mono">· {hook.secret_hint}</span>}
              </div>
            </div>
            <Switch checked={hook.is_active} busy={toggling} onChange={toggle} label="Endpoint on or off" />
          </div>

          {off && hook.disabled_reason && (
            <p className="rounded-xl bg-[#fff5f5] px-3.5 py-2.5 text-[13px] text-[#b91c1c]">
              Switched off after 30 failed deliveries in a row. Fix your endpoint, then turn it back on.
            </p>
          )}

          <div className="flex flex-wrap items-start gap-2 border-t border-gray-100 pt-4">
            <SendTest webhookId={id} brandId={activeBrandId} label="Send test" onSent={() => load()} />
            <GhostButton onClick={() => setEditing(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </GhostButton>
            <GhostButton onClick={() => setConfirm("rotate")}>
              <KeyRound className="h-3.5 w-3.5" />
              New secret
            </GhostButton>
            <GhostButton danger onClick={() => setConfirm("delete")}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </GhostButton>
            <div className="ml-auto">
              <DocsLink />
            </div>
          </div>
        </section>

        {/* ── Delivery log ── */}
        <section className="rounded-[18px] border border-gray-200 bg-surface">
          <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 px-5 py-3.5">
            <b className="text-[14.5px] text-gray-900">Deliveries</b>
            <span className="text-[12.5px] text-gray-500">Last 30 days</span>
            <div className="ml-auto flex items-center gap-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`cursor-pointer rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                    filter === f.id ? "bg-[#1447e6] text-white" : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <button
                type="button"
                onClick={load}
                aria-label="Refresh"
                className="ml-1 cursor-pointer rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3">
              <ErrorBanner message={error} onRetry={load} />
            </div>
          )}

          {deliveries && deliveries.length === 0 && (
            <div className="px-5 pb-5">
              {filter ? (
                <p className="py-8 text-center text-[13.5px] text-gray-500">No {filter} deliveries.</p>
              ) : (
                <EmptyState
                  Icon={Webhook}
                  text="Nothing sent yet. Send a test event to check your endpoint."
                  action={<SendTest webhookId={id} brandId={activeBrandId} label="Send test" primary onSent={() => load()} />}
                />
              )}
            </div>
          )}

          {deliveries && deliveries.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-170 border-collapse text-left">
                <thead>
                  <tr className="text-[12px] font-semibold text-gray-500">
                    <th className="px-5 py-2.5">Event</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Code</th>
                    <th className="px-3 py-2.5 text-right">Attempts</th>
                    <th className="px-3 py-2.5">Time</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {deliveries.map((d) => (
                    <tr
                      key={d.id}
                      onClick={() => setOpen(d)}
                      className="cursor-pointer border-t border-gray-100 align-middle transition-colors hover:bg-gray-50"
                    >
                      <td className="px-5 py-3 font-mono text-[12.5px] text-gray-800">{d.event}</td>
                      <td className="px-3 py-3">
                        <DeliveryStatus delivery={d} />
                      </td>
                      <td className="px-3 py-3 text-[13px] text-gray-600">{d.response_code ?? "—"}</td>
                      <td className="px-3 py-3 text-right text-[13px] text-gray-600">{d.attempts ?? 0}</td>
                      <td className="px-3 py-3 text-[13px] text-gray-600" title={moment(d.created_at)}>
                        {ago(d.created_at, "—")}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {d.status === "failed" && (
                          <GhostButton
                            busy={resending === d.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              resend(d);
                            }}
                          >
                            {resending !== d.id && <RotateCw className="h-3.5 w-3.5" />}
                            Resend
                          </GhostButton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!deliveries && !error && <Spinner />}
        </section>
      </div>

      <Modal open={editing} title="Edit endpoint" onClose={() => setEditing(false)} wide>
        {editing && (
          <WebhookForm
            events={events}
            eventsError={eventsError}
            initial={hook}
            submitLabel="Save"
            onSubmit={saveEdit}
            onCancel={() => setEditing(false)}
          />
        )}
      </Modal>

      <Modal open={!!newSecret} title="Your new secret" locked>
        {newSecret && (
          <div className="flex flex-col gap-4">
            <SecretOnce secret={newSecret.secret} message={newSecret.message} />
            <div className="flex justify-end">
              <PrimaryButton onClick={() => setNewSecret(null)}>Done</PrimaryButton>
            </div>
          </div>
        )}
      </Modal>

      <DeliveryModal
        webhookId={id}
        brandId={activeBrandId}
        row={open}
        onClose={() => setOpen(null)}
        onResend={(d) => {
          setOpen(null);
          resend(d);
        }}
      />

      <ConfirmDialog
        open={confirm === "rotate"}
        title="Make a new secret?"
        message="The old secret stops working straight away."
        confirmLabel="New secret"
        busy={confirmBusy}
        onConfirm={runConfirm}
        onCancel={() => !confirmBusy && setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        title="Delete this endpoint?"
        message="It stops getting events, and its delivery log is deleted too."
        confirmLabel="Delete"
        variant="danger"
        busy={confirmBusy}
        onConfirm={runConfirm}
        onCancel={() => !confirmBusy && setConfirm(null)}
      />
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/webhooks"
      className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-gray-500 transition-colors hover:text-gray-900"
    >
      <ArrowLeft className="h-4 w-4" />
      Webhooks
    </Link>
  );
}

const pretty = (value) => {
  if (value == null || value === "") return "";
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  return JSON.stringify(value, null, 2);
};

/** One delivery: what was sent and what the endpoint answered. */
function DeliveryModal({ webhookId, brandId, row, onClose, onResend }) {
  return (
    <Modal open={!!row} title={row?.event ?? "Delivery"} onClose={onClose} wide>
      {row && <DeliveryBody key={row.id} webhookId={webhookId} brandId={brandId} row={row} onResend={onResend} />}
    </Modal>
  );
}

/** Mounted fresh per delivery (keyed), so its state never shows the last one. */
function DeliveryBody({ webhookId, brandId, row, onResend }) {
  const [full, setFull] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let live = true;
    fetchWebhookDelivery(webhookId, row.id, { brandId })
      .then((r) => {
        if (live) setFull(r?.delivery ?? null);
      })
      .catch((err) => {
        if (live) setError(err.message);
      });
    return () => {
      live = false;
    };
  }, [row.id, webhookId, brandId]);

  const d = full ?? row;
  return (
    <>
      {d && (
        <div className="flex flex-col gap-4">
          <DeliveryResult delivery={d} />
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12.5px] text-gray-600 sm:grid-cols-3">
            <span>Attempts: {d.attempts ?? 0}</span>
            <span>Sent: {moment(d.created_at)}</span>
            {d.delivered_at && <span>Delivered: {moment(d.delivered_at)}</span>}
            {d.event_id && <span className="col-span-full font-mono">{d.event_id}</span>}
          </div>
          <ErrorBanner message={error} />
          {!full && !error && <p className="text-[13px] text-gray-400">Loading the payload…</p>}
          {full && (
            <>
              <Block title="Payload" text={pretty(full.payload)} />
              <Block title="Endpoint's answer" text={pretty(full.response_body) || "No body"} />
            </>
          )}
          {d.status === "failed" && (
            <div className="flex justify-end">
              <PrimaryButton onClick={() => onResend(d)}>
                <RotateCw className="h-4 w-4" />
                Resend
              </PrimaryButton>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Block({ title, text }) {
  return (
    <div>
      <p className="mb-1.5 text-[12.5px] font-semibold text-gray-700">{title}</p>
      <pre className="max-h-64 overflow-auto rounded-xl border border-gray-200 bg-gray-50 p-3.5 font-mono text-[12px] leading-relaxed text-gray-800">
        {text}
      </pre>
    </div>
  );
}
