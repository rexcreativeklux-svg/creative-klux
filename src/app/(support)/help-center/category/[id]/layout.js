/**
 * Metadata for one help center category.
 *
 * The category and its list are fetched in the browser, so a crawler would see
 * an empty page — it gets a generic title and is kept out of the index. Once
 * the API can be read on the server, this can fetch the category's name.
 */

import { pageMetadata } from "@/(lib)/site";

export async function generateMetadata({ params }) {
  const { id } = await params;
  return pageMetadata({
    title: "Help center category",
    description: "Browse Creative Klux help articles by category.",
    path: `/help-center/category/${id}`,
    index: false,
  });
}

export default function HelpCategoryLayout({ children }) {
  return children;
}
