"use client";

/**
 * useHelpCenterData
 * ─────────────────
 * The one load the Help Center index and a single category both need: every
 * article, plus the categories to file them under. Same shape as the Woxelo
 * help center (weviy: help-center/useHelpCenterData.js).
 *
 * Categories come from `helpcenter-categories`, the only place with real names
 * and descriptions. `helpcenter-posts` also hands back a derived `categories`
 * array, but a post carries no category name — that list renders as
 * "Category 15", which is why the named list wins whenever it loads.
 *
 * Failures are toasted with the server's own message (see helpCenterApi.js) and
 * kept in `error` so the screen can say so inline as well.
 */

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  fetchHelpcenterCategories,
  fetchHelpcenterPosts,
} from "@/(lib)/helpCenterApi";

/**
 * Attach each category's posts and work out when it last changed — the newest
 * article in it, falling back to the category's own updated_at.
 */
const withPosts = (category, posts) => {
  const own = posts.filter((p) => String(p.category_id) === String(category.id));

  const latest = own.reduce((newest, post) => {
    const at = new Date(post.updated_at).getTime();
    return Number.isNaN(at) || at <= newest ? newest : at;
  }, 0);

  return {
    ...category,
    posts: own,
    latest_updated_at: latest ? new Date(latest).toISOString() : category.updated_at,
  };
};

/** Fold the two responses into the category list the screens render. */
export const mergeHelpCenterCategories = (postsResult, namedCategories) => {
  const posts = postsResult.posts;

  // The named list is the one to show; the derived one keeps the page from
  // degrading to an empty grid if it fails.
  const source = namedCategories.length ? namedCategories : postsResult.categories;
  const resolved = source.map((category) => withPosts(category, posts));

  // Anything the named list does not cover but that has articles still gets a
  // card — otherwise those articles are reachable only by search.
  const known = new Set(resolved.map((c) => String(c.id)));
  const orphans = postsResult.categories
    .filter((c) => !known.has(String(c.id)))
    .map((category) => withPosts(category, posts));

  return [...resolved, ...orphans];
};

export function useHelpCenterData() {
  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const [postsResult, categoriesResult] = await Promise.all([
        fetchHelpcenterPosts(),
        fetchHelpcenterCategories(),
      ]);
      if (cancelled) return;

      if (!postsResult.success) {
        // One toast per failure kind — the index and a category share this
        // hook, and a remount must not stack duplicates.
        toast.error("Help articles could not be loaded", {
          id: "helpcenter-posts",
          description: postsResult.error,
        });
        setError(postsResult.error);
        setPosts([]);
        setCategories([]);
        setLoading(false);
        return;
      }

      if (!categoriesResult.success) {
        // Articles still show, under their derived categories.
        toast.error("Help categories could not be loaded", {
          id: "helpcenter-categories",
          description: categoriesResult.error,
        });
      }

      setError(null);
      setPosts(postsResult.posts);
      setCategories(
        mergeHelpCenterCategories(
          postsResult,
          categoriesResult.success ? categoriesResult.categories : [],
        ),
      );
      setLoading(false);
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  return { posts, categories, loading, error };
}

export default useHelpCenterData;
