import { SITE } from "@/(lib)/site";
import { DOC_ARTICLES } from "./(support)/documentation/articles";
import { docPath } from "./(support)/documentation/docsNav";

// /sitemap.xml — only the indexable public pages. Everything else is behind
// sign-in and noindexed (see app/layout.js). Add a page here when it opts into
// indexing via pageMetadata().
const PUBLIC_PAGES = [
  { path: "/register", priority: 1, changeFrequency: "monthly" },
  { path: "/login", priority: 0.8, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/community-and-support", priority: 0.5, changeFrequency: "monthly" },
  { path: "/documentation", priority: 0.6, changeFrequency: "weekly" },
  { path: "/help-center", priority: 0.5, changeFrequency: "weekly" },
  // Every documentation article — built from the articles list, so a new one
  // is listed the moment it is written.
  ...DOC_ARTICLES.map((article) => ({
    path: docPath(article.slug),
    priority: 0.5,
    changeFrequency: "monthly",
  })),
];

export default function sitemap() {
  return PUBLIC_PAGES.map(({ path, ...rest }) => ({
    url: `${SITE.url}${path}`,
    ...rest,
  }));
}
