/**
 * Account & Billing — signing in, settings, plans, team members and reselling.
 *
 * Every article is `{ slug, title, description, blocks }`; the block vocabulary
 * is documented in (components)/docs/DocsBlocks.jsx. Copy only.
 *
 * ⚠️ COPY REVIEW NEEDED — written against the code as it stands:
 *   • (auth)/* for sign-up, verification and password reset
 *   • (settings)/(account)/profile, notifications and billing
 *   • (components)/billing/billingData.js for the plan names — prices are
 *     deliberately NOT repeated here, because they are hardcoded in that file
 *     and checkout is still "coming soon"; quoting them would let the docs drift
 *   • brand/manage (Members tab) and invites/[token] for team invites
 *   • (settings)/resell for reselling
 * Left out on purpose: /custom-domain (placeholder, not wired) and /team (not
 * linked from any navigation; brand members is the real invite flow).
 */

export const SIGNING_IN = {
  slug: "account/creating-your-account",
  title: "Creating your account and signing in",
  description: "Sign up, verify your email, sign in and reset a forgotten password.",
  blocks: [
    { type: "h2", text: "Sign up" },
    {
      type: "steps",
      items: [
        {
          title: "Open the sign-up page",
          text: "Go to [Create your account](/register). You can also sign up with **Google**, **Facebook** or **TikTok** under the form.",
        },
        {
          title: "Fill in your details",
          text: "Enter your **Full name**, **Email address** and a **Password** of at least 8 characters, then confirm it.",
        },
        {
          title: "Add a license code, or leave it empty",
          text: "If you bought a plan you were given a **License code** — paste it here. Leave the field empty to start a **free 7-day trial**.",
        },
        {
          title: "Create the account",
          text: "Press **Create account**. You are taken straight to the email verification screen.",
        },
      ],
    },
    {
      type: "callout",
      tone: "note",
      title: "Signing up with TikTok",
      text: "TikTok does not share your email address with us, so the first time you sign up with TikTok you are asked for one in a **One last step** window.",
    },
    { type: "h2", text: "Verify your email" },
    {
      type: "p",
      text: "We email you a **6-character code** made of letters and numbers. Type it into the six boxes — or paste it, which fills them all — and press **Verify email**.",
    },
    {
      type: "list",
      items: [
        "The email can take up to 2 minutes. Check **Spam**, **Promotions** or **Junk** if it has not arrived.",
        "**Resend code** works once every 60 seconds; the button counts down until you can use it again.",
        "You cannot use the app until your email is verified — any page you open sends you back to this screen.",
      ],
    },
    { type: "h2", text: "Sign in" },
    {
      type: "p",
      text: "On [Welcome back](/login), sign in with your email and password, or with the same Google, Facebook or TikTok account you signed up with.",
    },
    { type: "h2", text: "Forgot your password?" },
    {
      type: "steps",
      items: [
        {
          title: "Request a reset code",
          text: "Press **Forgot password?** on the sign-in page, enter your email and press **Send reset code**.",
        },
        {
          title: "Enter the code",
          text: "Type the **6-digit** code from the email and press **Verify code**.",
        },
        {
          title: "Choose a new password",
          text: "Enter it twice (at least 8 characters) and press **Update password**, then sign in with it.",
        },
      ],
    },
    {
      type: "callout",
      tone: "tip",
      title: "Invited to someone's brand?",
      text: "If you opened an invite link before signing up, the invite is kept while you register and verify. You land back on it afterwards to accept — see [team members and invites](/documentation/account/team-members-and-invites).",
    },
  ],
};

export const SETTINGS = {
  slug: "account/profile-and-settings",
  title: "Profile and settings",
  description: "Change your name and photo, and choose which notifications you get and where.",
  blocks: [
    {
      type: "p",
      text: "Open the menu under your name at the bottom of the sidebar and choose **Profile Settings**. Settings has three tabs in the panel on the left: **Profile**, **Notification settings** and **Plan and Billing**.",
    },
    { type: "h2", text: "Profile" },
    {
      type: "list",
      items: [
        "**Change photo** — upload an image up to 2 MB. It is not kept until you press **Save changes**.",
        "**Display name** — the name shown across the app. Your **Email address** cannot be changed here.",
        "**Save changes** only becomes active once you have changed something.",
      ],
    },
    {
      type: "p",
      text: "At the foot of the page are **Log out** and **Delete account**. Deleting asks you to confirm first, and cannot be undone.",
    },
    { type: "h2", text: "Notification settings" },
    {
      type: "p",
      text: "Every switch on this tab saves the moment you flip it — you will see a **Saved** message. There is no save button.",
    },
    { type: "h3", text: "Where notifications go" },
    {
      type: "table",
      head: ["Channel", "What it is"],
      rows: [
        [
          "**In the app**",
          "The bell at the top of every page. Turning it off also stops the red badge on the bell.",
        ],
        [
          "**Email**",
          "Sent to your account email, or to the address in **Send to a different address** if you fill it in.",
        ],
        [
          "**WhatsApp and Telegram**",
          "Messages from your copilot. Telegram always delivers; WhatsApp only delivers within 24 hours of your last message to your copilot.",
        ],
      ],
    },
    {
      type: "p",
      text: "Turning a channel off greys out its whole column below, so nothing is sent there however the rows are set.",
    },
    { type: "h3", text: "What you are told about" },
    {
      type: "p",
      text: "The **Tell me when** table lists each event — grouped under **Posts**, **Ads**, **Smart Inbox**, **Copilot** and **Other** — with a switch for **In the app**, **Email** and **Chat**. For example: a post was published or failed, posts are waiting for you, an ad changed status, Ads Autopilot has a change for you, or a Smart Inbox conversation needs you.",
    },
    { type: "h2", text: "The notification bell" },
    {
      type: "p",
      text: "The bell in the header shows how many notifications you have not read. Open it to filter by **All**, **Unread**, **Posts**, **Ads**, **Smart Inbox** or **Copilot**, and to **Mark all as read**. Some notifications carry a button that takes you straight to the fix — **Review**, **Approve posts**, **Fix it** or **Reply**. The cog in the panel opens Notification settings.",
    },
  ],
};

export const PLANS = {
  slug: "account/plans-and-tokens",
  title: "Plans, AI tokens and license codes",
  description: "What your plan includes, what uses AI credits, and how to activate a license code.",
  blocks: [
    {
      type: "p",
      text: "Your plan is shown on **Plan and Billing** in [Settings](/documentation/account/profile-and-settings). The **Current Subscription** card shows which plan you are on, when you registered, and what is included each month.",
    },
    { type: "h2", text: "The plans" },
    {
      type: "p",
      text: "There are three plans — **Starter**, **Growth** and **Agency** — each available monthly, annually (two months free) or as a one-time lifetime purchase. Each plan sets how many of the following you get:",
    },
    {
      type: "list",
      items: [
        "**AI tokens** per month — what AI generation draws on",
        "**Creatives** per month",
        "**Brands**",
        "**Team members**",
        "**Integrations** (connected accounts)",
        "**Copilots**",
        "**Storage**",
        "**Resells** — Agency only",
      ],
    },
    { type: "h2", text: "Activating a license code" },
    {
      type: "steps",
      items: [
        {
          title: "Open Plan and Billing",
          text: "From Profile Settings, choose the **Plan and Billing** tab.",
        },
        {
          title: "Press Upgrade plan",
          text: "Under **Have a license code?**, paste your code — it looks like `CKLUX-PRO-XXXX-XXXX`.",
        },
        {
          title: "Press Apply code",
          text: "The plan switches immediately. No card is needed.",
        },
      ],
    },
    {
      type: "callout",
      tone: "note",
      text: "You can also enter a license code when you first [create your account](/documentation/account/creating-your-account). Card checkout and buying extra tokens are not open yet — the buttons for them say so.",
    },
    { type: "h2", text: "What uses AI credits" },
    {
      type: "p",
      text: "Generating with AI draws on your monthly allowance. The app tells you where it does — for example:",
    },
    {
      type: "list",
      items: [
        "**Product Studio** — the quality you pick matters: **Premium** uses the most, **Advanced** more, **Standard** the least.",
        "**Product videos** and other video generation.",
        "**Smart Inbox** AI replies.",
        "The **background remover** and other image tools.",
      ],
    },
    {
      type: "callout",
      tone: "warning",
      title: "Run out?",
      text: "When the month's allowance is used up you will see **Monthly AI credits limit reached. Please upgrade your plan to continue.** Activate a higher plan's license code, or wait for the allowance to renew.",
    },
  ],
};

export const TEAM = {
  slug: "account/team-members-and-invites",
  title: "Team members and invites",
  description: "Invite people to a brand by email or link, and choose what they can do.",
  blocks: [
    {
      type: "p",
      text: "People are invited to a **brand**, not to your whole account. Open the brand switcher in the header, press the cog beside the brand and choose **Manage brand**, then open the **Members** tab.",
    },
    { type: "h2", text: "Roles" },
    {
      type: "table",
      head: ["Role", "Who it is for"],
      rows: [
        ["**Owner**", "The person who owns the brand. You cannot invite someone straight in as an Owner, but you can change a member to Owner later."],
        ["**Admin**", "Someone who helps run the brand."],
        ["**Member**", "Someone who works in the brand."],
      ],
    },
    { type: "h2", text: "Invite by email" },
    {
      type: "steps",
      items: [
        { title: "Press Invite Members, then Invite by email" },
        {
          title: "Enter their email and pick a role",
          text: "Choose **Admin** or **Member**, then press **Send invitation**.",
        },
        {
          title: "They accept",
          text: "The email links to an invite page showing the brand, who invited them and when the invite expires. They press **Accept invitation** — or sign in or create an account first, and the invite waits for them.",
        },
      ],
    },
    { type: "h2", text: "Invite with a link" },
    {
      type: "p",
      text: "Choose **Create Invite Link**, pick the role and a **Maximum uses** (1, 5, 10, 25, 50 or 100). Anyone with the link can join until it runs out, so share it carefully. **Manage Invite Link** lets you copy a link again or revoke it.",
    },
    { type: "h2", text: "Changing or removing a member" },
    {
      type: "p",
      text: "In the Members list you can change anyone's role between Owner, Admin and Member, or remove them from the brand.",
    },
    {
      type: "callout",
      tone: "note",
      text: "If an invite link shows **Invite unavailable**, it has expired, been revoked or used up. Ask for a new one.",
    },
  ],
};

export const RESELLING = {
  slug: "account/reselling",
  title: "Reselling",
  description: "Give Creative Klux accounts to your own clients on the Agency plan.",
  blocks: [
    {
      type: "p",
      text: "Reselling lets you hand out Creative Klux accounts to your own clients. It is included on the **Agency** plan only — see [plans and tokens](/documentation/account/plans-and-tokens).",
    },
    { type: "h2", text: "Inviting a resell account" },
    {
      type: "steps",
      items: [
        {
          title: "Open Resell",
          text: "Choose **Resell** from the menu under your name at the bottom of the sidebar.",
        },
        {
          title: "Send the invite",
          text: "Under **Invite Resell Members**, enter your client's email address and press **Send**.",
        },
      ],
    },
    {
      type: "p",
      text: "The list below shows each account with its status — **Pending** until they accept, then **Active** — and the date they joined. Use the delete action to remove one.",
    },
  ],
};

export const ACCOUNT_ARTICLES = [SIGNING_IN, SETTINGS, PLANS, TEAM, RESELLING];
