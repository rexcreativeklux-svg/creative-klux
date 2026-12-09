/**
 * Measure — Ad Intelligence and Ads Autopilot.
 *
 * Every article is `{ slug, title, description, blocks }`; the block vocabulary
 * is documented in (components)/docs/DocsBlocks.jsx. Copy only.
 *
 * ⚠️ COPY REVIEW NEEDED — written against the pages under
 * (dashboard)/(pages)/ad-intelligence as they stand.
 */

export const AD_INTELLIGENCE = {
  slug: "measure/ad-intelligence",
  title: "Ad Intelligence",
  description: "Analyse your ads, spy on competitors, check compliance, score creatives and compare them.",
  blocks: [
    {
      type: "p",
      text: "**Ad Intelligence**, under Measure in the sidebar, is a set of tools that look at ads — yours and other people's. Its own panel on the left lists them. [Ads Autopilot](/documentation/measure/ads-autopilot) has its own article.",
    },
    { type: "h2", text: "Ad Performance" },
    {
      type: "p",
      text: "A full report on your ad account. Choose the last 7, 30 or 90 days; the first report takes about 30 seconds, and **Refresh** builds a new one.",
    },
    {
      type: "list",
      items: [
        "A **score out of 100** and the things to **do first**.",
        "Spend, conversions, cost per conversion, link click-through rate and frequency.",
        "Spend and conversions by day, budget advice, where buyers drop off, and account health.",
        "A verdict on each ad, how your audience, devices and placements compare, your landing pages, and the next ads to launch.",
      ],
    },
    { type: "h2", text: "Market Spy" },
    {
      type: "steps",
      items: [
        { title: "Enter a competitor's website", text: "And, if you like, a country." },
        {
          title: "Press Spy on their ads",
          text: "It can take over a minute.",
        },
      ],
    },
    {
      type: "p",
      text: "You get the ads they are running now on Meta, Google and TikTok, how many new ads they launch each week, how they advertise and how to beat it, the pages their ads send people to, and their website and audience.",
    },
    { type: "h2", text: "Ad Guard AI" },
    {
      type: "p",
      text: "Checks an ad against platform rules before you run it. Choose the platforms — Meta, Google and LinkedIn are picked for you, and TikTok and X can be added — then pick the creative from **Creatives**, **Magic Studio**, or **Upload image**, and press **Run Compliance Check**.",
    },
    {
      type: "p",
      text: "The result is **Passed**, **Warning** or **Failed**, with a grade, a risk score out of 100, platform, brand and legal compliance, content safety, accessibility, and an action plan to fix what is wrong.",
    },
    { type: "h2", text: "Ad Scorer AI" },
    {
      type: "p",
      text: "Pick a creative the same way and press **Score This Creative**. You get scores for conversion, brand, engagement, clarity and targeting, an overall score, an estimated click-through rate, the platforms it suits best and worst, its strength and key weakness, and recommendations.",
    },
    { type: "h2", text: "Creative Comparison" },
    {
      type: "p",
      text: "Puts two things side by side and tells you which wins.",
    },
    {
      type: "list",
      items: [
        "**Compare Creatives** — add Creative A and Creative B.",
        "**Compare Websites** — add two web addresses. You also get monthly visits, unique visitors, pages per visit, visit length, bounce rate and the top age group for each.",
      ],
    },
    {
      type: "p",
      text: "Press **Run AI Comparison** for the AI's verdict and how big the win is, a score breakdown, and the pros and cons of each.",
    },
    {
      type: "callout",
      tone: "tip",
      text: "From [Magic Studio](/documentation/studios/magic-studio), **Compare** on an image result opens Creative Comparison with that image already in as Creative A.",
    },
  ],
};

export const ADS_AUTOPILOT = {
  slug: "measure/ads-autopilot",
  title: "Ads Autopilot",
  description: "Let Creative Klux watch your ad spend, pause what is costly and back what is working.",
  blocks: [
    {
      type: "p",
      text: "Ads Autopilot checks your ad accounts on a schedule and finds campaigns costing too much and campaigns worth more budget. Open **Ad Intelligence** and choose **Ads Autopilot**.",
    },
    { type: "h2", text: "The three modes" },
    {
      type: "table",
      head: ["Mode", "What happens"],
      rows: [
        ["**Off**", "Nothing is checked."],
        ["**I approve changes**", "Suggested changes wait for you. Nothing changes until you approve it."],
        [
          "**Fully automatic**",
          "Changes are made for you: costly campaigns are paused, winners get more budget, and budgets over your limit are cut. You are asked to confirm before turning this on.",
        ],
      ],
    },
    {
      type: "callout",
      tone: "warning",
      title: "Set a daily spend limit first",
      text: "Autopilot cannot be turned on until each ad account has a **daily spend limit**. It never takes spend above it.",
    },
    { type: "h2", text: "The rules" },
    {
      type: "list",
      items: [
        "**Daily spend limit** for each ad account.",
        "**Judge campaigns on** cost per click, cost per result, or cost per 1,000 views — and the **target cost**.",
        "**Raise winners by** a percentage, up to a most for any one campaign.",
        "**Check every** so many hours, and **which campaigns** to watch.",
      ],
    },
    {
      type: "p",
      text: "The top of the page shows how many accounts are watched, how often, and when the last and next checks are. **Check now** runs a check straight away.",
    },
    { type: "h2", text: "Approving changes" },
    {
      type: "p",
      text: "In **I approve changes** mode, suggestions wait under **Waiting for you**. **Approve** or **Dismiss** each one, or **Approve all**. The number beside Ads Autopilot in the Ad Intelligence panel — and on the bell — tells you when some are waiting.",
    },
    {
      type: "p",
      text: "**Make creatives** hands the job of making fresh creatives to your [copilot](/documentation/publish/copilot), for when an ad has simply worn out.",
    },
  ],
};

export const MEASURE_ARTICLES = [AD_INTELLIGENCE, ADS_AUTOPILOT];
