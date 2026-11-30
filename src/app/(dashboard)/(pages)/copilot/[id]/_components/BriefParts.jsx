"use client";

/**
 * The copilot's brief, drawn as UI instead of a wall of text:
 *
 *   KitCard      the brand details it will use — logo, swatches with hex codes,
 *                a font sample, what the brand does — and "Missing from your
 *                brand kit" as a yellow bar with "Add it".
 *   AnswerTiles  each numbered question as a row of tiles, the recommended one
 *                marked, plus "Something else…" for a typed answer; a progress
 *                bar; "Let Copilot decide" and "Send answers".
 *   MediaResults the creatives a reply links to, as previews, with quick replies.
 *
 * Everything shown comes out of the reply's own text (see briefParser.js). The
 * tiles send their answer back as an ordinary chat message.
 */

import { useState } from "react";
import { AlertCircle, Check, Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { answerText, kitMap, parseColors } from "./briefParser";

const KNOWN = new Set(["brand", "colors", "colours", "font", "fonts", "what you do", "website", "logo"]);

function initials(name = "") {
  return (
    name
      .split(/[\s&]+/)
      .filter(Boolean)
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

const logoSrc = (logo) =>
  typeof logo === "string" && logo.trim()
    ? logo.startsWith("http")
      ? logo
      : `${process.env.NEXT_PUBLIC_API_URL}${logo}`
    : null;

export function KitCard({ kit, missing, onSend, disabled }) {
  const { activeBrand } = useAuth();
  const k = kitMap(kit);
  const colors = parseColors(k.colors || k.colours || "");
  const font = (k.font || k.fonts || "").split(/[,(]/)[0].trim();
  const name = k.brand || activeBrand?.name || "";
  // The brand's own logo when the kit is the active brand's (it usually is).
  const sameBrand = activeBrand?.name && name && activeBrand.name.trim().toLowerCase() === name.trim().toLowerCase();
  const logo = sameBrand ? logoSrc(activeBrand.logo) : null;
  const [logoFailed, setLogoFailed] = useState(false);
  const [added, setAdded] = useState({});
  const others = kit.filter(({ label }) => !KNOWN.has(label.toLowerCase()));
  const main = colors[0]?.hex || "#1447e6";
  const accent = colors[1]?.hex || "#ffffff";

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-gray-200 bg-surface">
      <div className="flex items-center gap-3.5 border-b border-gray-100 px-4.5 py-4">
        {logo && !logoFailed ? (
          <img src={logo} alt={name} onError={() => setLogoFailed(true)} className="h-13 w-13 shrink-0 rounded-[14px] object-cover" />
        ) : (
          <div
            className="flex h-13 w-13 shrink-0 items-center justify-center rounded-[14px] text-[18px] font-extrabold"
            style={{ background: main, color: accent }}
          >
            {initials(name)}
          </div>
        )}
        <div className="min-w-0">
          <b className="block truncate text-[15px] text-gray-900">{name || "Your brand"}</b>
          <span className="block truncate text-[12.5px] text-gray-500">
            {[k.website, k.logo ? `logo ${k.logo}` : null].filter(Boolean).join(" · ")}
          </span>
        </div>
        <span className="ml-auto shrink-0 rounded-full bg-[#dcfce7] px-2.5 py-1 text-[11.5px] font-bold text-[#15803d]">From your brand kit</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3">
        <div className="border-gray-100 px-4.5 py-3.5 max-md:border-b md:border-r">
          <div className="mb-2 text-[12px] font-semibold text-gray-500">Colors</div>
          {colors.length ? (
            <div className="flex flex-wrap gap-2">
              {colors.map((c) => (
                <div key={c.hex} className="flex flex-col gap-1.25 text-[11.5px] tabular-nums text-gray-500" title={c.name || undefined}>
                  <i className="block h-7.5 w-11 rounded-lg border border-black/6" style={{ background: c.hex }} />
                  {c.hex.toUpperCase()}
                </div>
              ))}
            </div>
          ) : (
            <span className="text-[13px] text-gray-500">{k.colors || "—"}</span>
          )}
        </div>
        <div className="border-gray-100 px-4.5 py-3.5 max-md:border-b md:border-r">
          <div className="mb-2 text-[12px] font-semibold text-gray-500">Font</div>
          {font ? (
            <>
              <div className="text-[26px] leading-none font-bold tracking-tight text-gray-900" style={{ fontFamily: `'${font}', Inter, sans-serif` }}>
                Aa
              </div>
              <span className="text-[12px] text-gray-500">{k.font || k.fonts}</span>
            </>
          ) : (
            <span className="text-[13px] text-gray-500">—</span>
          )}
        </div>
        <div className="px-4.5 py-3.5">
          <div className="mb-2 text-[12px] font-semibold text-gray-500">What you do</div>
          <div className="text-[13px] leading-normal text-gray-700">{k["what you do"] || "—"}</div>
        </div>
      </div>

      {others.length > 0 && (
        <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-2 border-t border-gray-100 px-4.5 py-3.5 text-[13px] sm:grid-cols-2">
          {others.map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-[12px] font-semibold text-gray-500">{label}</dt>
              <dd className="m-0 text-gray-800">{value.replace(/\*\*/g, "")}</dd>
            </div>
          ))}
        </dl>
      )}

      {missing.map((m) => (
        <div key={m.raw} className="flex items-center gap-3 border-t border-[#fde68a] bg-[#fffbeb] px-4.5 py-3 text-[13px] text-[#78350f]">
          <AlertCircle className="h-4.5 w-4.5 shrink-0" />
          <div className="min-w-0 flex-1 leading-[1.45]">
            No {m.what} in your brand kit yet.
            {m.suggest && (
              <>
                {" "}
                Suggested: <b>“{m.suggest}”</b>
              </>
            )}
          </div>
          {m.suggest && onSend && (
            <button
              type="button"
              disabled={disabled || added[m.raw]}
              onClick={() => {
                setAdded((a) => ({ ...a, [m.raw]: true }));
                onSend(`Add the ${m.what} "${m.suggest}" to my brand kit.`);
              }}
              className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#1447e6] px-2.5 text-[12px] font-semibold text-white hover:bg-[#0f36b3] disabled:cursor-default disabled:opacity-60"
            >
              {added[m.raw] ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Added
                </>
              ) : (
                "Add it"
              )}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * @param {{questions, onSend, locked}} props  `locked` — the brief was already
 *   answered (a later message exists) or a reply is on its way.
 */
export function AnswerTiles({ questions, onSend, locked }) {
  const [picks, setPicks] = useState({});
  const [sent, setSent] = useState(false);
  const off = locked || sent;
  const answered = questions.filter((q) => {
    const p = picks[q.n];
    return typeof p === "string" || (p && p.own.trim());
  }).length;
  const total = questions.length;

  const send = (text) => {
    if (!text || off) return;
    setSent(true);
    onSend(text);
  };

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-gray-200 bg-surface">
      {questions.map((q, i) => {
        const p = picks[q.n];
        const own = p && typeof p === "object";
        return (
          <div key={q.n} className={`px-4.5 py-4 ${i ? "border-t border-gray-100" : ""}`}>
            <div className="mb-3 flex items-center gap-2.5">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] text-[12px] font-extrabold ${
                  p ? "bg-[#1447e6] text-white" : "bg-[#eef3ff] text-[#1447e6]"
                }`}
              >
                {q.n}
              </span>
              <b className="text-[14px] text-gray-900">{q.text}</b>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2">
              {q.options.map((o) => {
                const on = p === o.key;
                return (
                  <button
                    key={o.key}
                    type="button"
                    disabled={off}
                    onClick={() => setPicks((s) => ({ ...s, [q.n]: o.key }))}
                    aria-pressed={on}
                    className={`relative flex min-h-15.5 cursor-pointer flex-col gap-1.5 rounded-xl border-[1.5px] px-3.25 py-3 text-left text-[13px] leading-snug text-gray-900 transition-colors disabled:cursor-default ${
                      on ? "border-[#1447e6] bg-[#eef3ff] ring-3 ring-[#dbe5ff]" : "border-gray-200 bg-surface hover:border-[#b9c7f5]"
                    } ${off && !on ? "opacity-60" : ""}`}
                  >
                    {o.recommended && (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-[#1447e6]">
                        <Sparkles className="h-3 w-3" /> Recommended
                      </span>
                    )}
                    <span className="pr-5">{o.text.replace(/\*\*/g, "")}</span>
                    {on && (
                      <span className="absolute top-2.5 right-2.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#1447e6] text-white">
                        <Check className="h-3 w-3" strokeWidth={3.5} />
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={off}
                onClick={() => setPicks((s) => ({ ...s, [q.n]: { own: own ? p.own : "" } }))}
                aria-pressed={own}
                className={`min-h-15.5 cursor-pointer rounded-xl border-[1.5px] border-dashed px-3.25 py-3 text-left text-[13px] disabled:cursor-default ${
                  own ? "border-[#1447e6] bg-[#eef3ff] text-gray-900" : "border-gray-200 bg-surface text-gray-500 hover:border-[#b9c7f5]"
                }`}
              >
                Something else…
              </button>
            </div>
            {own && (
              <input
                autoFocus
                disabled={off}
                value={p.own}
                onChange={(e) => setPicks((s) => ({ ...s, [q.n]: { own: e.target.value } }))}
                onKeyDown={(e) => e.key === "Enter" && send(answerText(questions, picks))}
                placeholder="Type your answer"
                aria-label={`Your answer for question ${q.n}`}
                className="mt-2 h-10.5 w-full rounded-[11px] border border-gray-200 bg-surface px-3 text-[14px] text-gray-900 outline-none focus:border-[#1447e6] focus:ring-3 focus:ring-[#dbe5ff]"
              />
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-2.5 border-t border-gray-200 bg-[#f8faff] px-4.5 py-3.5 dark:bg-gray-50">
        <div className="mr-auto flex min-w-0 flex-1 items-center gap-2.5 text-[12.5px] text-gray-500">
          <div className="h-1.5 w-27.5 shrink-0 overflow-hidden rounded-full bg-[#e3e8f4]">
            <i className="block h-full rounded-full bg-[#1447e6] transition-[width]" style={{ width: `${(answered / total) * 100}%` }} />
          </div>
          <span>
            {off
              ? "Answers sent"
              : answered === total
                ? "All answered"
                : `${answered} of ${total} answered${answered ? " · the rest use the recommendation" : ""}`}
          </span>
        </div>
        <button
          type="button"
          disabled={off}
          onClick={() => send("You decide — use your recommended answer for each question.")}
          className="inline-flex h-8.5 cursor-pointer items-center rounded-[9px] border border-gray-200 bg-surface px-3 text-[12.5px] font-semibold text-gray-700 hover:border-gray-300 hover:text-gray-900 disabled:cursor-default disabled:opacity-55"
        >
          Let Copilot decide
        </button>
        <button
          type="button"
          disabled={off || !answered}
          onClick={() => send(answerText(questions, picks))}
          className="inline-flex h-8.5 cursor-pointer items-center rounded-[9px] bg-[#1447e6] px-3 text-[12.5px] font-semibold text-white hover:bg-[#0f36b3] disabled:cursor-default disabled:opacity-55"
        >
          Send answers
        </button>
      </div>
    </div>
  );
}

/** Previews of the creatives a reply links to, with quick replies on the newest one. */
export function MediaResults({ media, onSend, quick }) {
  return (
    <div className="mt-3 flex flex-col gap-3">
      <div className="grid max-w-160 grid-cols-2 gap-2.5 sm:grid-cols-3">
        {media.map((m) => (
          <a
            key={m.url}
            href={m.url}
            target="_blank"
            rel="noopener noreferrer"
            className="relative block aspect-4/5 overflow-hidden rounded-xl border border-gray-200 bg-gray-100"
          >
            {/* object-contain: creatives come in every ratio (square, 4:5, 9:16) — never crop one. */}
            {m.kind === "video" ? (
              <video src={m.url} className="absolute inset-0 h-full w-full object-contain" muted playsInline controls preload="metadata" />
            ) : (
              <img src={m.url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-contain" />
            )}
          </a>
        ))}
      </div>
      {quick && onSend && (
        <div className="flex flex-wrap gap-2">
          {[
            ["Publish now", `Publish ${media.length > 1 ? "these" : "this"} now.`],
            ["Schedule it", `Schedule ${media.length > 1 ? "these" : "this"} for the best time this week.`],
            ["Test as an ad", `Create a paused ad that tests ${media.length > 1 ? "these creatives" : "this creative"}.`],
          ].map(([label, msg]) => (
            <button
              key={label}
              type="button"
              onClick={() => onSend(msg)}
              className="h-8.5 cursor-pointer rounded-full border border-[#dbe5ff] bg-surface px-3.25 text-[12.5px] font-semibold text-[#1447e6] hover:bg-[#eef3ff]"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
