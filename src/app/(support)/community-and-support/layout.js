/**
 * Metadata for /community-and-support.
 *
 * A layout because the page itself is a client component. The page's copy is
 * static, so it is worth indexing as it stands (it is in sitemap.js).
 */

import { pageMetadata } from "@/(lib)/site";
import { FAQ_ITEMS } from "./communityContent";

export const metadata = pageMetadata({
  title: "Community & Support",
  description:
    "Get help with Creative Klux — watch the video tutorials, search the help center, ask the community, or message the support team directly.",
  path: "/community-and-support",
});

/**
 * The page already answers these questions in its accordion, so declaring them
 * as an FAQPage is the same content in the form search engines can quote.
 */
const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

export default function CommunityAndSupportLayout({ children }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      {children}
    </>
  );
}
