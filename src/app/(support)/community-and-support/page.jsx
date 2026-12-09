"use client";

/**
 * Community & Support (/community-and-support) — the one place the account
 * menu's Help link lands.
 *
 * Standalone: it renders inside SupportPageShell (logo home, Back out), not the
 * dashboard shell, because it is an escape hatch from wherever the user got
 * stuck. Nothing on the page fetches — the copy lives in supportLinks.js
 * (channels) and communityContent.js (FAQ), so the page paints instantly for
 * someone who is already having a bad time.
 *
 * A channel whose URL has not been filled in yet still renders identically to
 * the others, it just does not navigate; nothing is ever labelled unfinished.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Minus, Plus, Search } from "lucide-react";
import SupportPageShell, {
  SUPPORT_CONTAINER,
} from "@/app/(components)/support/SupportPageShell";
import {
  SUPPORT_CARDS,
  SUPPORT_LINKS,
  isExternalLink,
  isMailLink,
} from "./supportLinks";
import { FAQ_ITEMS } from "./communityContent";

/**
 * Icon colour per card tone. Each channel keeps its own colour so they are told
 * apart at a glance; the brand blue stays on the things you click.
 */
const TONE_CLASSES = {
  blue: "bg-[#1447e6]",
  orange: "bg-orange-500",
  green: "bg-emerald-500",
  purple: "bg-purple-600",
  rose: "bg-rose-500",
};

/** The "Message support" button in the closing CTA. */
const CTA_BUTTON =
  "inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#1447e6] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0f3bbf]";

/** Shared surface for the channel cards. */
const CARD_SHELL =
  "group flex h-full flex-col rounded-xl border border-gray-200 bg-surface p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md";

/**
 * Anchor props for a destination: app routes go through next/link, web URLs
 * open in a new tab, and mailto: stays in the tab (a new tab would be left
 * blank behind the mail app).
 */
function linkProps(href) {
  if (isMailLink(href) || !isExternalLink(href)) return { href };
  return { href, target: "_blank", rel: "noopener noreferrer" };
}

/**
 * One support channel. A next/link for app routes, an anchor for everything
 * else, and a plain div — visually identical — when supportLinks.js has no
 * destination for it yet.
 */
function SupportCard({ card }) {
  const Icon = card.icon;

  const body = (
    <>
      {/* The sample question: what this channel is for, in the words someone
          would actually use. */}
      <div className="flex items-start gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white ${TONE_CLASSES[card.tone] || TONE_CLASSES.blue}`}
        >
          <Icon className="h-4 w-4" strokeWidth={1.8} />
        </span>
        <p className="flex-1 rounded-lg bg-gray-50 px-3 py-2 text-xs leading-relaxed text-gray-500">
          {card.sample}
        </p>
      </div>

      <h3 className="mt-5 text-base font-bold tracking-tight text-gray-900 transition-colors group-hover:text-[#1447e6]">
        {card.title}
      </h3>
      <p className="mt-2 text-xs leading-relaxed text-gray-500">
        {card.description}
      </p>
    </>
  );

  if (!card.href) return <div className={CARD_SHELL}>{body}</div>;

  return isExternalLink(card.href) ? (
    <a {...linkProps(card.href)} className={CARD_SHELL}>
      {body}
    </a>
  ) : (
    <Link href={card.href} className={CARD_SHELL}>
      {body}
    </Link>
  );
}

/** One row of the Common questions accordion. */
function FaqRow({ item, isOpen, onToggle }) {
  return (
    <div className="border-b border-gray-100">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="group flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left"
      >
        <span className="text-sm font-semibold text-gray-900 transition-colors group-hover:text-[#1447e6]">
          {item.question}
        </span>
        <span className="shrink-0 text-gray-400 transition-colors group-hover:text-[#1447e6]">
          {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        </span>
      </button>

      {isOpen && (
        <p className="pb-5 pr-8 text-sm leading-relaxed text-gray-500">
          {item.answer}
        </p>
      )}
    </div>
  );
}

export default function CommunityAndSupportPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  // Single-open accordion: keeps the section short enough to scan.
  const [openFaq, setOpenFaq] = useState(null);

  /** The search box hands off to the help centre, which owns the FAQ index. */
  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    console.log("🔍 Support search →", trimmed || "(empty)");
    const base = SUPPORT_LINKS.helpCenter;
    router.push(trimmed ? `${base}?q=${encodeURIComponent(trimmed)}` : base);
  };

  const contactHref = SUPPORT_LINKS.contactSupport;

  return (
    <SupportPageShell>
      {/* ── Hero ── */}
      <section className={`${SUPPORT_CONTAINER} pt-10 sm:pt-16`}>
        <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1447e6]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#1447e6]" />
          Community &amp; Support
        </span>

        <h1 className="mt-6 max-w-2xl text-4xl font-extrabold leading-[1.1] tracking-tight text-gray-900 sm:text-5xl">
          Stuck on something? Curious how others made theirs?
        </h1>

        <p className="mt-5 max-w-lg text-sm leading-relaxed text-gray-500">
          Find an answer, ask a real person, or see what the rest of the
          Creative Klux community is making right now.
        </p>

        {/* Search — hands the query to the help centre */}
        <form onSubmit={handleSearch} className="mt-7 max-w-lg">
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-surface p-1.5 pl-4 transition-colors focus-within:border-blue-400">
            <Search className="h-4 w-4 shrink-0 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search help, e.g. "connect Instagram" or "change plan"'
              aria-label="Search the help centre"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-gray-800 placeholder-gray-400 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 cursor-pointer rounded-lg bg-[#1447e6] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0f3bbf]"
            >
              Search
            </button>
          </div>
        </form>
      </section>

      {/* ── The five channels ── */}
      <section className={`${SUPPORT_CONTAINER} mt-10`}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {SUPPORT_CARDS.map((card) => (
            <SupportCard key={card.key} card={card} />
          ))}
        </div>

        {/* Only rendered once a support desk exposes a direct URL for it. */}
        {SUPPORT_LINKS.myTickets && (
          <a
            {...linkProps(SUPPORT_LINKS.myTickets)}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1447e6] transition-colors hover:text-[#0f3bbf]"
          >
            View my support tickets
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        )}
      </section>

      {/* ── Common questions ── */}
      <section
        className={`${SUPPORT_CONTAINER} mt-16 bg-blue-50/40 py-12 text-center`}
      >
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">
          Common questions
        </h2>
        <p className="mt-2 text-sm text-gray-500">
          The ones that come up most often — worth checking before writing in.
        </p>

        <div className="mx-auto mt-8 max-w-2xl text-left">
          {FAQ_ITEMS.map((item) => (
            <FaqRow
              key={item.key}
              item={item}
              isOpen={openFaq === item.key}
              onToggle={() => setOpenFaq(openFaq === item.key ? null : item.key)}
            />
          ))}
        </div>
      </section>

      {/* ── Still stuck? ── */}
      <section className={`${SUPPORT_CONTAINER} mt-16`}>
        <div className="relative overflow-hidden rounded-2xl bg-gray-950 px-7 py-9 sm:px-10">
          {/* Warm glow, top-right — purely decorative. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-orange-500/20 blur-3xl"
          />

          <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-md">
              <h2 className="text-xl font-bold tracking-tight text-white">
                Still stuck?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-400">
                Tell us what you&apos;re trying to make and where it went
                sideways — a real person will get back to you.
              </p>
            </div>

            {/* Same rule as the cards: no destination yet → still looks the
                part, just doesn't navigate. */}
            {contactHref ? (
              <a {...linkProps(contactHref)} className={CTA_BUTTON}>
                Message support
                <ArrowRight className="h-4 w-4" />
              </a>
            ) : (
              <span className={CTA_BUTTON}>
                Message support
                <ArrowRight className="h-4 w-4" />
              </span>
            )}
          </div>
        </div>
      </section>
    </SupportPageShell>
  );
}
