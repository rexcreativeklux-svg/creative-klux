"use client";

/**
 * ChatMessage — one turn in a copilot conversation.
 *
 * The copilot speaks as PAGE TEXT, not in a bubble: its answers are the content
 * of the screen (a brief, a list of flagged designs), and boxing them makes a
 * report look like a chat aside. The user's own lines do get a bubble — that is
 * what separates "what I asked" from "what it said" when scanning back.
 *
 * @param {Object} props
 * @param {Object} props.message  { id, role: "assistant"|"user", text, body?, at,
 *   pending?, error? }
 *   `text` is the plain-text truth of the message — copy and read-aloud use it.
 *   `body` is optional rich JSX for the same words (the greeting bolds what the
 *   copilot can work on). One is not derived from the other, so a message that
 *   has both must keep them saying the same thing.
 *   `pending` — asked, nothing back yet. `error` — the request failed, and
 *   `text` is the server's own words.
 * @param {Object} props.copilot  Whose conversation this is (names the speaker).
 */

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Copy, Volume2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import CopilotAvatar from "../../_components/CopilotAvatar";
import { mediaIn, parseBrief } from "./briefParser";
import { AnswerTiles, KitCard, MediaResults } from "./BriefParts";

/** Read a message aloud with the browser's own voice, if it has one. */
const speak = (text) => {
  const synth = typeof window !== "undefined" && window.speechSynthesis;
  if (!synth) {
    toast.error("This browser can't read messages aloud.");
    return;
  }
  synth.cancel(); // stop whatever is mid-sentence, rather than queueing behind it
  synth.speak(new SpeechSynthesisUtterance(text));
};

/**
 * One Markdown element drawn with this screen's classes.
 *
 * react-markdown hands every component its AST `node`, which is not a DOM
 * attribute — spread onto the tag it becomes a React warning per element.
 */
const md = (Tag, className, extra) =>
  function MarkdownPart(props) {
    const rest = { ...props };
    delete rest.node;
    return <Tag className={className} {...extra} {...rest} />;
  };

/**
 * The copilot's answers are written in Markdown — `**bold**`, numbered lists —
 * and printed as plain text they arrived as literal asterisks. Same split the
 * studio's AiChatMessage makes, at this screen's page-text scale.
 *
 * ⚠️ ASSISTANT TURNS ONLY. The user's own lines stay plain in their bubble:
 * Markdown would fold their single newlines into spaces and eat any * or _
 * they typed.
 */
const MARKDOWN = {
  p: md("p", "mb-3 last:mb-0"),
  strong: md("strong", "font-semibold text-gray-900"),
  em: md("em", "italic"),
  ul: md("ul", "mb-3 last:mb-0 list-disc space-y-1.5 pl-6"),
  ol: md("ol", "mb-3 last:mb-0 list-decimal space-y-1.5 pl-6"),
  li: md("li", "pl-1"),
  a: md("a", "text-blue-600 underline underline-offset-2", {
    target: "_blank",
    rel: "noopener noreferrer",
  }),
  h1: md("h1", "mt-5 mb-2 first:mt-0 text-[20px] font-semibold"),
  h2: md("h2", "mt-5 mb-2 first:mt-0 text-[18px] font-semibold"),
  h3: md("h3", "mt-4 mb-2 first:mt-0 text-[17px] font-semibold"),
  code: md("code", "rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[14px]"),
  // The inner <code> resets, so a block does not get a pill inside its box.
  pre: md(
    "pre",
    "mb-3 last:mb-0 overflow-x-auto rounded-xl bg-gray-100 p-3.5 text-[14px] [&_code]:bg-transparent [&_code]:p-0",
  ),
  blockquote: md("blockquote", "mb-3 last:mb-0 border-l-2 border-gray-300 pl-4 text-gray-600"),
  hr: md("hr", "my-5 border-gray-200"),
  // Wrapped so a wide table scrolls on its own instead of widening the thread.
  table: function MarkdownTable(props) {
    const rest = { ...props };
    delete rest.node;
    return (
      <div className="mb-3 last:mb-0 overflow-x-auto">
        <table className="border-collapse text-[14px]" {...rest} />
      </div>
    );
  },
  th: md("th", "border border-gray-200 bg-gray-50 px-3 py-1.5 text-left font-semibold"),
  td: md("td", "border border-gray-200 px-3 py-1.5 align-top"),
};

const REMARK_PLUGINS = [remarkGfm];

// What the wait says as it goes on. A reply can take a while when the copilot
// calls tools, and the same "Thinking" for 20 seconds starts to read as stuck.
// ⚠️ Only time-based wording: the server sends nothing until the turn is done,
// so a step-by-step checklist would be invented progress.
const WAIT_STAGES = [
  { after: 0, label: "Thinking" },
  { after: 4, label: "Working on it" },
  { after: 12, label: "Still working" },
];

const clock = (s) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`);

/**
 * The reply while it is being written: bouncing dots in a bubble (someone about
 * to speak — a spinner here would read as the page loading) and a status line
 * that moves on with the wait, with the seconds once it gets long.
 */
function PendingReply() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const id = setInterval(
      () => setSeconds(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => clearInterval(id);
  }, []);

  const stage = [...WAIT_STAGES].reverse().find((s) => seconds >= s.after);

  return (
    <div className="mt-3" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 rounded-2xl bg-gray-100 px-3.5 py-3">
          {[0, 160, 320].map((delay) => (
            <span
              key={delay}
              className="h-2 w-2 rounded-full bg-gray-500 animate-bounce"
              style={{ animationDelay: `${delay}ms`, animationDuration: "1s" }}
            />
          ))}
        </div>
        <p className="text-[13px] text-gray-500 animate-pulse">
          {stage.label}…
          {seconds >= 5 && (
            <span className="ml-1.5 tabular-nums text-gray-400">{clock(seconds)}</span>
          )}
        </p>
      </div>
      {/* After 20 s: say that big jobs take minutes and a notification follows. */}
      {seconds >= 20 && (
        <p className="mt-3 max-w-md rounded-[10px] bg-[#eef3ff] px-3 py-2.5 text-[12.5px] leading-normal text-gray-700">
          Big jobs like designs and videos can take a few minutes. You can leave this page — you&apos;ll get a notification
          when it&apos;s ready.
        </p>
      )}
    </div>
  );
}

/**
 * The copilot's words: Markdown, or — when the reply is a brief — the brand kit
 * card and answer tiles, or — when it links creatives — their previews.
 */
function AssistantBody({ text, onSend, interactive, isLatest }) {
  const brief = useMemo(() => parseBrief(text), [text]);
  const media = useMemo(() => (brief ? [] : mediaIn(text)), [brief, text]);
  const markdown = (t) => (
    <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={MARKDOWN}>
      {t}
    </ReactMarkdown>
  );

  if (brief) {
    const intro = brief.intro.join("\n").trim();
    const outro = brief.outro.join("\n").trim();
    return (
      <>
        {intro && <div className="mt-3 text-[17px] leading-relaxed text-gray-900 wrap-break-word">{markdown(intro)}</div>}
        {(brief.kit.length > 0 || brief.missing.length > 0) && (
          <KitCard kit={brief.kit} missing={brief.missing} onSend={onSend} disabled={!interactive} />
        )}
        <p className="mt-4 mb-0 text-[15px] text-gray-700">
          {interactive ? "A few quick choices. Tap one for each, or let me pick." : "The choices I asked about:"}
        </p>
        <AnswerTiles questions={brief.questions} onSend={onSend} locked={!interactive} />
        {outro && <div className="mt-3 text-[17px] leading-relaxed text-gray-900 wrap-break-word">{markdown(outro)}</div>}
      </>
    );
  }

  // A line that is nothing but a previewed link is shown as the preview only.
  const shown = media.length
    ? text
        .split("\n")
        .filter((l) => !media.some((m) => l.trim().replace(/^[-*•]\s*/, "").replace(/[.,;]$/, "") === m.url))
        .join("\n")
    : text;

  return (
    <>
      {shown.trim() && <div className="mt-3 text-[17px] leading-relaxed text-gray-900 wrap-break-word">{markdown(shown)}</div>}
      {media.length > 0 && <MediaResults media={media} onSend={onSend} quick={isLatest} />}
    </>
  );
}

/**
 * @param {Function} [props.onSend]       Sends a message in this thread (tiles, quick replies).
 * @param {boolean}  [props.interactive]  This is the newest reply and nothing is
 *   in flight — its tiles can still be answered.
 * @param {boolean}  [props.isLatest]     The newest message in the thread.
 */
export default function ChatMessage({ message, copilot, onSend, interactive = false, isLatest = false }) {
  const { role, text, body, at, pending, error, slow } = message;

  if (role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[80%] rounded-2xl bg-blue-600 px-4 py-2.5 text-[15px] leading-relaxed text-white whitespace-pre-wrap">
          {text}
        </p>
      </div>
    );
  }

  return (
    <div className="group">
      <div className="flex items-center gap-2">
        <CopilotAvatar copilot={copilot} size="sm" />
        <p className="text-[13px] font-semibold text-gray-900">{copilot.name}</p>
      </div>

      {pending ? (
        <PendingReply />
      ) : slow ? (
        /* 300 s passed with no answer. The server may still finish the job, so
           this is not shown as a failure. */
        <div className="mt-3 max-w-140 rounded-[14px] border border-gray-200 border-l-4 border-l-[#f59e0b] bg-surface px-4 py-3.5 text-[13.5px] leading-[1.55] text-gray-700">
          <b className="mb-0.75 block text-gray-900">This is taking longer than usual…</b>
          I&apos;m still working on it. When it&apos;s ready it will appear in this chat and you&apos;ll get a notification — you can
          keep using Creativeklux meanwhile.
        </div>
      ) : error ? (
        /* ⚠️ A FAILURE IS NOT THE COPILOT SPEAKING. Rendered as page text in the
           same voice as an answer, "500 — Target class [CopilotController] does
           not exist" reads as something the copilot said about itself, which is
           both untrue and unactionable. The box, the icon and the mono type say
           this came from the server, and the text is left exactly as the server
           worded it because that sentence is what the backend dev needs. */
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3.5">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-red-700">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Request failed
          </p>
          <p className="mt-1.5 font-mono text-[12px] leading-relaxed text-red-900 whitespace-pre-wrap wrap-break-word">
            {text}
          </p>
        </div>
      ) : (
        // pre-wrap only for hand-built `body`: Markdown already turns blank
        // lines into paragraphs, and pre-wrap on top doubles every gap.
        body ? (
          <div className="mt-3 text-[17px] leading-relaxed text-gray-900 wrap-break-word whitespace-pre-wrap">{body}</div>
        ) : (
          <AssistantBody text={text} onSend={onSend} interactive={interactive} isLatest={isLatest} />
        )
      )}

      {/* No timestamp / copy / read-aloud while pending — there is nothing yet
          to copy or read, and the row would flicker in for a moment and change. */}
      <div
        className={`mt-3 flex items-center gap-1 text-gray-400 ${pending || slow ? "hidden" : ""}`}
      >
        {/* ⚠️ suppressHydrationWarning: the message is stamped when the tree is
            built, so the server's copy and the client's hydration are a moment
            apart and can land either side of a minute boundary. The mismatch is
            expected here — the alternative, stamping it in an effect, trips this
            repo's no-setState-in-effect rule and flashes an empty row first. */}
        <span className="text-[11px]" suppressHydrationWarning>
          {format(at, "h:mm a")}
        </span>
        <button
          onClick={() => {
            navigator.clipboard.writeText(text);
            toast.success("Copied");
          }}
          aria-label="Copy message"
          className="ml-1.5 p-1 rounded-md opacity-100 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-gray-100 hover:text-gray-900 transition-all cursor-pointer"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => speak(text)}
          aria-label="Read message aloud"
          className="p-1 rounded-md opacity-100 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-gray-100 hover:text-gray-900 transition-all cursor-pointer"
        >
          <Volume2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
