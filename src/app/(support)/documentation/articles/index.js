/**
 * Every documentation article, in one list.
 *
 * Articles are grouped into files by subject; this is the only place that knows
 * about all of them. docsNav.js builds the sidebar, the search index and the
 * previous/next order from here, so adding an article means two edits: write it
 * in its subject file, then reference its slug in docsNav.js.
 */

import {
  BRAND_KITS,
  FINDING_YOUR_WAY,
  QUICK_START,
  WELCOME,
} from "./gettingStarted";
import { STUDIO_ARTICLES } from "./studios";
import { PUBLISH_ARTICLES } from "./publish";
import { MEASURE_ARTICLES } from "./measure";
import { ACCOUNT_ARTICLES } from "./account";

export const DOC_ARTICLES = [
  WELCOME,
  QUICK_START,
  BRAND_KITS,
  FINDING_YOUR_WAY,
  ...STUDIO_ARTICLES,
  ...PUBLISH_ARTICLES,
  ...MEASURE_ARTICLES,
  ...ACCOUNT_ARTICLES,
];

/** Slug → article, so a route can resolve its page in one lookup. */
export const DOC_ARTICLES_BY_SLUG = DOC_ARTICLES.reduce((map, article) => {
  map[article.slug] = article;
  return map;
}, {});
