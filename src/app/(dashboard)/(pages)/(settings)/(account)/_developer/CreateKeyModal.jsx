"use client";

/**
 * Create API key — name + optional copilot, then the copy-once step.
 * Used by Settings › API keys and by a copilot's Developer settings.
 * The full key lives only in this modal's state and is dropped on close.
 */

import { useState } from "react";
import { createApiKey } from "@/(lib)/developerApi";
import { CopyField, FieldError, GhostButton, inputCls, Modal, PrimaryButton } from "./ui";

/** The first copilot that isn't switched off — the doc's default pick. */
const defaultCopilotId = (copilots) => {
  const active = copilots.find((c) => c.is_active !== false && c.active !== false) ?? copilots[0];
  return active ? String(active.id) : "";
};

/**
 * @param {Object[]} props.copilots  The brand's copilots, for the dropdown.
 * @param {string}   [props.fixedCopilot]  A copilot's own page: the key is for
 *   this copilot and the dropdown is hidden.
 */
export default function CreateKeyModal({ open, brandId, copilots, fixedCopilot, onCreated, onClose }) {
  const [name, setName] = useState("");
  const [copilotId, setCopilotId] = useState(null); // null = not touched → default
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState(null);
  const [created, setCreated] = useState(null); // {key, api_key, message}

  const chosenCopilot = fixedCopilot ?? copilotId ?? defaultCopilotId(copilots);

  const reset = () => {
    setName("");
    setCopilotId(null);
    setFieldError(null);
    setCreated(null); // the full key is dropped here, never kept
  };

  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFieldError(null);
    try {
      const r = await createApiKey({ name: name.trim(), copilotId: chosenCopilot || null }, { brandId });
      setCreated(r);
    } catch (err) {
      setFieldError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const done = () => {
    onCreated(created?.key);
    reset();
    onClose();
  };

  return (
    <Modal open={open} title={created ? "Copy your key" : "Create API key"} onClose={close} locked={!!created || busy}>
      {created ? (
        <div className="flex flex-col gap-3.5">
          <CopyField value={created.api_key ?? ""} what="Key copied" />
          {/* The server's own words; the guide's line only if it sent none. */}
          <p className="rounded-xl bg-[#fff7e6] px-3.5 py-2.5 text-[13px] font-medium text-[#b45309]">
            {created.message || "You won't see this key again."}
          </p>
          <div className="flex justify-end">
            <PrimaryButton onClick={done}>Done</PrimaryButton>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <label className="block text-[13px] font-semibold text-gray-700">
            What will use this key?
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Orders site"
              maxLength={120}
              className={`${inputCls} mt-1.5 font-normal`}
            />
          </label>

          {!fixedCopilot && copilots.length > 0 && (
            <label className="block text-[13px] font-semibold text-gray-700">
              Which copilot&apos;s tools may it use?
              <select
                value={chosenCopilot}
                onChange={(e) => setCopilotId(e.target.value)}
                className={`${inputCls} mt-1.5 cursor-pointer font-normal`}
              >
                {copilots.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <FieldError message={fieldError} />

          <div className="flex justify-end gap-2">
            <GhostButton onClick={close} disabled={busy}>
              Cancel
            </GhostButton>
            <PrimaryButton type="submit" busy={busy}>
              Create key
            </PrimaryButton>
          </div>
        </form>
      )}
    </Modal>
  );
}
