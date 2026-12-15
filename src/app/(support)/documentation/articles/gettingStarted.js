/**
 * Getting started — the articles someone reads on day one.
 *
 * Every article is `{ slug, title, description, blocks }`; the block vocabulary
 * is documented in (components)/docs/DocsBlocks.jsx. Copy only.
 *
 * ⚠️ COPY REVIEW NEEDED — written against the code as it stands: the sidebar in
 * (components)/Sidebar.jsx, the active-brand gate in (dashboard)/layout.js, the
 * Home dashboard in (components)/home, and the three ways in to Creative Studio
 * (/studio/instant, /studio/create-from-url, /studio/select).
 */

export const WELCOME = {
  slug: "getting-started/welcome-to-creative-klux",
  title: "Welcome to Creative Klux",
  description: "What Creative Klux does for your brand, and where each part of it lives.",
  blocks: [
    {
      type: "p",
      text: "Creative Klux makes the creative for your brand — ads, social posts, designs, product shots and videos — then publishes it, runs it and tells you how it is doing. Everything you make is made for a **brand**, so the first thing you do is set one up.",
    },
    { type: "h2", text: "The four jobs" },
    {
      type: "p",
      text: "The sidebar is grouped by what you are doing. Each group has its own guides.",
    },
    {
      type: "cards",
      items: [
        {
          title: "Set up",
          text: "Your brand kit — logo, colours, fonts — and the social and ad accounts you connect.",
          href: "/documentation/getting-started/brand-kits",
        },
        {
          title: "Make",
          text: "Creative Studio for designs, Product Studio for product shots, Magic Studio for single AI tools.",
          href: "/documentation/studios/creative-studio",
        },
        {
          title: "Publish",
          text: "Post to social, create and edit ads, answer messages, share SmartLinks.",
          href: "/documentation/publish/social",
        },
        {
          title: "Measure",
          text: "Ad Intelligence scores, compares and watches your ads — and Ads Autopilot suggests changes.",
          href: "/documentation/measure/ad-intelligence",
        },
      ],
    },
    { type: "h2", text: "Designs and Copilot" },
    {
      type: "p",
      text: "The two tabs at the top of the sidebar switch between the **Designs** side of the app — everything above — and **Copilot**, an assistant that works across your channels for you. See [Copilot](/documentation/publish/copilot).",
    },
    { type: "h2", text: "Where to go next" },
    {
      type: "p",
      text: "[The quick start](/documentation/getting-started/quick-start) takes you from a new account to your first finished design in five steps.",
    },
  ],
};

export const QUICK_START = {
  slug: "getting-started/quick-start",
  title: "Quick start",
  description: "From a new account to your first finished design, in five steps.",
  blocks: [
    {
      type: "steps",
      items: [
        {
          title: "Create a brand",
          text: "The app asks you to pick a brand before you can do anything else. Press **Create New Brand**, and use **Smart Import** to fill it in from your website — see [brand kits](/documentation/getting-started/brand-kits).",
        },
        {
          title: "Connect your accounts",
          text: "Open **Connections** under Set Up and connect the social and ad accounts you post to. You can skip this and come back — you only need it to publish. See [connections](/documentation/getting-started/connections).",
        },
        {
          title: "Open Creative Studio and pick a way in",
          text: "**From Website** is the quickest: paste your site's address and Creative Klux pulls your images and details from it. See [Creative Studio](/documentation/studios/creative-studio).",
        },
        {
          title: "Choose how many versions you want",
          text: "On the size and settings step, set **Number of versions** — anywhere from 1 to 30. They arrive a few at a time.",
        },
        {
          title: "Save the ones you like",
          text: "Tick the designs you want and press **Save**. They go to **My Creations**, where you can edit, download or publish them.",
        },
      ],
    },
    {
      type: "callout",
      tone: "tip",
      title: "Tell it what the ad is for",
      text: "The goal and audience you pick on the size and settings step shape the result more than any style choice. Pick them carefully; colours and wording are easy to change afterwards.",
    },
    {
      type: "callout",
      tone: "note",
      title: "Not sure where something is?",
      text: "[Finding your way around](/documentation/getting-started/finding-your-way-around) lists everything in the sidebar and the menu under your name.",
    },
  ],
};

export const BRAND_KITS = {
  slug: "getting-started/brand-kits",
  title: "Brand kits",
  description: "Create a brand, import it from your website, and switch between brands.",
  blocks: [
    {
      type: "p",
      text: "A brand kit is what makes every design look like yours. Creative Klux uses its logo, colours, font and description whenever it makes something, so you never have to repeat them.",
    },
    { type: "h2", text: "What a brand holds" },
    {
      type: "table",
      head: ["Field", "Notes"],
      rows: [
        ["**Brand Name**", "Required."],
        ["**Industry**", "Required — Technology, Healthcare, Retail, Finance, Education, Hospitality or Other."],
        ["**Tagline / Slogan** and **Description**", "Optional, but they feed the wording of your designs."],
        ["**Font**", "Inter, Roboto, Poppins, Open Sans, Lato or Montserrat."],
        ["**Logo**", "PNG, JPG or WEBP, under 500 KB."],
        ["**Primary Color** and **Secondary Color**", "Used as the main colours in your designs."],
      ],
    },
    { type: "h2", text: "Create a brand" },
    {
      type: "steps",
      items: [
        {
          title: "Start a new brand",
          text: "Press **New Brand** on Brand Kits, or **Create Brand** in the brand switcher in the header.",
        },
        {
          title: "Choose Smart Import or Manual Creation",
          text: "**Smart Import** reads your website: paste its address and press **Import**, and it fills in your colours, fonts and assets. **Manual Creation** starts with an empty form.",
        },
        {
          title: "Check the details and press Create Brand",
          text: "You are taken to Brand Kits, with a reminder to connect the brand's accounts.",
        },
      ],
    },
    { type: "h2", text: "The active brand" },
    {
      type: "p",
      text: "One brand is **active** at a time — it is the one everything you make is made for, and the one marked **Active** on Brand Kits. Switch it from the brand switcher at the top of every page.",
    },
    {
      type: "callout",
      tone: "note",
      title: "Why does the app keep asking me to pick a brand?",
      text: "The app cannot be used without an active brand, so a **Select a Brand** window blocks every page until you choose one or create your first.",
    },
    { type: "h2", text: "Managing brands" },
    {
      type: "p",
      text: "On Brand Kits, search your brands or switch between grid and list. Each brand's **⋯** menu has **Manage** (makes it active and opens its settings, including [members](/documentation/account/team-members-and-invites)), **Edit Brand** and **Delete**. Click a brand to see its details at a glance.",
    },
  ],
};

export const FINDING_YOUR_WAY = {
  slug: "getting-started/finding-your-way-around",
  title: "Finding your way around",
  description: "What sits where in the sidebar, the header and the menu under your name.",
  blocks: [
    { type: "h2", text: "The sidebar" },
    {
      type: "table",
      head: ["Group", "Item", "What it is for"],
      rows: [
        ["Overview", "**Home**", "How your accounts are doing — followers, engagement, ad spend, best time to post, top posts."],
        ["Set up", "**Brand Kits**", "Your brands. See [brand kits](/documentation/getting-started/brand-kits)."],
        ["Set up", "**Connections**", "Your social and ad accounts. The number beside it is how many are connected."],
        ["Make", "**Creative Studio**", "Ads, social posts and designs. See [Creative Studio](/documentation/studios/creative-studio)."],
        ["Make", "**Product Studio**", "Product photos, posters and videos. See [Product Studio](/documentation/studios/product-studio)."],
        ["Make", "**Magic Studio**", "One AI tool at a time. See [Magic Studio](/documentation/studios/magic-studio)."],
        ["Publish", "**Social Content** and **Ad Campaigns**", "Post to social and run ads on your connected accounts."],
        ["Publish", "**Smart Inbox**", "Messages and comments in one place. The red badge counts those waiting for you."],
        ["Publish", "**SmartLinks**", "Your link pages."],
        ["Measure", "**Ad Intelligence**", "Analyse, score and compare ads, and Ads Autopilot."],
      ],
    },
    {
      type: "p",
      text: "Under the groups, **THEME** switches between Light, System and Dark, and **Appearance** changes the app's skin and background.",
    },
    { type: "h2", text: "The header" },
    {
      type: "list",
      items: [
        "**The bell** — your notifications. See [profile and settings](/documentation/account/profile-and-settings#the-notification-bell).",
        "**The brand switcher** — change the active brand, create one, or open a brand's settings with its cog.",
      ],
    },
    { type: "h2", text: "The menu under your name" },
    {
      type: "p",
      text: "Click your name at the bottom of the sidebar for **Profile Settings**, **Gallery**, **Resell**, **Tutorial Videos**, **Community & Support** and **Logout**.",
    },
    { type: "h2", text: "On a phone" },
    {
      type: "p",
      text: "A bar along the bottom holds **Home**, **Creative**, **Magic** and **Product**. **More** opens the full sidebar.",
    },
  ],
};
