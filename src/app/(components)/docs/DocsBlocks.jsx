"use client";

/**
 * DocsBlocks
 * ──────────
 * Every shape a documentation article is allowed to take, and the one component
 * that draws them.
 *
 * An article is an array of blocks — `[{ type: "p", text: "…" }, …]` — rather
 * than JSX or Markdown: the copy stays in plain data files a non-developer can
 * edit, the "On this page" list is derived from it without parsing anything, and
 * every article looks identical because there is exactly one renderer.
 *
 * Supported blocks — all `text` fields accept the inline formatting in
 * docsInline.jsx (**bold**, `code`, [label](/route)):
 *
 *   { type: "h2" | "h3", text }                    section heading (feeds the TOC)
 *   { type: "p", text }                            paragraph
 *   { type: "list", items: [], ordered?: bool }    bullets
 *   { type: "steps", items: [{ title, text }] }    numbered walkthrough
 *   { type: "callout", tone, title?, text }        tip | note | warning
 *   { type: "table", head: [], rows: [[]] }        comparison grid
 *   { type: "cards", items: [{ title, text, href }] }  link-out grid
 *   { type: "divider" }
 *
 * Unknown block types render nothing rather than throwing — a typo in the copy
 * must never white-screen the docs.
 */

import Link from "next/link";
import { AlertTriangle, ArrowRight, Info, Lightbulb } from "lucide-react";
import { DocsText, toPlainText } from "./docsInline";

/** Heading text → a stable anchor id, so /documentation/x#publishing works. */
export const slugifyHeading = (text) =>
  toPlainText(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * The article's headings, in order — what DocsToc renders and what its
 * scroll-spy watches. Derived, never hand-maintained alongside the copy.
 */
export const collectHeadings = (blocks = []) =>
  blocks
    .filter((block) => block.type === "h2" || block.type === "h3")
    .map((block) => ({
      id: slugifyHeading(block.text),
      text: toPlainText(block.text),
      level: block.type === "h2" ? 2 : 3,
    }));

/** Callout appearance per tone. Keeps colour decisions in one table. */
const CALLOUT_TONES = {
  tip: {
    icon: Lightbulb,
    shell: "border-emerald-200 bg-emerald-50/70",
    iconClass: "text-emerald-600",
  },
  note: {
    icon: Info,
    shell: "border-blue-200 bg-blue-50/70",
    iconClass: "text-[#1447e6]",
  },
  warning: {
    icon: AlertTriangle,
    shell: "border-amber-200 bg-amber-50/70",
    iconClass: "text-amber-600",
  },
};

/** One block. Split out so the map below stays readable. */
function DocsBlock({ block }) {
  switch (block.type) {
    case "h2":
      return (
        <h2
          id={slugifyHeading(block.text)}
          className="mt-12 scroll-mt-36 text-2xl font-bold tracking-tight text-gray-900 first:mt-0"
        >
          <DocsText>{block.text}</DocsText>
        </h2>
      );

    case "h3":
      return (
        <h3
          id={slugifyHeading(block.text)}
          className="mt-8 scroll-mt-36 text-base font-bold tracking-tight text-gray-900"
        >
          <DocsText>{block.text}</DocsText>
        </h3>
      );

    case "p":
      return (
        <p className="mt-4 text-[15px] leading-7 text-gray-600">
          <DocsText>{block.text}</DocsText>
        </p>
      );

    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag
          className={`mt-4 space-y-2 pl-5 text-[15px] leading-7 text-gray-600 ${
            block.ordered ? "list-decimal" : "list-disc"
          } marker:text-gray-400`}
        >
          {block.items.map((item, index) => (
            <li key={index} className="pl-1">
              <DocsText>{item}</DocsText>
            </li>
          ))}
        </Tag>
      );
    }

    case "steps":
      return (
        <ol className="mt-6 space-y-5">
          {block.items.map((item, index) => (
            <li key={index} className="flex gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1447e6] text-xs font-bold text-white">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[15px] font-semibold text-gray-900">
                  <DocsText>{item.title}</DocsText>
                </p>
                {item.text && (
                  <p className="mt-1 text-sm leading-6 text-gray-600">
                    <DocsText>{item.text}</DocsText>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      );

    case "callout": {
      const tone = CALLOUT_TONES[block.tone] || CALLOUT_TONES.note;
      const Icon = tone.icon;
      return (
        <div className={`mt-6 flex gap-3 rounded-xl border p-4 ${tone.shell}`}>
          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone.iconClass}`} />
          <div className="min-w-0 flex-1">
            {block.title && (
              <p className="text-sm font-bold text-gray-900">{block.title}</p>
            )}
            <p
              className={`text-sm leading-6 text-gray-600 ${block.title ? "mt-1" : ""}`}
            >
              <DocsText>{block.text}</DocsText>
            </p>
          </div>
        </div>
      );
    }

    case "table":
      return (
        <div className="mt-6 overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full min-w-130 border-collapse text-left text-sm">
            <thead className="bg-gray-50">
              <tr>
                {block.head.map((cell, index) => (
                  <th
                    key={index}
                    className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500"
                  >
                    <DocsText>{cell}</DocsText>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-t border-gray-100">
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className="px-4 py-3 align-top leading-6 text-gray-600"
                    >
                      <DocsText>{cell}</DocsText>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "cards":
      return (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {block.items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-xl border border-gray-200 bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
            >
              <p className="flex items-center justify-between gap-2 text-sm font-bold text-gray-900 transition-colors group-hover:text-[#1447e6]">
                {item.title}
                <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
              </p>
              {item.text && (
                <p className="mt-1.5 text-xs leading-relaxed text-gray-500">
                  {item.text}
                </p>
              )}
            </Link>
          ))}
        </div>
      );

    case "divider":
      return <hr className="mt-10 border-gray-100" />;

    default:
      console.warn("📄 Unknown documentation block type:", block.type);
      return null;
  }
}

export default function DocsBlocks({ blocks = [] }) {
  return (
    <div>
      {blocks.map((block, index) => (
        <DocsBlock key={index} block={block} />
      ))}
    </div>
  );
}
