"use client";

/**
 * HistoryPager — the bottom of a paginated history list.
 *
 * Studio histories come 20 at a time, newest first (backend Dec 23 2026). This
 * sits right under the grid: when it scrolls into view the next page loads by
 * itself (same IntersectionObserver hook as the gallery), and a "Load more"
 * button stays as the fallback for a scroller the observer can't see.
 *
 * Renders nothing when there is no `pager` or nothing left to load, so a
 * surface that doesn't page simply doesn't pass one.
 *
 * @param {object} props
 * @param {{ hasMore: boolean, loadingMore: boolean, loadMore: () => void, total: (number|null) }} [props.pager]
 *   From useMagicHistory / useProductHistory (or anything shaped the same).
 * @param {boolean} [props.compact] Smaller text and padding, for side panels.
 */
import { Loader2 } from "lucide-react";
import useInfiniteScroll from "./gallery/useInfiniteScroll";

export default function HistoryPager({ pager, compact = false }) {
  const hasMore = !!pager?.hasMore;
  const loadingMore = !!pager?.loadingMore;

  const sentinelRef = useInfiniteScroll({
    onLoadMore: () => pager?.loadMore?.(),
    hasMore,
    loading: loadingMore,
  });

  if (!pager || !hasMore) return null;

  return (
    <div
      ref={sentinelRef}
      className={`flex justify-center ${compact ? "py-3" : "py-6"}`}
    >
      {loadingMore ? (
        <span
          className={`inline-flex items-center gap-2 text-gray-500 ${compact ? "text-[11px]" : "text-sm"}`}
        >
          <Loader2 className={`${compact ? "h-3.5 w-3.5" : "h-4 w-4"} animate-spin text-blue-600`} />
          Loading more…
        </span>
      ) : (
        <button
          type="button"
          onClick={() => pager.loadMore()}
          className={`cursor-pointer rounded-full border border-gray-200 bg-white font-medium text-gray-700 transition hover:border-blue-600 hover:text-blue-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${
            compact ? "px-3 py-1.5 text-[11px]" : "px-5 py-2 text-sm"
          }`}
        >
          Load more
        </button>
      )}
    </div>
  );
}
