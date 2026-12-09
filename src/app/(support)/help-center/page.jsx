/**
 * /help-center — the server half of the article index.
 *
 * Owns the metadata and structured data; HelpCenterView beside it owns the
 * screen. The SearchAction is what lets a search engine offer a search box
 * straight into the page — `?q=` is the parameter it already reads.
 */

import HelpCenterView from "./HelpCenterView";
import { SITE, pageMetadata } from "@/(lib)/site";

const DESCRIPTION =
  "Search Creative Klux help articles — brand kits, designs, product shots, social posts, ads, billing and account questions.";

export const metadata = pageMetadata({
  title: "Help center",
  description: DESCRIPTION,
  path: "/help-center",
});

const collectionJsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "Creative Klux help center",
  description: DESCRIPTION,
  url: `${SITE.url}/help-center`,
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE.url}/help-center?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

export default function HelpCenterPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
      <HelpCenterView />
    </>
  );
}
