/**
 * /documentation — the server half of the docs home.
 *
 * Deliberately not "use client": this file exists so the route can export
 * `metadata` and emit structured data. The interactive page is DocsHomeView.
 */

import DocsHomeView from "./DocsHomeView";
import { DOC_SECTIONS, docPath } from "./docsNav";
import { SITE, pageMetadata } from "@/(lib)/site";

const TITLE = "Creative Klux documentation";
const DESCRIPTION =
  "Step-by-step guides for Creative Klux — set up a brand kit, make ad creatives and product shots, publish to social, run ads and let Ad Intelligence watch them.";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/documentation",
});

/**
 * An ItemList of every article, so the docs home can surface as a set of guides
 * rather than one opaque page. Built from the nav, so it never falls behind it.
 */
const articleListJsonLd = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: TITLE,
  description: DESCRIPTION,
  itemListElement: DOC_SECTIONS.flatMap((section) => section.groups)
    .flatMap((group) => group.items)
    .map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: entry.title,
      url: `${SITE.url}${docPath(entry.slug)}`,
    })),
};

export default function DocumentationHomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleListJsonLd) }}
      />
      <DocsHomeView />
    </>
  );
}
