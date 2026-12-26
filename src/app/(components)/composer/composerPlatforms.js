// app/(components)/composer/composerPlatforms.js
// ─────────────────────────────────────────────────────────────────────────────
// The rules the Create Post composer works to, one entry per social network:
// what it's called, its colour and icon, how long its text may be, what media
// it insists on, and which extra fields it has. Plus the two functions that
// turn a composed post into problems (validatePost) and into a real publish
// call (publishComposedPost).
//
// Kept apart from the component so the composer can be dropped anywhere — the
// rules travel with it, and adding a network is one entry here.
//
// Publishing goes through the same integration helpers PublishModal uses
// (POST creatives/publish): the server holds every token and answers with the
// platform's own words, which come back here as a thrown Error.

import {
  FaFacebook,
  FaInstagram,
  FaTiktok,
  FaLinkedin,
  FaYoutube,
  FaPinterest,
  FaTwitter,
} from "react-icons/fa";
import { FaThreads, FaReddit, FaBluesky, FaTelegram, FaDiscord } from "react-icons/fa6";
import { publishToPlatform } from "@/(lib)/creativesApi";
import {
  publishToFacebook,
  publishToInstagram,
  publishToLinkedIn,
  publishToPinterest,
  publishToTikTok,
  publishToTwitter,
  publishToYouTube,
} from "@/(lib)/integration";
import { LINKEDIN_POSTING_ENABLED } from "@/(lib)/linkedinConfig";
import { Clapperboard, CirclePlus, LayoutGrid, PlaySquare, Smartphone } from "lucide-react";

/**
 * Post types, for the networks that have more than one (Metricool's "POST ⌄"
 * pill next to the network's icon). The first is the default. `media`
 * overrides the network's own media rule for that type; `vertical` marks the
 * full-screen 9:16 formats, which the preview draws as the app's player.
 *
 * The chosen id goes to the publish API as `post_type`.
 */
const META_TYPES = (network) => [
  { id: "post", label: "Post", description: `Standard ${network} publication`, Icon: LayoutGrid },
  { id: "reel", label: "Reel", description: "Short vertical video", Icon: Clapperboard, media: "video", vertical: true },
  { id: "story", label: "Story", description: "Shown for 24 hours", Icon: CirclePlus, media: "required", vertical: true },
];

/**
 * Each network the composer can post to.
 *
 *   connectLabel  the "+" panel's button for connecting one
 *   maxChars      the network's own limit on the main text
 *   media         "required" | "video" (a video specifically) | "optional"
 *   fields        extra per-network inputs, rendered in that network's section
 *
 * ⚠️ THE FIELDS ARE WHAT OUR PUBLISHER ACTUALLY SENDS, not a copy of another
 * tool's form. Each one maps to an argument the matching integration helper
 * passes to POST creatives/publish (see publishComposedPost below); a setting
 * the API can't receive is not offered, however useful it would look. The
 * limits are each network's own published API limits.
 */
export const COMPOSER_PLATFORMS = {
  facebook: {
    label: "Facebook",
    connectLabel: "Connect a Facebook page",
    color: "#1877F2",
    Icon: FaFacebook,
    maxChars: 63206,
    media: "optional",
    types: META_TYPES("Facebook"),
    fields: [
      {
        key: "link",
        label: "Link",
        placeholder: "https://…",
        help: "Attached to the post as a link preview.",
      },
    ],
  },
  instagram: {
    label: "Instagram",
    connectLabel: "Connect an Instagram professional account",
    color: "#E1306C",
    Icon: FaInstagram,
    maxChars: 2200,
    media: "required",
    types: META_TYPES("Instagram"),
    // The publisher sends the caption and the image or video — nothing else.
    fields: [],
  },
  twitter: {
    label: "X / Twitter",
    connectLabel: "Connect an X account",
    color: "#14171A",
    Icon: FaTwitter,
    maxChars: 280,
    media: "optional",
    fields: [],
  },
  linkedin: {
    label: "LinkedIn",
    connectLabel: "Connect a LinkedIn account",
    color: "#0A66C2",
    Icon: FaLinkedin,
    maxChars: 3000,
    media: "optional",
    fields: [],
    enabled: LINKEDIN_POSTING_ENABLED,
  },
  tiktok: {
    label: "TikTok",
    connectLabel: "Connect a TikTok account",
    color: "#010101",
    Icon: FaTiktok,
    maxChars: 2200,
    media: "required",
    fields: [
      {
        key: "title",
        label: "Title",
        placeholder: "First line of the text",
        max: 90,
        help: "Up to 90 characters. Left empty, the first line of the text is used.",
      },
      {
        key: "privacy_level",
        label: "Who can view",
        type: "select",
        // TikTok's own privacy_level values. On "Account default" nothing is
        // sent and TikTok applies the account's setting.
        options: [
          { value: "", label: "Account default" },
          { value: "PUBLIC_TO_EVERYONE", label: "Everyone" },
          { value: "MUTUAL_FOLLOW_FRIENDS", label: "Friends" },
          { value: "FOLLOWER_OF_CREATOR", label: "Followers" },
          { value: "SELF_ONLY", label: "Only me" },
        ],
        help: "A private TikTok account can't post to Everyone — TikTok refuses it.",
      },
    ],
  },
  youtube: {
    label: "YouTube",
    connectLabel: "Connect a YouTube channel",
    color: "#FF0000",
    Icon: FaYoutube,
    maxChars: 5000,
    media: "video",
    types: [
      { id: "video", label: "Video", description: "Standard YouTube video", Icon: PlaySquare },
      { id: "short", label: "Short", description: "Short-form, vertical video", Icon: Smartphone, media: "video", vertical: true },
    ],
    fields: [
      {
        key: "title",
        label: "Title",
        placeholder: "First line of the text",
        max: 100,
        help: "Up to 100 characters. The text becomes the video description.",
      },
      {
        key: "privacy",
        label: "Visibility",
        type: "select",
        options: [
          { value: "public", label: "Public" },
          { value: "unlisted", label: "Unlisted" },
          { value: "private", label: "Private" },
        ],
      },
    ],
  },
  pinterest: {
    label: "Pinterest",
    connectLabel: "Connect a Pinterest account",
    color: "#E60023",
    Icon: FaPinterest,
    // Pinterest API v5: a pin's description is at most 800 characters.
    maxChars: 800,
    media: "required",
    // A pin has to go on a board (board_id). There's no boards endpoint, so
    // the composer offers the boards the brand's existing pins are on
    // (fetchPinterestBoards) and takes a typed board ID too.
    fields: [
      {
        key: "board_id",
        label: "Board",
        type: "board",
        required: true,
        placeholder: "Board ID",
        help: "Pick a board your pins are on, or paste a board ID.",
      },
      {
        key: "title",
        label: "Title",
        placeholder: "First line of the text",
        max: 100,
        help: "Up to 100 characters. The text becomes the pin description.",
      },
      {
        key: "link",
        label: "Destination link",
        placeholder: "https://…",
        help: "Where the pin takes people when they tap it.",
      },
    ],
  },
  threads: {
    label: "Threads",
    connectLabel: "Connect a Threads profile",
    color: "#000000",
    Icon: FaThreads,
    maxChars: 500,
    media: "optional",
    fields: [
      {
        key: "link",
        label: "Link",
        placeholder: "https://…",
        help: "Shown as a preview card under a text post.",
      },
    ],
  },
  reddit: {
    label: "Reddit",
    connectLabel: "Connect a Reddit account",
    color: "#FF4500",
    Icon: FaReddit,
    // A text post's body; the title has its own 300-character limit.
    maxChars: 40000,
    media: "optional",
    fields: [
      {
        key: "subreddit",
        label: "Community",
        placeholder: "r/yourcommunity",
        help: "Left empty, it posts to your own Reddit profile. Each community has its own rules — some refuse links or need a flair.",
      },
      {
        key: "title",
        label: "Title",
        placeholder: "First line of the text",
        max: 300,
        help: "Reddit requires a title. Left empty, the first line of the text is used.",
      },
      {
        key: "link",
        label: "Link",
        placeholder: "https://…",
        help: "With a picture, the link goes in the post; without one, Reddit shows it as a link post.",
      },
    ],
  },
  bluesky: {
    label: "Bluesky",
    connectLabel: "Connect a Bluesky account",
    color: "#1185FE",
    Icon: FaBluesky,
    maxChars: 300,
    media: "optional",
    fields: [
      {
        key: "link",
        label: "Link",
        placeholder: "https://…",
        help: "Without a picture, Bluesky shows it as a link card.",
      },
    ],
  },
  telegram: {
    label: "Telegram",
    connectLabel: "Connect a Telegram channel",
    color: "#229ED9",
    Icon: FaTelegram,
    maxChars: 4096,
    media: "optional",
    fields: [
      {
        key: "link",
        label: "Link",
        placeholder: "https://…",
        help: "Added to the end of the message.",
      },
    ],
  },
  discord: {
    label: "Discord",
    connectLabel: "Connect a Discord channel",
    color: "#5865F2",
    Icon: FaDiscord,
    maxChars: 2000,
    media: "optional",
    fields: [
      {
        key: "link",
        label: "Link",
        placeholder: "https://…",
        help: "Added to the end of the message.",
      },
    ],
  },
};
/**
 * How many images / videos one post can carry, per network — each network's
 * own limit (Facebook / Instagram carousels 10, X 4, LinkedIn 20, Pinterest
 * carousel pins 5). A post type can lower it (a Reel, Story or Short is one
 * file). Networks not listed take one.
 *
 * ⚠️ The publish API (POST creatives/publish) still takes ONE file: checked
 * 2026-12-17, `image_url` / `video_url` must each be a single URL and it has
 * no list field (image_urls, media, images, carousel… are all ignored). Until
 * it does, a post with several files is sent with the list in image_url /
 * video_url and the backend's refusal is shown — see publishComposedPost.
 */
const MAX_MEDIA_BY_NETWORK = {
  facebook: 10,
  instagram: 10,
  twitter: 4,
  linkedin: 20,
  pinterest: 5,
};
export const MAX_MEDIA = 1;

/**
 * The most files a network takes in one post — of the given type, else of
 * every chosen type (the strictest: a Story among them means one file).
 */
export function maxMediaFor(platform, options, type) {
  const types = type ? [type] : postTypesOf(platform, options);
  if (types.some((t) => t?.vertical)) return 1; // Reel, Story, Short: one file.
  return MAX_MEDIA_BY_NETWORK[platform] ?? MAX_MEDIA;
}

/** The order networks appear in the picker. */
export const COMPOSER_ORDER = [
  "facebook",
  "instagram",
  "twitter",
  "linkedin",
  "tiktok",
  "youtube",
  "pinterest",
  "threads",
  // "reddit" — coming soon (waiting on Reddit's API approval)
  "bluesky",
  "telegram",
  "discord",
];

/** Networks the composer can post to right now (LinkedIn waits on approval). */
export const isComposable = (platform) =>
  !!COMPOSER_PLATFORMS[platform] && COMPOSER_PLATFORMS[platform].enabled !== false;

/**
 * Every post type chosen for a network, in the network's own order. Unlike
 * Metricool (one type per network), several can be chosen — a Post and a
 * Story of the same thing — and each is published on its own. Kept in the
 * network's options as `post_types`; an older single `post_type` still
 * counts. The first (default) type when nothing is chosen; [] for a network
 * with no types.
 *
 * @param {string} platform
 * @param {object} [options] That network's options.
 * @returns {object[]} Some of COMPOSER_PLATFORMS[platform].types.
 */
export function postTypesOf(platform, options) {
  const types = COMPOSER_PLATFORMS[platform]?.types;
  if (!types?.length) return [];
  const ids = Array.isArray(options?.post_types) && options.post_types.length
    ? options.post_types
    : options?.post_type
      ? [options.post_type]
      : [];
  const chosen = types.filter((t) => ids.includes(t.id));
  return chosen.length ? chosen : [types[0]];
}

/**
 * ONE post type: the `post_type` a single publish carries, else the first
 * chosen. Null for a network with no types.
 *
 * @param {string} platform
 * @param {object} [options] That network's options.
 * @returns {object|null} One of COMPOSER_PLATFORMS[platform].types.
 */
export function postTypeOf(platform, options) {
  const types = COMPOSER_PLATFORMS[platform]?.types;
  if (!types?.length) return null;
  return types.find((t) => t.id === options?.post_type) || postTypesOf(platform, options)[0];
}

/** The first line of the text — the default title wherever a network has one. */
export const firstLine = (text = "") => text.trim().split("\n")[0]?.trim() || "";

/**
 * Everything stopping this post going out, per network.
 *
 * @param {object} post
 * @param {string} post.text  The shared (template) text.
 * @param {(platform: string) => string} [post.textFor]  A network's own text
 *   when it has been edited separately; defaults to the shared text.
 * @param {{type: "image"|"video"}|null} post.media
 * @param {string[]} post.platforms
 * @returns {Array<{platform: string, message: string, action?: string}>}
 *   `action` is what fixes it — the composer puts a button on the line, as
 *   Metricool does ("Add media", "Go to setting"):
 *     "text"      write in the editor
 *     "media"     add an image or video
 *     "video"     add a video
 *     "settings"  open that network's settings
 *     "manage"    remove files (too many for the network)
 */
export function validatePost({ text: shared, textFor, media, mediaCount = media ? 1 : 0, platforms, options = {} }) {
  const problems = [];
  if (!platforms.length) {
    problems.push({ platform: null, message: "Pick at least one account to post to." });
    return problems;
  }
  const push = (platform, message, action) => problems.push({ platform, message, action });

  for (const platform of platforms) {
    const rules = COMPOSER_PLATFORMS[platform];
    if (!rules) continue;
    const text = textFor ? textFor(platform) : shared;
    const trimmed = text.trim();
    if (text.length > rules.maxChars)
      push(
        platform,
        `Text is ${(text.length - rules.maxChars).toLocaleString()} characters over the ${rules.maxChars.toLocaleString()} limit.`,
        "text",
      );
    for (const f of rules.fields || [])
      if (f.required && !String(options[platform]?.[f.key] ?? "").trim())
        push(platform, `Choose a ${f.label.toLowerCase()} in ${rules.label} settings.`, "settings");

    // Each chosen type is its own post, with its own media rule. Its messages
    // say which type they're about ("Reel → Add at least 1 video.") — always
    // when several are chosen, else only for a type that isn't the default.
    const chosen = postTypesOf(platform, options[platform]);
    for (const type of chosen.length ? chosen : [null]) {
      const mediaRule = type?.media || rules.media;
      const prefix = type && (chosen.length > 1 || type !== rules.types[0]) ? `${type.label} → ` : "";
      // Networks that insist on media already say so below, more usefully.
      if (!trimmed && !media && mediaRule === "optional")
        push(platform, `${prefix}Add some text or an image or video.`, "text");
      if (mediaRule === "required" && !media) push(platform, `${prefix}Add at least 1 image or video.`, "media");
      if (mediaRule === "video" && media?.type !== "video")
        push(platform, prefix ? `${prefix}Add at least 1 video.` : "Add a video — this network only posts video.", "video");
      const max = maxMediaFor(platform, options[platform], type);
      if (mediaCount > max)
        push(
          platform,
          `${prefix}${rules.label} takes up to ${max} ${max === 1 ? "image or video" : "images or videos"} — you have ${mediaCount}.`,
          "manage",
        );
    }
  }
  return problems;
}

/**
 * Publish the composed post to ONE network. Throws the platform's own error.
 *
 * @param {string} platform
 * @param {object} post
 * @param {string} post.text
 * @param {Array<{url: string, type: "image"|"video"}>|{url: string, type: string}|null} post.media
 *   already hosted, in posting order — one file or several
 * @param {object} post.options  this network's extra fields (title, link, …)
 * @param {number|string} post.brandId
 * @returns {Promise<{message?: string}>} A message when the outcome isn't a plain "posted".
 */
export async function publishComposedPost(platform, { text, media, options = {}, brandId }) {
  const caption = text.trim();
  const files = [].concat(media || []).filter((m) => m?.url);
  const urlsOf = (type) => files.filter((m) => m.type === type).map((m) => m.url);
  const images = urlsOf("image");
  const videos = urlsOf("video");
  // One file: the API's own fields, image_url or video_url.
  // Several: the full list goes in those same fields, plus `media` with each
  // file's type and order. The API takes one file today and refuses a list
  // ("The image url field must be a valid URL.") — that refusal is what the
  // user sees, rather than a post that silently drops every file but the first.
  const one = (list) => (list.length > 1 ? list : list[0]);
  const mediaArgs = {
    ...(images.length ? { image_url: one(images) } : {}),
    ...(videos.length ? { video_url: one(videos) } : {}),
    ...(files.length > 1 ? { media: files.map(({ url, type }) => ({ url, type })) } : {}),
  };
  const title = (max) => (options.title?.trim() || firstLine(caption)).slice(0, max);
  // post / reel / story (Facebook, Instagram) · video / short (YouTube).
  const post_type = postTypeOf(platform, options)?.id;

  switch (platform) {
    case "facebook":
      await publishToFacebook({
        brand_id: brandId,
        caption,
        // A link preview only exists on a feed post.
        link: post_type === "post" ? options.link?.trim() || undefined : undefined,
        post_type,
        ...mediaArgs,
      });
      return {};
    case "instagram":
      await publishToInstagram({ brand_id: brandId, caption, post_type, ...mediaArgs });
      return {};
    case "twitter":
      await publishToTwitter({ brand_id: brandId, text: caption, ...mediaArgs });
      return {};
    case "linkedin":
      await publishToLinkedIn({ brand_id: brandId, text: caption, ...mediaArgs });
      return {};
    case "tiktok": {
      const res = await publishToTikTok({
        brand_id: brandId,
        title: title(90),
        description: caption,
        privacy_level: options.privacy_level || undefined,
        ...mediaArgs,
      });
      // With video.upload only, TikTok keeps it as a draft for the creator.
      return res?.draft_only ? { message: "Sent to your TikTok drafts" } : {};
    }
    case "youtube":
      await publishToYouTube({
        brand_id: brandId,
        title: title(100) || "Untitled",
        description: caption,
        privacyStatus: options.privacy || "public",
        post_type,
        ...mediaArgs,
      });
      return {};
    case "pinterest":
      await publishToPinterest({
        brand_id: brandId,
        board_id: options.board_id?.trim() || undefined,
        title: title(100),
        description: caption,
        link: options.link?.trim() || undefined,
        ...mediaArgs,
      });
      return {};
    case "threads":
    case "bluesky":
    case "telegram":
    case "discord":
      await publishToPlatform(platform, {
        brand_id: brandId,
        text: caption,
        link: options.link?.trim() || undefined,
        ...mediaArgs,
      });
      return {};
    case "reddit": {
      const res = await publishToPlatform("reddit", {
        brand_id: brandId,
        text: caption,
        title: title(300) || "New post",
        subreddit: options.subreddit?.trim() || undefined,
        link: options.link?.trim() || undefined,
        ...mediaArgs,
      });
      return res?.raw?.url ? { message: "Posted to Reddit" } : {};
    }
    default:
      throw new Error(`Posting to ${platform} isn't available yet.`);
  }
}
