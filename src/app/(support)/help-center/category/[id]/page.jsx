"use client";

/**
 * Help Center — one category: what it covers on the left, its articles on the
 * right, with a search that stays inside this category. Same screen as the
 * Woxelo help center (weviy: help-center/category/[id]/page.jsx).
 *
 * Back falls back to the index when there is no history to return to.
 */

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ChevronRight, FileText, Info } from "lucide-react";
import SupportPageShell, {
  SUPPORT_CONTAINER,
} from "@/app/(components)/support/SupportPageShell";
import {
  CategoryIcon,
  HelpLoadError,
  HelpSearchBar,
  categoryLabel,
  getMonthsAgo,
} from "../../helpCenterUI";
import { useHelpCenterData } from "../../useHelpCenterData";

function SkeletonPost() {
  return (
    <div className="flex animate-pulse items-center gap-4 border-b border-gray-100 px-5 py-4">
      <div className="h-8 w-8 shrink-0 rounded-lg bg-gray-200" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-3/4 rounded bg-gray-200" />
        <div className="h-3 w-1/3 rounded bg-gray-200" />
      </div>
    </div>
  );
}

export default function HelpCategoryPage() {
  const params = useParams();
  const categoryId = params?.id;

  const { posts: allPosts, categories, loading, error } = useHelpCenterData();
  const [search, setSearch] = useState("");

  const category = useMemo(
    () => categories.find((c) => String(c.id) === String(categoryId)),
    [categories, categoryId],
  );

  const categoryPosts = useMemo(
    () => allPosts.filter((p) => String(p.category_id) === String(categoryId)),
    [allPosts, categoryId],
  );

  // Search stays scoped to this category — the index page searches everything.
  const filteredPosts = useMemo(() => {
    if (!search.trim()) return categoryPosts;
    const q = search.toLowerCase();
    return categoryPosts.filter(
      (p) =>
        p.title?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.tags?.toLowerCase().includes(q),
    );
  }, [categoryPosts, search]);

  const displayName = categoryLabel(category);

  return (
    <SupportPageShell backFallbackHref="/help-center">
      {/* ── Hero ── */}
      <section className={`${SUPPORT_CONTAINER} pt-10 sm:pt-14`}>
        <Link
          href="/help-center"
          className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1447e6] transition-colors hover:bg-blue-100"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#1447e6]" />
          Help Center
        </Link>

        <h1 className="mt-6 max-w-2xl text-3xl font-extrabold leading-[1.1] tracking-tight text-gray-900 sm:text-4xl">
          {loading ? "Loading…" : displayName}
        </h1>

        <p className="mt-4 text-xs text-gray-400">
          {categoryPosts.length} article{categoryPosts.length !== 1 ? "s" : ""}
          {category?.latest_updated_at
            ? ` · last update ${getMonthsAgo(category.latest_updated_at)}`
            : ""}
        </p>

        <HelpSearchBar value={search} onChange={setSearch} className="mt-7 max-w-lg" />
      </section>

      {error && (
        <div className={`${SUPPORT_CONTAINER} mt-8`}>
          <HelpLoadError message={error} />
        </div>
      )}

      {/* ── About the category + its articles ── */}
      <section className={`${SUPPORT_CONTAINER} mt-10`}>
        <div className="flex flex-col gap-5 lg:flex-row">
          {/* Left: what this category covers */}
          <aside className="w-full shrink-0 lg:w-72">
            <div className="rounded-xl border border-gray-200 bg-surface p-6">
              {loading ? (
                <div className="animate-pulse space-y-3">
                  <div className="h-12 w-12 rounded-lg bg-gray-200" />
                  <div className="h-4 w-32 rounded bg-gray-200" />
                  <div className="h-3 w-full rounded bg-gray-200" />
                </div>
              ) : (
                <>
                  <CategoryIcon name={displayName} icon={category?.icon} />
                  <h2 className="mt-4 text-base font-bold text-gray-900">{displayName}</h2>

                  {/* Only the server's own description — nothing invented when
                      the category has none. */}
                  {category?.description && (
                    <div className="mt-4 flex items-start gap-2 border-t border-gray-100 pt-4">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
                      <p className="text-[11px] leading-relaxed text-gray-500">
                        {category.description}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </aside>

          {/* Right: the articles */}
          <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-gray-200 bg-surface">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => <SkeletonPost key={i} />)
            ) : filteredPosts.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400">
                  <FileText className="h-5 w-5" strokeWidth={1.5} />
                </span>
                <p className="text-sm text-gray-400">
                  {search ? "No articles match that search." : "No articles in this area yet."}
                </p>
              </div>
            ) : (
              filteredPosts.map((post, idx) => (
                <Link
                  key={post.id}
                  href={`/help-center/post/${post.id}`}
                  className={`group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-blue-50/40 ${
                    idx < filteredPosts.length - 1 ? "border-b border-gray-100" : ""
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1447e6]">
                    <FileText className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-gray-900 transition-colors group-hover:text-[#1447e6]">
                      {post.title}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-gray-400">
                      Last update {getMonthsAgo(post.updated_at)}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-500" />
                </Link>
              ))
            )}
          </div>
        </div>
      </section>
    </SupportPageShell>
  );
}
