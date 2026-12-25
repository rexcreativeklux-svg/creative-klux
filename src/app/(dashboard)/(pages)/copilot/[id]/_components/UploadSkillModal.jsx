"use client";

/**
 * UploadSkillModal — "Upload skill file" from the Add Skill menu.
 *
 * A drop zone, the file requirements, and a line pointing at how to write one.
 *
 * The SKILL.md is read in the browser (see _data/skillFiles) and saved on the
 * copilot as settings.skills, which the copilot reads in its system prompt.
 * The skills it already has are listed under the drop zone, each removable.
 *
 * @param {Object} props
 * @param {boolean} props.isOpen
 * @param {() => void} props.onClose
 * @param {() => void} props.onAskChat  "ask the chat" — opens the conversation.
 * @param {Object} props.copilot  The copilot the skill is added to.
 */

import { useRef, useState } from "react";
import { FileText, X, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ResponsiveModal from "@/app/(components)/ui/ResponsiveModal";
import { readSkillFile, addSkill, removeSkill, skillsOf, MAX_SKILLS } from "../../_data/skillFiles";

/** What the zone accepts, matching the requirements listed beneath it. */
const ACCEPT = ".zip,.skill,.md";

export default function UploadSkillModal({ isOpen, onClose, onAskChat, copilot }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(null);
  const skills = skillsOf(copilot);

  const take = async (chosen) => {
    if (!chosen || saving || !copilot) return;
    setFile(chosen);
    setSaving(true);
    try {
      const skill = await readSkillFile(chosen);
      await addSkill(copilot, skill);
      toast.success(`${skill.name} added to ${copilot.name}`);
      setFile(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Couldn't add that skill.");
      setFile(null);
    } finally {
      setSaving(false);
    }
  };

  const drop = async (name) => {
    setRemoving(name);
    try {
      await removeSkill(copilot, name);
      toast.success(`${name} removed`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Couldn't remove that skill.");
    } finally {
      setRemoving(null);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload skill"
      size="xl"
    >
      {/* ⚠️ preventDefault on dragOver as well as drop — without it the browser
          navigates to the dropped file and the page is simply gone. */}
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
        className={`flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors cursor-pointer ${
          dragging
            ? "border-blue-600 bg-blue-50"
            : "border-gray-300 bg-gray-100 hover:border-gray-400"
        }`}
      >
        {saving ? (
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        ) : (
          <FileText className="h-6 w-6 text-gray-400" />
        )}
        {file ? (
          <span className="flex items-center gap-2 text-sm text-gray-900">
            {file.name}
            <button
              onClick={(e) => {
                e.stopPropagation(); // or the zone reopens the picker behind us
                setFile(null);
              }}
              aria-label="Remove file"
              className="rounded-full p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-900 transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ) : (
          <span className="text-sm text-gray-500">
            Drag and drop or click to upload
          </span>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => take(e.target.files?.[0])}
        />
      </div>

      {skills.length > 0 && (
        <div className="mt-6">
          <p className="text-sm font-semibold text-gray-900">
            {copilot?.name}&apos;s skills ({skills.length}/{MAX_SKILLS})
          </p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {skills.map((s) => (
              <li
                key={s.name}
                className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2"
              >
                <FileText className="h-4 w-4 shrink-0 text-gray-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-gray-900">{s.name}</p>
                  {s.description && (
                    <p className="truncate text-[12px] text-gray-500">{s.description}</p>
                  )}
                </div>
                <button
                  onClick={() => drop(s.name)}
                  disabled={removing === s.name}
                  aria-label={`Remove ${s.name}`}
                  className="rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {removing === s.name ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-6 text-sm font-semibold text-gray-900">
        File requirements
      </p>
      <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[13px] leading-relaxed text-gray-500">
        <li>
          A <code className="font-mono text-gray-900">.zip</code> or{" "}
          <code className="font-mono text-gray-900">.skill</code> file with a{" "}
          <code className="font-mono text-gray-900">SKILL.md</code> at the root
          level, or the <code className="font-mono text-gray-900">SKILL.md</code>{" "}
          itself (up to {MAX_SKILLS} skills per copilot)
        </li>
        <li>
          <code className="font-mono text-gray-900">SKILL.md</code> starts with
          YAML frontmatter declaring the name and description, followed by the
          skill instructions in markdown
        </li>
      </ul>

      <p className="mt-5 text-[13px] text-gray-500">
        Read more about{" "}
        <a
          href="/documentation/publish/copilot"
          target="_blank"
          rel="noopener"
          className="font-medium text-gray-900 underline underline-offset-2 hover:text-blue-600 transition-colors cursor-pointer"
        >
          creating skills
        </a>{" "}
        or{" "}
        <button
          onClick={onAskChat}
          className="font-medium text-gray-900 underline underline-offset-2 hover:text-blue-600 transition-colors cursor-pointer"
        >
          ask the chat
        </button>
        .
      </p>
    </ResponsiveModal>
  );
}
