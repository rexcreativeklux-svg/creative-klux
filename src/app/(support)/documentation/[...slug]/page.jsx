/**
 * /documentation/<section>/<article> — the server half of an article route.
 *
 *   • generateStaticParams — every article is known at build time, so all of
 *     them are prerendered as static HTML. Crawlers get the full text without
 *     running any JavaScript.
 *   • generateMetadata     — per-article title, description and canonical.
 *   • notFound()           — a real 404 for an unknown slug, so a dead link is
 *     not indexed as a soft 200.
 *
 * The reading experience itself is DocsArticleView beside this file.
 */

import { notFound } from "next/navigation";
import DocsArticleView from "./DocsArticleView";
import { getArticle, getSectionForSlug, docPath } from "../docsNav";
import { DOC_ARTICLES } from "../articles";
import { SITE, pageMetadata } from "@/(lib)/site";

/**
 * Closes the route: only slugs generateStaticParams produced are rendered, and
 * anything else gets a real 404. With dynamic params open, an unknown slug would
 * render a "not found" body but still answer 200 — a soft 404.
 */
export const dynamicParams = false;

/** Every article slug, split back into the path segments the route expects. */
export function generateStaticParams() {
  return DOC_ARTICLES.map((article) => ({ slug: article.slug.split("/") }));
}

/** Joins the catch-all segments back into the slug articles are keyed by. */
const slugFrom = (params) =>
  Array.isArray(params?.slug) ? params.slug.join("/") : "";

export async function generateMetadata({ params }) {
  const slug = slugFrom(await params);
  const article = getArticle(slug);

  if (!article) {
    return pageMetadata({
      title: "Page not found",
      description: "This documentation page does not exist.",
      path: docPath(slug),
      index: false,
    });
  }

  return pageMetadata({
    title: `${article.title} — Creative Klux docs`,
    description: article.description,
    path: docPath(slug),
  });
}

export default async function DocumentationArticlePage({ params }) {
  const slug = slugFrom(await params);
  const article = getArticle(slug);

  if (!article) notFound();

  const section = getSectionForSlug(slug);
  const url = `${SITE.url}${docPath(slug)}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: article.title,
      description: article.description,
      url,
      articleSection: section.label,
      publisher: { "@type": "Organization", name: SITE.name, url: SITE.homepage },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE.name, item: SITE.url },
        {
          "@type": "ListItem",
          position: 2,
          name: "Documentation",
          item: `${SITE.url}/documentation`,
        },
        { "@type": "ListItem", position: 3, name: article.title, item: url },
      ],
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <DocsArticleView slug={slug} />
    </>
  );
}
