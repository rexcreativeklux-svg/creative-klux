/** @type {import('next').NextConfig} */
const nextConfig = {
  // OAuth client ids are public (they go in the login URL), but these are named
  // without NEXT_PUBLIC_, so inline them for the browser-side oauth helper.
  // Never add secrets here — everything in `env` ships to the client bundle.
  env: {
    TIKTOK_CLIENT_KEY: process.env.TIKTOK_CLIENT_KEY,
    MS_COPILOT_CLIENT_ID: process.env.MS_COPILOT_CLIENT_ID,
  },
  // Old flat URLs → new section URLs (sidebar restructure: Ad Intelligence,
  // Social Content and Ads Content became sections with a secondary sidebar).
  // Kept non-permanent (307) so cached 308s can't bite if routes move again.
  async redirects() {
    return [
      { source: '/ad-performance', destination: '/ad-intelligence/ad-performance', permanent: false },
      { source: '/market-spy', destination: '/ad-intelligence/market-spy', permanent: false },
      { source: '/ad-guard-ai', destination: '/ad-intelligence/ad-guard-ai', permanent: false },
      { source: '/ad-scorer-ai', destination: '/ad-intelligence/ad-scorer-ai', permanent: false },
      { source: '/creative-comparison', destination: '/ad-intelligence/creative-comparison', permanent: false },
      { source: '/social-publishing', destination: '/social-content/publishing', permanent: false },
      { source: '/social-calendar', destination: '/social-content/calendar', permanent: false },
      { source: '/social-analytics', destination: '/social-content/analytics', permanent: false },
      { source: '/ads-publishing', destination: '/ads-content/publishing', permanent: false },
      { source: '/ads-calendar', destination: '/ads-content/calendar', permanent: false },
      { source: '/ads-analytics', destination: '/ads-content/analytics', permanent: false },
      // Team members are per brand now — Brand Settings › Members.
      { source: '/team', destination: '/brand/manage?tab=members', permanent: false },
    ];
  },
  // Public SmartLink pages live at app.creativeklux.com/sl/{slug} (the
  // backend's SMARTLINK_PUBLIC_BASE). The API renders the page, so this only
  // passes /sl/... through to it — page, button clicks (/go/{block}) and email
  // sign-ups (/subscribe). A rewrite, not a redirect, so the address bar stays
  // on app.creativeklux.com; beforeFiles so it wins over any page or not-found.
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/sl/:path*', destination: 'https://api.creativeklux.com/api/sl/:path*' },
      ],
    };
  },
  images: {
    remotePatterns: [
      // Production image CDN
      {
        protocol: 'https',
        hostname: 'images.weviy.com',
      },
      // Your API (for brand logos, etc.)
      {
        protocol: 'https',
        hostname: 'api.weviy.com',
      },
      // Local development (optional but helpful)
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '5000', // adjust if your backend runs on different port
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '5000',
      },
    ],
  },
  // onnxruntime-web (the on-device AI engine) runs ONLY in the browser/worker.
  // Keep its heavy WASM payloads — and any node-only ORT/sharp variants it may
  // reference — out of the serverless function bundle so tracing stays small.
  outputFileTracingExcludes: {
    '*': [
      'node_modules/onnxruntime-web/**',
      'node_modules/onnxruntime-node/**',
      'node_modules/onnxruntime-common/**',
      'node_modules/@img/**',
      'node_modules/sharp/**',
    ],
  },
  // React Compiler — memoize components and hooks automatically.
  //
  // We were already paying for this and collecting nothing: eslint-config-next
  // ships the compiler's own rules, so `set-state-in-effect`, `refs during
  // render` and `preserve-manual-memoization` have been failing lint here all
  // along. Those are not style rules — they are the compiler telling us which
  // code it cannot safely memoize. With the compiler off they were pure cost.
  //
  // It matters most in the design editor, where a drag re-renders every element
  // on the page each frame. Note that the compiler SKIPS any component whose
  // rules it can't satisfy rather than failing the build, so a file that still
  // trips those lint errors silently gets no memoization — which is why they're
  // worth fixing rather than muting.
  reactCompiler: true,
  // Strip console.log / info / debug from production bundles. Hundreds of them
  // print raw API responses (tokens, emails, brand data) into every user's
  // browser console. console.error and console.warn stay — they are how a real
  // failure gets reported. `next dev` is untouched, so debugging still works.
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },
  // Next 16 runs Turbopack by default. An empty config opts in explicitly and
  // silences the "webpack config with no turbopack config" error. The engine
  // imports only `onnxruntime-web` (a browser package) and loads the ORT WASM
  // runtime from the static `/ort/` path — no custom bundler rules are needed,
  // so Turbopack works out of the box here.
  turbopack: {},
};

export default nextConfig;