/**
 * Make — Creative Studio, Product Studio, Magic Studio and the Gallery.
 *
 * Every article is `{ slug, title, description, blocks }`; the block vocabulary
 * is documented in (components)/docs/DocsBlocks.jsx. Copy only.
 *
 * ⚠️ COPY REVIEW NEEDED — written against the code as it stands:
 *   • Creative Studio: /creatives, /studio/instant, /studio/ai-chat-page,
 *     /studio/create-from-url, /studio/select and studio/forms/*.jsx
 *   • Product Studio: (components)/product-studio and its template files
 *   • Magic Studio: magic-studio/magicTools.js and magicStudioConfigs.jsx
 *   • Gallery: /gallery
 * Credits wording follows the on-screen notes; no plan gating was found in
 * these areas.
 */

export const CREATIVE_STUDIO = {
  slug: "studios/creative-studio",
  title: "Creative Studio",
  description: "Make ads, social posts and designs — by chatting, from your website, or from a form.",
  blocks: [
    {
      type: "p",
      text: "Creative Studio is where most designs are made. There are three ways in; they all use your active [brand kit](/documentation/getting-started/brand-kits), and they all end up in **My Creations**.",
    },
    {
      type: "table",
      head: ["Way in", "You give it", "Best when"],
      rows: [
        ["**Chat to Create**", "A description, in your own words", "You know what you want and would rather say it than fill in a form."],
        ["**From Website**", "Your website's address", "You want ads or posts quickly, using the pictures and details already on your site."],
        ["**Start from Scratch**", "A form for one kind of design", "You want a specific thing — a logo, a flyer, a video ad — and full control over it."],
      ],
    },
    { type: "h2", text: "Chat to Create" },
    {
      type: "p",
      text: "Type what you want into the prompt box and send it. A chat opens with the design on the right; keep talking to change it. The tabs above the box help you start: **Import Site** reads a website, and **Brand Kit** fills the prompt in from your active brand. You can attach an image or speak instead of typing.",
    },
    {
      type: "p",
      text: "Under the box are **Templates** to start from, **Recent Saved Designs** and your **Chat History**.",
    },
    { type: "h2", text: "From Website" },
    {
      type: "steps",
      items: [
        { title: "Paste your website's address" },
        {
          title: "Choose Create Ads or Create Content",
          text: "Ads are built to sell; content is built for your feed.",
        },
        {
          title: "Check the details it found",
          text: "Your brand or post details, filled in from the site. Change anything that is wrong.",
        },
        {
          title: "Size, goals and audience",
          text: "Pick the size, a visual style (Minimal, Bold, Elegant, Playful, Corporate, Modern, Neon or Pastel), who it is for, and the **Number of versions**.",
        },
        {
          title: "Select images",
          text: "Pick **3 to 5** images to build from, then generate.",
        },
      ],
    },
    { type: "h2", text: "Start from Scratch" },
    {
      type: "p",
      text: "Choose what you are making, then fill in its form — usually three short steps such as brand details, size and audience, and the images to use.",
    },
    {
      type: "table",
      head: ["Kind", "What you can make"],
      rows: [
        ["**Ads Creative**", "Image ads and video ads."],
        ["**Social Creative**", "Image posts and video posts."],
        [
          "**Designer Creative**",
          "Logos & brand identity, business cards, banners (print & digital), flyers, brochures, posters, infographics, presentation decks, packaging mockups and digital business cards.",
        ],
      ],
    },
    { type: "h2", text: "Number of versions" },
    {
      type: "p",
      text: "From Website and every Start from Scratch form have a **Number of versions** slider on the size and settings step — anywhere from 1 to 30, 5 by default. Designs are made 4 at a time, so the first ones appear while the rest are still being made.",
    },
    {
      type: "callout",
      tone: "note",
      text: "Image ads, social image posts, video ads and From Website need at least **3 images** to work from. If you have picked fewer, the button tells you how many more you need.",
    },
    { type: "h2", text: "Saving your designs" },
    {
      type: "p",
      text: "Only designs you save are kept. Tick the ones you want and press **Save**. Each design can also be downloaded or turned into an ad straight from the results.",
    },
    { type: "h2", text: "My Creations" },
    {
      type: "p",
      text: "**Creative Studio** in the sidebar opens My Creations — everything you have saved. Filter by **Ads**, **Social**, **Design** or **★ Favorites**, or search.",
    },
    {
      type: "list",
      items: [
        "**Edit with Ai** opens the design in the editor.",
        "**Edit copy** changes the wording — name, headline, tagline, body and call to action.",
        "**Publish**, **Download** and **Copy Text** do what they say.",
        "Select several designs to email them to a client, save them to Drive or the Gallery, download or delete them together.",
      ],
    },
  ],
};

export const PRODUCT_STUDIO = {
  slug: "studios/product-studio",
  title: "Product Studio",
  description: "Turn a product photo into clean shots, staged scenes, posters, prints and videos.",
  blocks: [
    {
      type: "p",
      text: "Product Studio starts from a photo of your product and makes something you can sell with. Pick a tool, add your product image, and choose a template or describe what you want.",
    },
    { type: "h2", text: "The tools" },
    {
      type: "table",
      head: ["Tool", "What it does"],
      rows: [
        ["**Edit a photo**", "Change or retouch a product photo."],
        ["**Instant Backdrop**", "Remove the background or put the product on a new one."],
        ["**Batch**", "Edit many images at once."],
        ["**Virtual Model**", "Show the product worn or held by a model."],
        ["**Product Staging**", "Place the product in a styled set."],
        ["**Ghost Mannequin**", "Clothing shot as if on an invisible mannequin."],
        ["**Product Beautifier**", "Clean up and polish the product itself."],
        ["**Flat lay**", "A top-down arrangement."],
        ["**Reshaping**", "Your product, rebuilt into a real e-commerce scene — a bathroom, a kitchen and so on."],
        ["**Product Poster**", "Your product, as a finished ad poster."],
        ["**AI POD**", "Your artwork, printed onto the product."],
        ["**Product Video**", "A short video of your product."],
      ],
    },
    { type: "h2", text: "Templates, references and Exact or Similar" },
    {
      type: "p",
      text: "**Reshaping**, **Product Poster** and **AI POD** each have a shelf of templates — scenes, poster styles or patterns — filtered by tabs along the top. Pick one, or describe what you want.",
    },
    {
      type: "list",
      items: [
        "Reshaping takes an optional **Scene Reference** image to copy a setting from.",
        "AI POD takes an optional **Reference Pattern** image.",
        "Product Poster and AI POD have an **Exact / Similar** switch: Exact keeps close to the template, Similar uses it as a starting point.",
      ],
    },
    { type: "h2", text: "Quality and size" },
    {
      type: "table",
      head: ["Quality", "Credits"],
      rows: [
        ["**Premium** (Ultra, 4K)", "Uses the most credits"],
        ["**Advanced**", "Uses more credits"],
        ["**Standard**", "Uses the fewest credits"],
      ],
    },
    {
      type: "p",
      text: "Sizes run from **Original** through portrait (9:16, 3:4, 2:3), **Square** and landscape (3:2, 4:3, 16:9).",
    },
    { type: "h2", text: "Product Video" },
    {
      type: "p",
      text: "Add up to **4** product photos, choose a template or describe the video (optional), and pick Square, Portrait (9:16) or Landscape (16:9). Generating videos uses AI credits — see [plans and tokens](/documentation/account/plans-and-tokens).",
    },
    { type: "h2", text: "What you can do with a result" },
    {
      type: "p",
      text: "A result's menu lets you change something about it, try other angles, turn it into a video, compare it, publish it as a social post or ad, email it to a client, download it, copy its link, or save it to the Gallery or Drive.",
    },
  ],
};

export const MAGIC_STUDIO = {
  slug: "studios/magic-studio",
  title: "Magic Studio",
  description: "Fourteen single-purpose AI tools for images, video, voice and text.",
  blocks: [
    {
      type: "p",
      text: "Magic Studio is a set of AI tools that each do one thing. Pick a tool from the panel on the left; your past results sit above and the prompt box below.",
    },
    { type: "h2", text: "The tools" },
    { type: "h3", text: "Images and design" },
    {
      type: "table",
      head: ["Tool", "What it does"],
      rows: [
        ["**Stock Image**", "On-brand images with no particular channel in mind."],
        ["**Social Design**", "Feed-native designs built to be scrolled, stopped on and shared."],
        ["**Ads Design**", "Ad creatives built to sell."],
        ["**Image to Variations**", "Spin one image into fresh styled variations."],
        ["**Persona-based Generator**", "Content tuned to a target persona."],
      ],
    },
    { type: "h3", text: "Video" },
    {
      type: "table",
      head: ["Tool", "What it does"],
      rows: [
        ["**Text to Video**", "Short-form video from a text prompt."],
        ["**Image to Video**", "Bring a still image to life as a short clip."],
        ["**Script to Voiceover to Video**", "Turn a script into a narrated video."],
        ["**Digital Human Video**", "Make a portrait speak your script."],
        ["**Video Background Remover**", "Cut the background out of a clip — no green screen needed."],
        ["**Video Enhancer**", "Upscale and clean up a clip."],
        ["**Video Effects**", "Apply a ready-made motion effect to an image."],
      ],
    },
    { type: "h3", text: "Voice and text" },
    {
      type: "table",
      head: ["Tool", "What it does"],
      rows: [
        ["**Audio to Text**", "Transcribe speech into clean text."],
        ["**Text to Audio**", "Turn text into natural speech."],
      ],
    },
    { type: "h2", text: "Settings" },
    {
      type: "list",
      items: [
        "Image tools let you choose a **Purpose** (Ads, Social or General), colours, a style and how many **Variations** to make — up to 30.",
        "Video tools add the motion, **Resolution** (480p up to 2K), **Duration** and whether there is **Sound**.",
        "Voice tools add a voice and a language.",
      ],
    },
    {
      type: "callout",
      tone: "note",
      text: "Video takes a few minutes. You can hide a tile that is still working — the result still arrives — or put its prompt back in the box to change it.",
    },
    { type: "h2", text: "What you can do with a result" },
    {
      type: "p",
      text: "Each result's **⋯** menu can publish it, email it to a client, download it, copy its link, save it to the Gallery or Drive, or delete it. Image results also have **Generate video**, which opens Image to Video with that image, and **Compare**.",
    },
    { type: "h2", text: "Comparing a result" },
    {
      type: "p",
      text: "**Compare** opens [Creative Comparison](/documentation/measure/ad-intelligence#creative-comparison) with your image already in place as Creative A. Add the one you want to test it against as Creative B.",
    },
  ],
};

export const GALLERY = {
  slug: "studios/gallery",
  title: "Gallery",
  description: "All your images, videos, audio and documents — plus free stock to add to them.",
  blocks: [
    {
      type: "p",
      text: "**Gallery**, in the menu under your name, keeps all your media in one place, in four tabs: **Images**, **Videos**, **Audio** and **Docs**. Anything you **Save to gallery** from a studio lands here.",
    },
    { type: "h2", text: "Uploading" },
    {
      type: "p",
      text: "Press **Upload**, or drag files onto the page. You can also add a file by its web address.",
    },
    {
      type: "table",
      head: ["Type", "Largest file"],
      rows: [
        ["Image", "5 MB"],
        ["Video", "50 MB"],
        ["Audio", "10 MB"],
        ["Document", "5 MB"],
      ],
    },
    { type: "h2", text: "Free stock" },
    {
      type: "p",
      text: "**Search stock** searches millions of free stock images and videos. Press **Save to gallery** on any you want to keep, then **Back to gallery**.",
    },
    { type: "h2", text: "Managing files" },
    {
      type: "p",
      text: "Each file's menu has **Download**, **Copy link** and **Delete**. Select several to act on them together.",
    },
  ],
};

export const STUDIO_ARTICLES = [CREATIVE_STUDIO, PRODUCT_STUDIO, MAGIC_STUDIO, GALLERY];
