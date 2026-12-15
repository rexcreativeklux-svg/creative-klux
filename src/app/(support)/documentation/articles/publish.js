/**
 * Set up and Publish — Connections, Social, Ads, Smart Inbox, SmartLinks and
 * Copilot.
 *
 * Every article is `{ slug, title, description, blocks }`; the block vocabulary
 * is documented in (components)/docs/DocsBlocks.jsx. Copy only.
 *
 * ⚠️ COPY REVIEW NEEDED — written against the code as it stands:
 *   • Connections: (lib)/integrations/platforms.jsx, useIntegrationCatalogue.js
 *   • Social: insights/NetworkInsightsPage.jsx, composer/CreatePostComposer.jsx
 *     — scheduling is "Coming soon"; posts go out immediately
 *   • Ads: insights/AdsInsightsPage.jsx, composer/CreateAdComposer.jsx — only
 *     campaigns are listed; ad set / ad / keyword tabs say "not available yet"
 *   • Smart Inbox and SmartLinks pages
 *   • Copilot: /copilot, /copilot/all, /copilot/templates, /copilot/[id]
 *     — Workflows, Sharing and per-copilot credit usage are left out on
 *     purpose: they wait on the Copilot backend
 * Update these articles when scheduling or ad-set data lands.
 */

export const CONNECTIONS = {
  slug: "getting-started/connections",
  title: "Connections",
  description: "Connect the social, ad and productivity accounts you publish to.",
  blocks: [
    {
      type: "p",
      text: "Connections links Creative Klux to the accounts you post and advertise on. Open **Connections** under Set Up in the sidebar. Every connection is saved to your **active brand**, so each brand has its own.",
    },
    { type: "h2", text: "What you can connect" },
    {
      type: "table",
      head: ["Section", "Platforms"],
      rows: [
        ["**Social Media**", "Facebook Pages, Instagram Business, X / Twitter, LinkedIn, YouTube, Pinterest, TikTok"],
        ["**Advertising Platforms**", "Meta Ads Manager, Google Ads, TikTok Ads, Snapchat Ads, Pinterest Ads"],
        ["**Productivity**", "Google tools such as Gmail, Drive, Sheets, Docs and Slides, and Microsoft Outlook"],
      ],
    },
    { type: "h2", text: "Connect an account" },
    {
      type: "steps",
      items: [
        {
          title: "Press Connect",
          text: "A new tab opens on the platform's own site.",
        },
        {
          title: "Log in and approve",
          text: "Sign in to the platform and approve the permissions Creative Klux asks for.",
        },
        {
          title: "Choose the account, if asked",
          text: "Some platforms then ask which Page, Instagram account or ad account to use. If the row says **Choose an account to finish**, press **Finish connecting** and pick one.",
        },
      ],
    },
    {
      type: "p",
      text: "A connected account shows a green chip with its name. The number beside **Connections** in the sidebar counts the accounts that are fully connected.",
    },
    {
      type: "callout",
      tone: "warning",
      title: "Nothing happens when you press Connect?",
      text: "Your browser is blocking the new tab. Allow pop-ups for this site, then try again. If you see **Select a brand first**, choose a brand in the switcher at the top.",
    },
    { type: "h2", text: "Disconnect an account" },
    {
      type: "p",
      text: "Press **Disconnect**. This stops Creative Klux using the account. To remove the app completely, also revoke it in the platform's own security settings.",
    },
  ],
};

export const SOCIAL = {
  slug: "publish/social",
  title: "Social Content",
  description: "See how each social account is doing, publish posts, and edit or delete them.",
  blocks: [
    {
      type: "p",
      text: "**Social Content** in the sidebar shows your connected social accounts in the **Accounts** panel on the left. Pick one to see its posts and how they are doing. **+ More connections** adds another account.",
    },
    { type: "h2", text: "The tabs" },
    {
      type: "table",
      head: ["Network", "Tabs"],
      rows: [
        ["Facebook and Instagram", "Overview, Posts, Reels, Stories, Audience, Competitors"],
        ["TikTok and YouTube", "Overview, Videos, Audience"],
        ["Pinterest", "Overview, Pins, Audience"],
        ["X and LinkedIn", "Overview, Posts, Audience"],
      ],
    },
    {
      type: "p",
      text: "Choose the period at the top — the last 7, 30, 90 or 365 days, or all time — and press **Sync** to fetch the newest numbers.",
    },
    { type: "h2", text: "Overview" },
    {
      type: "list",
      items: [
        "Totals for the period — views, reach, likes, comments, shares, saves and link clicks — compared with the period before.",
        "**Best performer**, with **Create one like it** to make a new post in the same spirit.",
        "**Best time to post** and which formats work for this brand.",
      ],
    },
    { type: "h2", text: "Publish a post" },
    {
      type: "steps",
      items: [
        { title: "Press Create" },
        {
          title: "Write the post and add your media",
          text: "One image or video per post. The preview shows how it will look on a phone or a desktop.",
        },
        { title: "Press Publish now" },
      ],
    },
    {
      type: "callout",
      tone: "note",
      title: "Scheduling is coming",
      text: "For now posts go out immediately — the **Schedule** button is greyed out until scheduling is ready. There are no drafts yet either.",
    },
    { type: "h2", text: "Edit or delete a post" },
    {
      type: "p",
      text: "On the **Posts** tab, press **Edit** on a post to change it. Only the fields that network allows you to change are shown; a lock means the post cannot be edited at all. **Delete** removes a post, and you can select several to delete together. **Download CSV** exports the table.",
    },
  ],
};

export const ADS = {
  slug: "publish/ads",
  title: "Ad Campaigns",
  description: "See your ad campaigns across networks, create new ones, and pause or edit them.",
  blocks: [
    {
      type: "p",
      text: "**Ad Campaigns** in the sidebar lists your connected ad accounts — Meta Ads, Google Ads, TikTok Ads, Snapchat Ads and Pinterest Ads — in the **Accounts** panel. Pick one to see its campaigns.",
    },
    { type: "h2", text: "Campaigns" },
    {
      type: "p",
      text: "Choose the last 7, 30 or 90 days — 90 days is as far back as the ad networks report. The **Campaigns** tab lists every campaign with its spend and results. Open one to see its click-through rate, cost per click, CPM, cost per result, frequency, objective, status and budget.",
    },
    {
      type: "list",
      items: [
        "**Edit** a campaign to change it.",
        "**Pause** stops a campaign; select several running campaigns to pause them together.",
        "**Delete** removes it.",
      ],
    },
    {
      type: "callout",
      tone: "note",
      text: "The **Ad sets** (or ad groups / ad squads), **Ads** and **Keywords** tabs are not filled in yet — for now, campaigns are where the numbers are.",
    },
    { type: "h2", text: "Create a campaign" },
    {
      type: "p",
      text: "Press **Create**. A step-by-step form walks you through the campaign; use **Continue** and **Previous** to move between steps.",
    },
    {
      type: "steps",
      items: [
        { title: "Configuration", text: "The campaign's name, objective and where it runs — Facebook, Instagram or Google." },
        { title: "Location", text: "Where the people you want to reach are." },
        { title: "Segmentation and Audience", text: "Who they are." },
        { title: "Keywords", text: "Google campaigns only." },
        { title: "Design", text: "The creative and wording of the ad." },
        { title: "Budget", text: "How much to spend." },
        { title: "Summary", text: "Check everything and create the campaign." },
      ],
    },
    {
      type: "callout",
      tone: "tip",
      title: "New campaigns start paused",
      text: "Nothing is spent until you turn the campaign on — unless you choose **Start right away**, which asks you to confirm. Turning a paused campaign on later also asks first.",
    },
    {
      type: "p",
      text: "To let Creative Klux watch your spend and suggest changes, see [Ads Autopilot](/documentation/measure/ads-autopilot).",
    },
  ],
};

export const SMART_INBOX = {
  slug: "publish/smart-inbox",
  title: "Smart Inbox",
  description: "Every DM and comment from every platform in one inbox, answered by AI when you want.",
  blocks: [
    {
      type: "p",
      text: "Smart Inbox brings your DMs and comments from Instagram, Facebook, TikTok, LinkedIn and WhatsApp into one list. AI can answer for you, and you step in when money or a complaint is on the table.",
    },
    { type: "h2", text: "Let a copilot answer" },
    {
      type: "p",
      text: "At the top, choose which [copilot](/documentation/publish/copilot) replies to Smart Inbox — or **Nobody**, and every new message waits for you.",
    },
    { type: "h2", text: "Finding conversations" },
    {
      type: "list",
      items: [
        "Tabs: **All**, **Needs you**, **DM** and **Comment**, each with a count.",
        "Filter by platform, switch between **Open** and **Done**, or search.",
        "Each conversation is marked **Needs you**, **AI replied**, **You replied** or **Done**.",
      ],
    },
    {
      type: "p",
      text: "The red number beside Smart Inbox in the sidebar is how many conversations need you.",
    },
    { type: "h2", text: "Replying" },
    {
      type: "list",
      items: [
        "To a DM: **Reply**, or leave a **Note** only your team sees.",
        "To a comment: **Reply in public**, **Send DM**, or a **Note**.",
        "**Enter** sends; **Shift+Enter** starts a new line.",
        "**Saved replies** keeps answers you use often.",
        "**Write a reply with AI** drafts one for you — send it, edit it, ask for another version, or discard it. This uses AI credits.",
      ],
    },
    { type: "h2", text: "Keeping it tidy" },
    {
      type: "p",
      text: "Assign a conversation to someone, mark it done or unread, or delete it. The side panel holds tags, notes and an AI summary of the conversation.",
    },
  ],
};

export const SMART_LINKS = {
  slug: "publish/smartlinks",
  title: "SmartLinks",
  description: "One link for every bio, flyer and QR code — and see which button brings customers.",
  blocks: [
    {
      type: "p",
      text: "A SmartLink is a small page behind one link. Put it in your bio, on a flyer or behind a QR code; it sends people to book, buy or message you, and shows which button brings customers.",
    },
    { type: "h2", text: "Create a SmartLink" },
    {
      type: "steps",
      items: [
        { title: "Press New SmartLink" },
        {
          title: "Pick a template",
          text: "**Blank**, **Get bookings**, **Sell products** or **Promote an offer**.",
        },
        {
          title: "Name it and choose its address",
          text: "The name is only for you. The address is checked to make sure nobody else has it. Your active brand kit sets the look.",
        },
      ],
    },
    {
      type: "p",
      text: "It starts as a **draft**. Nobody can see it until you publish it.",
    },
    { type: "h2", text: "Build the page" },
    {
      type: "p",
      text: "The editor has four tabs: **Blocks**, **Design**, **Settings** and **Analytics**. Add blocks — a profile header, buttons, a booking block, a creative, an email sign-up, a video, text, social icons — then press **Publish**. **Unpublish** takes it down again, and **Discard changes** throws away edits you have not published.",
    },
    { type: "h2", text: "Sharing and results" },
    {
      type: "p",
      text: "Each SmartLink's menu can **Copy link**, show its **QR code**, **Preview**, **Duplicate** or **Delete** it. The totals across your SmartLinks — visits, clicks, click rate, customers and customer value — sit at the top with a 14-day chart.",
    },
  ],
};

export const COPILOT = {
  slug: "publish/copilot",
  title: "Copilot",
  description: "An AI assistant for your brand that you can give tasks to — in the app or on WhatsApp and Telegram.",
  blocks: [
    {
      type: "p",
      text: "A copilot is an AI assistant that works on your brand. Give it a task in plain words and it gets on with it. Switch to the **Copilot** tab at the top of the sidebar to find yours.",
    },
    { type: "h2", text: "Create a copilot" },
    {
      type: "steps",
      items: [
        {
          title: "Give it a first task",
          text: "On Copilot **Home**, type what you want done — or pick an idea under Brand, Social, Ads, Performance, Product or Studio.",
        },
        {
          title: "Name it",
          text: "You are asked for a name. The copilot is created and your task is sent to it straight away.",
        },
      ],
    },
    {
      type: "p",
      text: "**Templates** has ready-made copilots, each with a task to start on. **All Copilots** lists yours — search them, sort them, and use each one's menu to rename, clone, open its settings or delete it.",
    },
    { type: "h2", text: "Working with a copilot" },
    {
      type: "p",
      text: "Each copilot has one ongoing conversation. Its **Plugins** are the same accounts as your [connections](/documentation/getting-started/connections), and **Customize** holds its identity and memory.",
    },
    { type: "h2", text: "Talk to it on WhatsApp or Telegram" },
    {
      type: "list",
      items: [
        "**Continue on WhatsApp** — scan the QR code or press **Open WhatsApp**, then send the message it fills in.",
        "**Continue on Telegram** — scan the code, then tap **Start**.",
      ],
    },
    {
      type: "callout",
      tone: "note",
      text: "WhatsApp only lets your copilot message you within 24 hours of your last message to it. Telegram has no such limit.",
    },
    { type: "h2", text: "Copilots elsewhere in the app" },
    {
      type: "list",
      items: [
        "A copilot can answer your [Smart Inbox](/documentation/publish/smart-inbox).",
        "[Ads Autopilot](/documentation/measure/ads-autopilot) can hand a copilot the job of making new creatives.",
      ],
    },
  ],
};

export const PUBLISH_ARTICLES = [CONNECTIONS, SOCIAL, ADS, SMART_INBOX, SMART_LINKS, COPILOT];
