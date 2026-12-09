"use client";

/**
 * One documentation article — the client half of the route.
 *
 * A catch-all route because slugs are two segments — `studios/magic-studio` —
 * which keeps URLs readable and lets the section be inferred from the address.
 *
 * The view is thin on purpose: look the article up, hand its blocks to
 * DocsBlocks, and let DocsShell draw everything around it. page.jsx beside it
 * owns the metadata, the structured data and the 404.
 */

import { useMemo } from "react";
import DocsShell from "@/app/(components)/docs/DocsShell";
import DocsBlocks, { collectHeadings } from "@/app/(components)/docs/DocsBlocks";
import DocsPager from "@/app/(components)/docs/DocsPager";
import DocsFeedback from "@/app/(components)/docs/DocsFeedback";
import { getAdjacentArticles, getArticle, getSectionForSlug } from "../docsNav";

export default function DocsArticleView({ slug }) {
  const article = getArticle(slug);
  const section = getSectionForSlug(slug);
  const headings = useMemo(() => collectHeadings(article?.blocks), [article]);
  const { previous, next } = getAdjacentArticles(slug);

  if (!article) return null;

  return (
    <DocsShell activeSectionKey={section.key} activeSlug={slug} headings={headings}>
      <article className="max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#1447e6]">
          {section.label}
        </p>

        <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-gray-900 sm:text-4xl">
          {article.title}
        </h1>

        <p className="mt-3 text-base leading-7 text-gray-500">{article.description}</p>

        <div className="mt-10">
          <DocsBlocks blocks={article.blocks} />
        </div>

        <DocsFeedback slug={slug} title={article.title} />
        <DocsPager previous={previous} next={next} />
      </article>
    </DocsShell>
  );
}
