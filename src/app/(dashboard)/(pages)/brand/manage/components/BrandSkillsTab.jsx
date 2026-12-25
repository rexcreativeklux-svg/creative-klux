"use client";

/**
 * Skills — brand-wide skill files every copilot on this brand follows.
 *
 * Same SKILL.md format as a single copilot's skills (Plugins › Skills): YAML
 * frontmatter (name, description) and the instructions in markdown, uploaded as
 * .zip / .skill / .md. Saved with PUT /brands/{id}/skills and read by every
 * copilot's system prompt, on top of its own skills. Owners and admins edit;
 * everyone on the brand can see them.
 */

import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, Trash2, Upload, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useManageApi } from "../lib/useManageApi";
import { readSkillFile, MAX_SKILLS } from "@/app/(dashboard)/(pages)/copilot/_data/skillFiles";

export default function BrandSkillsTab({ brandId }) {
  const api = useManageApi();
  const inputRef = useRef(null);
  const [skills, setSkills] = useState(null);
  const [canEdit, setCanEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api.getBrandSettings(brandId).then((res) => {
      if (!alive) return;
      if (res.ok) {
        setSkills(res.data?.data?.skills || []);
        setCanEdit(!!res.data?.data?.can_edit);
      } else {
        setError(res.message || "Couldn't load this brand's skills.");
      }
    });
    return () => {
      alive = false;
    };
  }, [api, brandId]);

  const save = async (next) => {
    const res = await api.updateBrandSkills(brandId, next);
    if (!res.ok) throw new Error(res.message || "Couldn't save the skills.");
    setSkills(res.data?.data?.skills || next);
  };

  const take = async (file) => {
    if (!file || saving) return;
    setSaving(true);
    try {
      const skill = await readSkillFile(file);
      const others = (skills || []).filter((s) => s.name.toLowerCase() !== skill.name.toLowerCase());
      if (others.length >= MAX_SKILLS) throw new Error(`A brand can hold ${MAX_SKILLS} skills. Remove one first.`);
      await save([{ ...skill, added_at: new Date().toISOString() }, ...others]);
      toast.success(`${skill.name} added — every copilot on this brand now follows it.`);
    } catch (err) {
      toast.error(err?.message || "Couldn't add that skill.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (name) => {
    setRemoving(name);
    try {
      await save((skills || []).filter((s) => s.name !== name));
      toast.success(`${name} removed`);
    } catch (err) {
      toast.error(err?.message || "Couldn't remove that skill.");
    } finally {
      setRemoving(null);
    }
  };

  if (error) {
    return (
      <div className="rounded-xl border border-gray-200 bg-surface px-5 py-10 text-center text-sm text-gray-600">
        {error}
      </div>
    );
  }

  if (!skills) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-surface px-5 py-6 text-sm text-gray-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading skills…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border border-gray-200 bg-surface p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#155dfc]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">Brand skills</p>
            <p className="mt-0.5 text-xs leading-relaxed text-gray-500">
              How your brand does specific jobs — your caption formula, how to answer a refund question, your ad rules.
              Every copilot on this brand follows them, on top of its own skills.
            </p>
          </div>
        </div>

        {canEdit && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              take(e.dataTransfer.files?.[0]);
            }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
            }}
            className={`mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors cursor-pointer ${
              dragging ? "border-[#155dfc] bg-blue-50" : "border-gray-300 bg-gray-50 hover:border-gray-400"
            }`}
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin text-[#155dfc]" /> : <Upload className="h-5 w-5 text-gray-400" />}
            <span className="text-sm text-gray-600">
              {saving ? "Adding skill…" : "Drop a SKILL.md, .zip or .skill here, or click to upload"}
            </span>
            <span className="text-xs text-gray-400">
              Starts with frontmatter (name, description), then the instructions · up to {MAX_SKILLS} skills
            </span>
            <input
              ref={inputRef}
              type="file"
              accept=".zip,.skill,.md"
              className="hidden"
              onChange={(e) => {
                take(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-surface">
        <div className="border-b border-gray-100 px-4 py-3 sm:px-5">
          <p className="text-sm font-semibold text-gray-900">
            Skills ({skills.length}/{MAX_SKILLS})
          </p>
        </div>
        {skills.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-gray-400">
            {canEdit ? "No brand skills yet — upload one above." : "No brand skills yet. Owners and admins can add them."}
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {skills.map((s) => (
              <li key={s.name} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <FileText className="h-4 w-4 shrink-0 text-gray-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900">{s.name}</p>
                  {s.description && <p className="truncate text-xs text-gray-500">{s.description}</p>}
                </div>
                {canEdit && (
                  <button
                    onClick={() => remove(s.name)}
                    disabled={removing === s.name}
                    aria-label={`Remove ${s.name}`}
                    className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50 cursor-pointer"
                  >
                    {removing === s.name ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
