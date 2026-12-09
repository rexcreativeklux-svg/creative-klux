"use client";

/**
 * Help Center — the article index: search across everything, or drill into a
 * category. Same screen as the Woxelo help center (weviy: HelpCenterView.jsx).
 *
 * Standalone, inside SupportPageShell like /community-and-support: logo home,
 * Back out, no sidebar.
 *
 * Accepts `?q=<term>` so the search box on /community-and-support can hand a
 * query straight over — this page owns the article index, that one just asks.
 *
 * The client half of the route: page.jsx beside it owns the metadata.
 */

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { FileText } from "lucide-react";
import SupportPageShell, {
  SUPPORT_CONTAINER,
} from "@/app/(components)/support/SupportPageShell";
import {
  CategoryIcon,
  HelpLoadError,
  HelpSearchBar,
  categoryLabel,
  getMonthsAgo,
} from "./helpCenterUI";
import { useHelpCenterData } from "./useHelpCenterData";

function CategorySkeleton() {
  return (
    <div className="flex animate-pulse flex-col items-center gap-4 rounded-xl border border-gray-200 bg-surface p-7">
      <div className="h-12 w-12 rounded-lg bg-gray-200" />
      <div className="h-4 w-32 rounded bg-gray-200" />
      <div className="h-3 w-24 rounded bg-gray-200" />
    </div>
  );
}

function HelpCenterContent() {
  const searchParams = useSearchParams();
  const { posts, categories, loading, error } = useHelpCenterData();

  // Seeded from ?q= so an arriving search lands already filtered.
  const [search, setSearch] = useState(() => searchParams.get("q") || "");

  // Search filters across all posts, whatever category they sit in.
  const searchResults = useMemo(() => {
    if (!search.trim()) return [];
    const q = search.toLowerCase();
    return posts.filter(
      (p) =>
        p.title?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.tags?.toLowerCase().includes(q),
    );
  }, [posts, search]);

  return (
    <>
      {/* ── Hero ── */}
      <section className={`${SUPPORT_CONTAINER} pt-10 sm:pt-16`}>
        <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1447e6]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#1447e6]" />
          Help Center
        </span>

        <h1 className="mt-6 max-w-2xl text-4xl font-extrabold leading-[1.1] tracking-tight text-gray-900 sm:text-5xl">
          Good day. How can we help?
        </h1>

        <p className="mt-5 max-w-lg text-sm leading-relaxed text-gray-500">
          Answers for making, publishing and measuring with Creative Klux — start
          with a search, or pick the area you are working in.
        </p>

        <HelpSearchBar value={search} onChange={setSearch} className="mt-7 max-w-lg" />
      </section>

      {error && (
        <div className={`${SUPPORT_CONTAINER} mt-8`}>
          <HelpLoadError message={error} />
        </div>
      )}

      {/* ── Search results ── */}
      {search.trim() ? (
        <section className={`${SUPPORT_CONTAINER} mt-10`}>
          <p className="mb-4 text-xs text-gray-400">
            {/* One string, not text split across JSX lines — the split version
                renders differently on the server and the client (hydration). */}
            {`${searchResults.length} result${searchResults.length !== 1 ? "s" : ""} for “${search}”`}
          </p>

          {searchResults.length === 0 ? (
            <div className="rounded-xl border border-gray-200 py-16 text-center text-sm text-gray-400">
              No articles match that search yet.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-gray-200">
              {searchResults.map((post, idx) => (
                <Link
                  key={post.id}
                  href={`/help-center/post/${post.id}`}
                  className={`group flex items-center gap-4 bg-surface px-5 py-4 transition-colors hover:bg-blue-50/40 ${
                    idx < searchResults.length - 1 ? "border-b border-gray-100" : ""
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
                </Link>
              ))}
            </div>
          )}
        </section>
      ) : (
        /* ── Categories ── */
        <section className={`${SUPPORT_CONTAINER} mt-10`}>
          <h2 className="text-xl font-bold tracking-tight text-gray-900">Browse by area</h2>

          {!loading && categories.length === 0 ? (
            <div className="mt-6 rounded-xl border border-gray-200 py-16 text-center text-sm text-gray-400">
              No help areas published yet.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {loading
                ? Array.from({ length: 3 }).map((_, i) => <CategorySkeleton key={i} />)
                : categories.map((cat) => {
                    const displayName = categoryLabel(cat);
                    const count = cat.posts?.length || 0;

                    return (
                      <Link
                        key={cat.id}
                        href={`/help-center/category/${cat.id}`}
                        className="group flex flex-col items-center gap-3 rounded-xl border border-gray-200 bg-surface p-7 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                      >
                        <CategoryIcon name={displayName} icon={cat.icon} />
                        <div className="mt-1">
                          <h3 className="text-sm font-bold text-gray-900 transition-colors group-hover:text-[#1447e6]">
                            {displayName}
                          </h3>

                          {cat.description && (
                            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-gray-500">
                              {cat.description}
                            </p>
                          )}

                          <p className="mt-2 text-[11px] text-gray-400">
                            {count} article{count !== 1 ? "s" : ""}
                            {cat.latest_updated_at
                              ? ` · last update ${getMonthsAgo(cat.latest_updated_at)}`
                              : ""}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
            </div>
          )}
        </section>
      )}
    </>
  );
}

export default function HelpCenterView() {
  // useSearchParams has to sit under a Suspense boundary.
  return (
    <SupportPageShell backFallbackHref="/community-and-support">
      <Suspense fallback={null}>
        <HelpCenterContent />
      </Suspense>
    </SupportPageShell>
  );
}
