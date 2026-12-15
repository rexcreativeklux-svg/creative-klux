"use client";

/**
 * Webhook pieces shared by the list (/webhooks) and an endpoint's page
 * (/webhooks/[id]): the endpoint form, the copy-once secret, a delivery's
 * result line and its status pill.
 */

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Send, XCircle } from "lucide-react";
import { API_DOCS_WEBHOOKS_URL, fetchWebhookEvents, sendWebhookTest } from "@/(lib)/developerApi";
import EventPicker from "./EventPicker";
import { clock, CopyField, DocsLink, FieldError, GhostButton, inputCls, PrimaryButton } from "./ui";

/** `GET /webhooks/events` — the picker's source, loaded once per page. */
export function useWebhookEvents(brandId, token) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!token) return;
    fetchWebhookEvents({ brandId })
      .then((r) => {
        setError(null);
        setEvents(Array.isArray(r?.events) ? r.events : []);
      })
      .catch((err) => setError(err.message));
  }, [brandId, token]);
  return { events, error };
}

/** Delivered · 200 · 554 ms — or the server's error, as sent. */
export function DeliveryResult({ ok, delivery }) {
  if (!delivery) return null;
  const good = ok ?? delivery.status === "delivered";
  const parts = [
    good ? "Delivered" : delivery.status === "pending" ? "Pending" : "Failed",
    delivery.response_code,
    delivery.duration_ms != null ? `${delivery.duration_ms} ms` : null,
  ].filter((x) => x != null && x !== "");
  return (
    <div
      className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-[13px] ${
        good ? "bg-[#e9f8ef] text-[#15803d]" : "bg-[#fff5f5] text-[#b91c1c]"
      }`}
    >
      {good ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
      <div className="min-w-0">
        <b className="font-semibold">{parts.join(" · ")}</b>
        {!good && delivery.error && <div className="mt-0.5 wrap-break-word">{delivery.error}</div>}
      </div>
    </div>
  );
}

const STATUS = {
  delivered: "bg-[#e9f8ef] text-[#15803d]",
  failed: "bg-[#fff5f5] text-[#b91c1c]",
  pending: "bg-[#fff7e6] text-[#b45309]",
};

export function DeliveryStatus({ delivery }) {
  const retry = delivery.status === "pending" && delivery.next_retry_at ? clock(delivery.next_retry_at) : "";
  return (
    <span className="inline-flex flex-col">
      <span
        className={`inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold capitalize ${
          STATUS[delivery.status] ?? "bg-gray-100 text-gray-600"
        }`}
      >
        {delivery.status}
      </span>
      {retry && (
        <span className="mt-1 inline-flex items-center gap-1 text-[11.5px] text-gray-500">
          <Clock className="h-3 w-3" />
          Retrying at {retry}
        </span>
      )}
    </span>
  );
}

/** Send a test event and show how it went — used after create and on the endpoint page. */
export function SendTest({ webhookId, brandId, onSent, label = "Send test event", primary }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await sendWebhookTest(webhookId, { brandId });
      setResult(r);
      onSent?.(r);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const Btn = primary ? PrimaryButton : GhostButton;
  return (
    <div className="flex flex-col gap-2">
      <Btn onClick={send} busy={busy} className="w-fit">
        {!busy && <Send className="h-4 w-4" />}
        {label}
      </Btn>
      {result && <DeliveryResult ok={result.ok} delivery={result.delivery} />}
      <FieldError message={error} />
    </div>
  );
}

/** The signing secret, shown once after create or rotate. */
export function SecretOnce({ secret, message }) {
  return (
    <div className="flex flex-col gap-2.5">
      <CopyField value={secret ?? ""} what="Secret copied" />
      {/* The server's own words; the guide's line only if it sent none. */}
      <p className="rounded-xl bg-[#fff7e6] px-3.5 py-2.5 text-[13px] font-medium text-[#b45309]">
        {message || "Use this to check the Creativeklux-Signature header. You won't see it again."}
      </p>
      <DocsLink href={API_DOCS_WEBHOOKS_URL}>How to check the signature</DocsLink>
    </div>
  );
}

/**
 * URL, description and events. `initial` fills it for an edit. `onSubmit`
 * returns a promise; a rejection's message is shown under the form as sent.
 */
export function WebhookForm({ events, eventsError, initial, submitLabel, onSubmit, onCancel }) {
  const [url, setUrl] = useState(initial?.url ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [picked, setPicked] = useState(Array.isArray(initial?.events) ? initial.events : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ url: url.trim(), description: description.trim(), events: picked });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="block text-[13px] font-semibold text-gray-700">
        Endpoint URL
        <input
          autoFocus
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/creativeklux/webhook"
          className={`${inputCls} mt-1.5 font-normal`}
        />
      </label>

      <label className="block text-[13px] font-semibold text-gray-700">
        Description <span className="font-normal text-gray-400">(optional)</span>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Orders site"
          className={`${inputCls} mt-1.5 font-normal`}
        />
      </label>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-gray-700">Events to send</p>
        {eventsError ? (
          <FieldError message={eventsError} />
        ) : events ? (
          <EventPicker events={events} value={picked} onChange={setPicked} />
        ) : (
          <p className="text-[13px] text-gray-400">Loading events…</p>
        )}
      </div>

      <FieldError message={error} />

      <div className="flex justify-end gap-2">
        <GhostButton onClick={onCancel} disabled={busy}>
          Cancel
        </GhostButton>
        <PrimaryButton type="submit" busy={busy}>
          {submitLabel}
        </PrimaryButton>
      </div>
    </form>
  );
}
