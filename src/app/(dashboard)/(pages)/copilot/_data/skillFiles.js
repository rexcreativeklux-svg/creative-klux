"use client";

/**
 * Skill files — read an uploaded skill and keep it on the copilot.
 *
 * A skill is a SKILL.md: YAML frontmatter (name, description) then the
 * instructions in markdown. It arrives as a .zip / .skill (with SKILL.md at
 * the root or one folder down) or as a bare .md. Saved on the copilot as
 * settings.skills[{ name, description, content, added_at }] (backend Dec 25
 * 2026), which the copilot reads in its system prompt.
 */

import JSZip from "jszip";
import { updateCopilot } from "./copilots";

export const MAX_SKILLS = 10;
const MAX_CONTENT = 20000;

/** Split "---\nkey: value\n---\nbody" into fields and body. */
function parseSkillMarkdown(text, fallbackName) {
  let name = "";
  let description = "";
  let body = text;
  const m = /^\uFEFF?---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n?([\s\S]*)$/.exec(text);
  if (m) {
    body = m[2];
    for (const line of m[1].split(/\r?\n/)) {
      const kv = /^\s*(name|description)\s*:\s*(.*)$/i.exec(line);
      if (!kv) continue;
      const value = kv[2].trim().replace(/^["']|["']$/g, "");
      if (kv[1].toLowerCase() === "name") name = value;
      else description = value;
    }
  }
  name = (name || fallbackName || "Untitled skill").slice(0, 100);
  return { name, description: description.slice(0, 500), content: body.trim() };
}

/**
 * Read a skill file the user picked.
 * @param {File} file
 * @returns {Promise<{name: string, description: string, content: string}>}
 */
export async function readSkillFile(file) {
  const base = file.name.replace(/\.[^.]+$/, "");
  let text;

  if (/\.md$/i.test(file.name)) {
    text = await file.text();
  } else {
    const zip = await JSZip.loadAsync(file);
    const entries = Object.values(zip.files).filter((f) => !f.dir);
    // SKILL.md at the root, else the shallowest one (a zipped folder).
    const skillMd = entries
      .filter((f) => /(^|\/)SKILL\.md$/i.test(f.name))
      .sort((a, b) => a.name.split("/").length - b.name.split("/").length)[0];
    if (!skillMd) throw new Error("No SKILL.md found in that file.");
    text = await skillMd.async("string");
  }

  const skill = parseSkillMarkdown(text, base);
  if (!skill.content) throw new Error("That SKILL.md has no instructions after the frontmatter.");
  if (skill.content.length > MAX_CONTENT) {
    throw new Error(`That skill is too long — keep the instructions under ${MAX_CONTENT.toLocaleString()} characters.`);
  }
  return skill;
}

/** The copilot's uploaded skills, newest first. */
export const skillsOf = (copilot) =>
  Array.isArray(copilot?.settings?.skills) ? copilot.settings.skills : [];

/**
 * Add a skill (replacing one with the same name) and save.
 * @returns {Promise<void>}
 */
export function addSkill(copilot, skill) {
  const others = skillsOf(copilot).filter(
    (s) => s.name.toLowerCase() !== skill.name.toLowerCase(),
  );
  if (others.length >= MAX_SKILLS) {
    return Promise.reject(new Error(`A copilot can hold ${MAX_SKILLS} skills. Remove one first.`));
  }
  const skills = [{ ...skill, added_at: new Date().toISOString() }, ...others];
  return updateCopilot(copilot.id, { settings: { ...(copilot.settings || {}), skills } });
}

/** Remove a skill by name and save. */
export function removeSkill(copilot, name) {
  const skills = skillsOf(copilot).filter((s) => s.name !== name);
  return updateCopilot(copilot.id, { settings: { ...(copilot.settings || {}), skills } });
}
