/**
 * docsNav
 * ───────
 * The shape of the documentation: which sections exist, which articles sit in
 * each, and in what order. Everything else is derived from this file — the tab
 * row, the sidebar, previous/next, and the Ctrl+K search index.
 *
 * Article *copy* lives in articles/; this file only references slugs. Titles are
 * resolved from the article itself so a heading can never disagree with the link
 * that points at it.
 *
 * Adding an article:
 *   1. write it in the right file under articles/ and add it to that file's
 *      export (which articles/index.js already spreads),
 *   2. add its slug to the group below where it belongs.
 * A slug listed here with no matching article is dropped with a console warning
 * rather than breaking the page.
 */

import { BarChart3, BookOpen, CreditCard, Palette, Send } from "lucide-react";
import { DOC_ARTICLES, DOC_ARTICLES_BY_SLUG } from "./articles";
import { toPlainText } from "@/app/(components)/docs/docsInline";

/** Article slug → its URL. The one place the /documentation prefix is written. */
export const docPath = (slug) => `/documentation/${slug}`;

/** Where the docs home's "Quick start" button goes. */
export const QUICK_START_SLUG = "getting-started/quick-start";

/** Resolves a slug to the `{ slug, title }` pair the nav renders. */
const item = (slug) => {
  const article = DOC_ARTICLES_BY_SLUG[slug];
  if (!article) {
    console.warn("📄 docsNav references an article that does not exist:", slug);
    return null;
  }
  return { slug, title: article.title };
};

/** Drops any unresolved slugs so one typo cannot empty a whole group. */
const group = (title, icon, slugs) => ({
  title,
  icon,
  items: slugs.map(item).filter(Boolean),
});

/**
 * The top-level sections — the tab row across the docs header.
 *
 * `href` is where the tab itself lands: the Documentation tab opens the
 * overview, every other tab opens its first article.
 */
export const DOC_SECTIONS = [
  {
    key: "guides",
    label: "Documentation",
    href: "/documentation",
    groups: [
      group("Getting started", BookOpen, [
        "getting-started/welcome-to-creative-klux",
        QUICK_START_SLUG,
        "getting-started/brand-kits",
        "getting-started/connections",
        "getting-started/finding-your-way-around",
      ]),
      group("Make", Palette, [
        "studios/creative-studio",
        "studios/product-studio",
        "studios/magic-studio",
        "studios/gallery",
      ]),
      group("Publish", Send, [
        "publish/social",
        "publish/ads",
        "publish/smart-inbox",
        "publish/smartlinks",
        "publish/copilot",
      ]),
      group("Measure", BarChart3, [
        "measure/ad-intelligence",
        "measure/ads-autopilot",
      ]),
    ],
  },
  {
    key: "account",
    label: "Account & Billing",
    href: docPath("account/creating-your-account"),
    groups: [
      group("Your account", CreditCard, [
        "account/creating-your-account",
        "account/profile-and-settings",
        "account/plans-and-tokens",
        "account/team-members-and-invites",
        "account/reselling",
      ]),
    ],
  },
];

/** Every article of a section, flattened into reading order. */
const flatten = (section) => section.groups.flatMap((g) => g.items);

/** Which section an article belongs to. Falls back to the first section. */
export const getSectionForSlug = (slug) =>
  DOC_SECTIONS.find((section) => flatten(section).some((entry) => entry.slug === slug)) ||
  DOC_SECTIONS[0];

/** The article itself, or undefined for an unknown slug (the route 404s on it). */
export const getArticle = (slug) => DOC_ARTICLES_BY_SLUG[slug];

/**
 * What the pager at the foot of an article links to — the neighbours in this
 * section's reading order, crossing group boundaries.
 */
export const getAdjacentArticles = (slug) => {
  const ordered = flatten(getSectionForSlug(slug));
  const index = ordered.findIndex((entry) => entry.slug === slug);
  if (index === -1) return { previous: null, next: null };

  return {
    previous: ordered[index - 1] || null,
    next: ordered[index + 1] || null,
  };
};

/** The first article of the guides section — the docs home's second button. */
export const FIRST_ARTICLE = flatten(DOC_SECTIONS[0])[0];

/**
 * The search corpus, built once at module load. Small enough to ship with the
 * page, which is what lets Ctrl+K answer without a request.
 */
const SEARCH_INDEX = DOC_ARTICLES.map((article) => {
  const section = getSectionForSlug(article.slug);

  // Every string a block can carry, flattened — so a phrase that only appears
  // in a table cell or a step still finds the article.
  const body = article.blocks
    .flatMap((block) => [
      block.text,
      block.title,
      ...(block.items || []).flatMap((entry) =>
        typeof entry === "string" ? [entry] : [entry.title, entry.text],
      ),
      ...(block.head || []),
      ...(block.rows || []).flat(),
    ])
    .filter(Boolean)
    .map(toPlainText)
    .join(" ");

  return {
    slug: article.slug,
    title: article.title,
    description: article.description,
    sectionLabel: section.label,
    haystack: `${article.title} ${article.description} ${body}`.toLowerCase(),
  };
});

/**
 * Ranked matches for a query. A hit in the title outranks one in the summary,
 * which outranks one buried in the body.
 */
export const searchDocs = (query) => {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  return SEARCH_INDEX.map((entry) => {
    if (entry.title.toLowerCase().includes(q)) return { entry, rank: 0 };
    if (entry.description.toLowerCase().includes(q)) return { entry, rank: 1 };
    if (entry.haystack.includes(q)) return { entry, rank: 2 };
    return null;
  })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank)
    .map(({ entry }) => entry);
};
