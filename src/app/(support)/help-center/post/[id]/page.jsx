"use client";

/**
 * Help Center — one article. Same screen as the Woxelo help center
 * (weviy: help-center/post/[id]/page.jsx).
 *
 * The body is server-authored HTML. It is sanitised before rendering (see
 * sanitizeArticleHtml), and because this app does not ship the Tailwind
 * typography plugin, the `[&_tag]` rules below are the only styling those
 * tags get.
 */

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, FileText } from "lucide-react";
import SupportPageShell, {
  SUPPORT_CONTAINER,
} from "@/app/(components)/support/SupportPageShell";
import {
  fetchHelpcenterPostById,
  fetchHelpcenterPosts,
} from "@/(lib)/helpCenterApi";
import { getMonthsAgo, sanitizeArticleHtml } from "../../helpCenterUI";

/** Styling for the article's own HTML — headings, lists, links, images. */
const ARTICLE_BODY = [
  "mx-auto max-w-3xl text-[15px] leading-7 text-gray-700",
  "[&_h1]:mt-10 [&_h1]:mb-5 [&_h1]:text-3xl [&_h1]:font-semibold [&_h1]:text-gray-900",
  "[&_h2]:mt-10 [&_h2]:mb-5 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-gray-900",
  "[&_h3]:mt-8 [&_h3]:mb-4 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-gray-900",
  "[&_p]:mb-6 [&_strong]:text-gray-900",
  "[&_ul]:mb-6 [&_ul]:list-disc [&_ul]:space-y-2.5 [&_ul]:pl-6",
  "[&_ol]:mb-6 [&_ol]:list-decimal [&_ol]:space-y-2.5 [&_ol]:pl-6",
  "[&_a]:font-medium [&_a]:text-[#1447e6] [&_a]:underline",
  "[&_img]:mx-auto [&_img]:my-8 [&_img]:rounded-2xl [&_img]:shadow-sm",
  "[&_blockquote]:border-l-4 [&_blockquote]:border-blue-500 [&_blockquote]:pl-5 [&_blockquote]:italic [&_blockquote]:text-gray-600",
  "[&_code]:rounded [&_code]:bg-gray-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.85em]",
].join(" ");

export default function HelpPostPage() {
  const router = useRouter();
  const params = useParams();
  const postId = params?.id;

  const [post, setPost] = useState(null);
  const [relatedPosts, setRelatedPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!postId) return undefined;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);

      const [postResult, allResult] = await Promise.all([
        fetchHelpcenterPostById(postId),
        fetchHelpcenterPosts(),
      ]);
      if (cancelled) return;

      if (postResult.success && postResult.post) {
        setPost(postResult.post);

        if (allResult.success) {
          setRelatedPosts(
            allResult.posts
              .filter(
                (p) =>
                  String(p.category_id) === String(postResult.post.category_id) &&
                  String(p.id) !== String(postId),
              )
              .slice(0, 6),
          );
        }
      } else {
        const message = postResult.error || "This article could not be found.";
        toast.error("This article could not be loaded", {
          id: `helpcenter-post-${postId}`,
          description: message,
        });
        setError(message);
      }

      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [postId]);

  const bodyHtml = useMemo(() => sanitizeArticleHtml(post?.description), [post]);

  if (error) {
    return (
      <SupportPageShell backFallbackHref="/help-center">
        <section
          className={`${SUPPORT_CONTAINER} flex flex-col items-center gap-4 py-24 text-center`}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
            <FileText className="h-6 w-6" strokeWidth={1.5} />
          </span>
          <p className="text-sm font-medium text-gray-700">{error}</p>
          <button
            type="button"
            onClick={() => router.push("/help-center")}
            className="cursor-pointer rounded-lg bg-[#1447e6] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0f3bbf]"
          >
            Back to Help Center
          </button>
        </section>
      </SupportPageShell>
    );
  }

  if (loading || !post) {
    return (
      <SupportPageShell backFallbackHref="/help-center">
        <section className={`${SUPPORT_CONTAINER} animate-pulse space-y-4 pt-14`}>
          <div className="h-4 w-32 rounded bg-gray-200" />
          <div className="h-10 w-3/4 rounded bg-gray-200" />
          <div className="h-64 w-full rounded-xl bg-gray-200" />
        </section>
      </SupportPageShell>
    );
  }

  const tags = post.tags
    ? post.tags
        .split(",")
        .map((t) => t.trim().replace(/^#/, ""))
        .filter(Boolean)
    : [];

  return (
    <SupportPageShell backFallbackHref="/help-center">
      {/* ── Article header ── */}
      <section className={`${SUPPORT_CONTAINER} pt-10 sm:pt-14`}>
        <Link
          href="/help-center"
          className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1447e6] transition-colors hover:bg-blue-100"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#1447e6]" />
          Help Center
        </Link>

        <h1 className="mt-6 max-w-3xl text-3xl font-extrabold leading-[1.15] tracking-tight text-gray-900 sm:text-4xl">
          {post.title}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-xs text-gray-400">
            Last updated {getMonthsAgo(post.updated_at)}
          </span>
          {tags.slice(0, 4).map((tag, i) => (
            <span
              key={i}
              className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-medium text-[#1447e6]"
            >
              {tag}
            </span>
          ))}
        </div>
      </section>

      {/* ── Article body ── */}
      <section className={`${SUPPORT_CONTAINER} mt-8`}>
        <article className="overflow-hidden rounded-2xl border border-gray-200 bg-surface">
          {post.image_url && (
            <img
              src={post.image_url}
              alt={post.title}
              className="w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          )}

          <div className="px-6 py-9 sm:px-10">
            <div className={ARTICLE_BODY} dangerouslySetInnerHTML={{ __html: bodyHtml }} />

            {tags.length > 0 && (
              <div className="mx-auto mt-12 max-w-3xl border-t border-gray-100 pt-8">
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  Tags
                </p>
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag, i) => (
                    <span
                      key={i}
                      className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </article>
      </section>

      {/* ── Related articles ── */}
      {relatedPosts.length > 0 && (
        <section className={`${SUPPORT_CONTAINER} mt-12`}>
          <h2 className="text-xl font-bold tracking-tight text-gray-900">Related articles</h2>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {relatedPosts.map((related) => (
              <Link
                key={related.id}
                href={`/help-center/post/${related.id}`}
                className="group flex items-center gap-3 rounded-xl border border-gray-200 bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1447e6]">
                  <FileText className="h-4 w-4" strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-gray-900 transition-colors group-hover:text-[#1447e6]">
                    {related.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-gray-400">
                    Last update {getMonthsAgo(related.updated_at)}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-500" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Back to the index ── */}
      <section className={`${SUPPORT_CONTAINER} mt-10`}>
        <Link
          href="/help-center"
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 transition-colors hover:text-[#1447e6]"
        >
          <ArrowLeft className="h-4 w-4" />
          All articles
        </Link>
      </section>
    </SupportPageShell>
  );
}
