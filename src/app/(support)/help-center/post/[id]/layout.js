/**
 * Metadata for one help center article.
 *
 * The article is fetched in the browser, so a crawler would see an empty page —
 * it gets a generic title and is kept out of the index rather than offering
 * search engines a page with no readable text. Once the API can be read on the
 * server, this can fetch the article's own title and summary.
 */

import { pageMetadata } from "@/(lib)/site";

export async function generateMetadata({ params }) {
  const { id } = await params;
  return pageMetadata({
    title: "Help article",
    description: "A Creative Klux help center article.",
    path: `/help-center/post/${id}`,
    index: false,
  });
}

export default function HelpPostLayout({ children }) {
  return children;
}
