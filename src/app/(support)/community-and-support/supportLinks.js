/**
 * supportLinks
 * ────────────
 * Every destination the Community & Support page points at, in one place.
 *
 * ⚠️ FILL THESE IN — the entries marked TODO have no destination yet. A card
 * with an empty URL still renders exactly like the others; it simply does not
 * navigate. Nothing on the page is ever labelled unfinished. Set the URL here
 * and the card becomes clickable — no other file changes.
 *
 * Copy and destinations here, markup in page.jsx. The FAQ lives next door in
 * communityContent.js.
 */

import {
  BookOpen,
  HelpCircle,
  LifeBuoy,
  MessagesSquare,
  PlayCircle,
} from "lucide-react";

/**
 * The raw destinations. Internal routes start with "/", everything else opens in
 * a new tab.
 */
export const SUPPORT_LINKS = {
  /** The written guides — see (support)/documentation. */
  documentation: "/documentation",
  /** The API reference (Swagger) on the backend — always opens in a new tab. */
  apiDocs: "https://api.creativeklux.com/docs",
  /** TODO: the Creative Klux community (Facebook group or similar). */
  communityForum: "",
  /** The support address the Terms of Service already give users. */
  contactSupport: "mailto:support@creativeklux.com",
  /** The help center — see (support)/help-center. Reads `?q=` into its search. */
  helpCenter: "/help-center",
  /** The step-by-step video walkthroughs. */
  videoTutorials: "/help/tutorial-videos",
  /**
   * TODO: the "my tickets" view on a support desk, once there is one.
   * Renders as a small link under the cards when set.
   */
  myTickets: "",
};

/**
 * A link is external — and so opens in a new tab — when it isn't an app route.
 * mailto: is external too, but opening a new tab for it would leave a blank
 * one behind, so the page treats it as same-tab (see isMailLink).
 */
export const isExternalLink = (href) => Boolean(href) && !href.startsWith("/");
export const isMailLink = (href) => Boolean(href) && href.startsWith("mailto:");

/**
 * The headline cards.
 *
 * `tone` selects an icon colour in page.jsx rather than carrying Tailwind
 * classes here, so the palette stays in the file that draws it. `sample` is the
 * real-sounding question in the speech bubble at the top of each card — it says
 * at a glance what belongs in that channel.
 */
export const SUPPORT_CARDS = [
  {
    key: "documentation",
    tone: "blue",
    icon: BookOpen,
    title: "Documentation",
    sample: "How do I set up a brand kit before I start designing?",
    description:
      "Step-by-step guides for every studio — Creative, Product and Magic Studio, Social Content, Ad Campaigns and Ad Intelligence.",
    href: SUPPORT_LINKS.documentation,
  },
  {
    key: "forum",
    tone: "orange",
    icon: MessagesSquare,
    title: "Community forum",
    sample: "Anyone running ads for a restaurant? Want to compare creatives.",
    description:
      "Ask, share what you are making, and see how other brands solved the same problem.",
    href: SUPPORT_LINKS.communityForum,
  },
  {
    key: "support",
    tone: "green",
    icon: LifeBuoy,
    title: "Contact support",
    sample: "My Facebook page connected but no posts are showing — why?",
    description:
      "Write to the Creative Klux team and a real person will get back to you.",
    href: SUPPORT_LINKS.contactSupport,
  },
  {
    key: "help",
    tone: "purple",
    icon: HelpCircle,
    title: "Help center",
    sample: "How do I change my plan?",
    description:
      "Answers to the questions people ask most, from getting started to billing.",
    href: SUPPORT_LINKS.helpCenter,
  },
  {
    key: "videos",
    tone: "rose",
    icon: PlayCircle,
    title: "Video tutorials",
    sample: "How do I make a full ad from just my website link?",
    description:
      "Watch the whole flow on screen — short walkthroughs, start to finish.",
    href: SUPPORT_LINKS.videoTutorials,
  },
];
