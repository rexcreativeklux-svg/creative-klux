"use client";

/**
 * /webhooks — Settings › Webhooks.
 *
 *   GET  /webhooks/events   the picker's events, groups and labels
 *   GET  /webhooks          the brand's endpoints
 *   POST /webhooks          {url, events, description?} → the secret, ONCE
 *   POST /webhooks/{id}/test
 *
 * Each row opens the endpoint's own page (/webhooks/[id]) with its switch,
 * secret, test button and delivery log.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Plus, Webhook } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { createWebhook, fetchWebhooks } from "@/(lib)/developerApi";
import { describeEvents } from "../_developer/EventPicker";
import { SecretOnce, SendTest, useWebhookEvents, WebhookForm } from "../_developer/webhookParts";
import { ago, EmptyState, ErrorBanner, Modal, PageHeader, PrimaryButton, Spinner } from "../_developer/ui";

export default function WebhooksPage() {
  const { activeBrandId, activeBrand, token } = useAuth();
  const [hooks, setHooks] = useState(null);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);
  const { events, error: eventsError } = useWebhookEvents(activeBrandId, token);

  const load = useCallback(
    () =>
      fetchWebhooks({ brandId: activeBrandId })
        .then((r) => {
          setError(null);
          setHooks(Array.isArray(r?.webhooks) ? r.webhooks : []);
        })
        .catch((err) => setError(err.message)),
    [activeBrandId],
  );

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const addButton = (
    <PrimaryButton onClick={() => setAdding(true)}>
      <Plus className="h-4 w-4" />
      Add endpoint
    </PrimaryButton>
  );

  return (
    <div style={{ fontFamily: "Inter, system-ui, sans-serif" }} className="pb-16">
      <div className="mx-auto flex max-w-305 flex-col gap-5">
        <PageHeader
          Icon={Webhook}
          title="Webhooks"
          sub={`Get a signed request at your URL when something happens${activeBrand?.name ? ` for ${activeBrand.name}` : ""}.`}
          action={addButton}
        />

        <ErrorBanner message={error} onRetry={load} />

        {!hooks && !error && <Spinner />}

        {hooks && hooks.length === 0 && (
          <EmptyState
            Icon={Webhook}
            text="Get a signed request at your URL when designs are ready, posts go out or an ad changes."
            action={addButton}
          />
        )}

        {hooks && hooks.length > 0 && (
          <section className="overflow-hidden rounded-[18px] border border-gray-200 bg-surface">
            {hooks.map((h, i) => (
              <Link
                key={h.id}
                href={`/webhooks/${h.id}`}
                className={`flex items-center gap-4 px-5 py-4 transition-colors hover:bg-gray-50 ${
                  i ? "border-t border-gray-100" : ""
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${h.is_active ? "bg-[#16a34a]" : "bg-gray-300"}`}
                  title={h.is_active ? "Active" : "Off"}
                />
                <div className="min-w-0 flex-1">
                  <b className="block truncate font-mono text-[13px] font-semibold text-gray-900">{h.url}</b>
                  <span className="block truncate text-[12.5px] text-gray-500">
                    {[h.description, describeEvents(h.events, events)].filter(Boolean).join(" · ")}
                  </span>
                  {!h.is_active && h.disabled_reason && (
                    <span className="block truncate text-[12px] text-[#b91c1c]">{h.disabled_reason}</span>
                  )}
                </div>
                <div className="hidden shrink-0 text-right text-[12.5px] text-gray-500 sm:block">
                  <div>{h.is_active ? "Active" : "Off"}</div>
                  <div>
                    {h.last_delivery_at
                      ? `Last sent ${ago(h.last_delivery_at)}${h.last_status ? ` · ${h.last_status}` : ""}`
                      : "Nothing sent yet"}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
              </Link>
            ))}
          </section>
        )}
      </div>

      <AddEndpointModal
        open={adding}
        brandId={activeBrandId}
        events={events}
        eventsError={eventsError}
        onCreated={(hook) => hook && setHooks((list) => [hook, ...(list ?? []).filter((x) => x.id !== hook.id)])}
        onClose={() => setAdding(false)}
      />
    </div>
  );
}

function AddEndpointModal({ open, brandId, events, eventsError, onCreated, onClose }) {
  const [created, setCreated] = useState(null); // {webhook, secret, message}

  const close = () => {
    setCreated(null); // the secret is dropped here, never kept
    onClose();
  };

  const submit = async (input) => {
    const r = await createWebhook(
      { url: input.url, events: input.events, ...(input.description ? { description: input.description } : {}) },
      { brandId },
    );
    setCreated(r);
    onCreated(r?.webhook);
  };

  return (
    <Modal
      open={open}
      title={created ? "Endpoint added" : "Add endpoint"}
      onClose={close}
      locked={!!created}
      wide
    >
      {created ? (
        <div className="flex flex-col gap-4">
          <SecretOnce secret={created.secret} message={created.message} />
          <div className="border-t border-gray-100 pt-4">
            <p className="mb-2 text-[13px] font-semibold text-gray-700">Check it works</p>
            <SendTest webhookId={created.webhook?.id} brandId={brandId} />
          </div>
          <div className="flex justify-end">
            <PrimaryButton onClick={close}>Done</PrimaryButton>
          </div>
        </div>
      ) : (
        open && (
          <WebhookForm
            events={events}
            eventsError={eventsError}
            submitLabel="Add endpoint"
            onSubmit={submit}
            onCancel={close}
          />
        )
      )}
    </Modal>
  );
}
