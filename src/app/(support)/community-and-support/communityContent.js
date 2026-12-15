/**
 * communityContent
 * ────────────────
 * The "Common questions" accordion on the Community & Support page. The support
 * channels themselves live next door in supportLinks.js.
 *
 * Hand-curated rather than fetched: this page must paint instantly for someone
 * who is already stuck, so it makes no API calls. Editing this file is the whole
 * update workflow.
 *
 * ⚠️ COPY REVIEW NEEDED — each answer was written against what the app does
 * today: Connections at /integrations, Brand Kits and the active-brand gate in
 * (dashboard)/layout.js, the Number of versions slider on From Website and Start
 * from Scratch, the Ads Autopilot approval count, Creative Comparison (and Magic
 * Studio's hand-off to it), the Settings tabs, and the tutorial videos. Have
 * support check the wording before it ships.
 *
 * The accordion opens one item at a time, so the list can grow without the
 * section becoming a wall of text.
 */
export const FAQ_ITEMS = [
  {
    key: "brand-kit",
    question: "Why does the app keep asking me to pick a brand?",
    answer:
      "Everything you make is made for a brand, so the app needs one to be active before you can work. Create one from Brand Kits under Set Up in the sidebar, or pick an existing one — your logo, colours and details are then used in your designs.",
  },
  {
    key: "connections",
    question: "How do I connect my social and ad accounts?",
    answer:
      "Open Connections under Set Up in the sidebar and connect each platform. The number beside Connections shows how many accounts are linked. Once connected, they appear in Social Content, Ad Campaigns and Ad Intelligence.",
  },
  {
    key: "versions",
    question: "Can I get more than one version of a design at once?",
    answer:
      "Yes. On From Website and every Start from Scratch form, set the Number of versions slider on the size and settings step — anywhere from 1 to 30, 5 by default. They arrive a few at a time, so the first ones show up before the rest are finished.",
  },
  {
    key: "autopilot",
    question: "Will Ads Autopilot change my campaigns without asking?",
    answer:
      "Only if you choose Fully automatic. Open Ad Intelligence and go to Ads Autopilot: in I approve changes mode, every change it suggests waits there for you, and the number beside Ads Autopilot shows how many are waiting. Either way it never spends past the daily limit you set.",
  },
  {
    key: "compare",
    question: "How do I find out which of two creatives will perform better?",
    answer:
      "Use Creative Comparison in Ad Intelligence and add the two creatives side by side. From Magic Studio you can also send a result straight to Creative Comparison and pick its rival there.",
  },
  {
    key: "billing",
    question: "Where do I change my plan or my notification settings?",
    answer:
      "Open Profile Settings from the menu under your name at the bottom of the sidebar. Profile, Notification settings and Plan and Billing are tabs in the panel on the left.",
  },
  {
    key: "tutorials",
    question: "Is there a video showing how a feature works?",
    answer:
      "Yes — open Tutorial Videos from the menu under your name, or the Video tutorials card above. Search the list, then open a video to watch it with its notes and more tutorials beside it.",
  },
];
