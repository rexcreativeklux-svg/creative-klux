// helpCenterApi.js
// ─────────────────────────────────────────────────────────────────────────────
// The help center's three reads — the same contract the Woxelo help center
// uses (weviy: AuthContext.fetchHelpcenterPosts / ById / Categories), pointed
// at the Creative Klux API:
//
//   GET helpcenter-posts         every article        → { data: [post] }
//   GET helpcenter-posts/{id}    one article          → { data: post }
//   GET helpcenter-categories    the named categories → { data: [category] }
//
// A post carries { id, title, description (HTML), category_id, tags,
// image_url, updated_at }; a category { id, name, description, icon }.
//
// ⚠️ As of 2026-12-09 all three answer 404 "Endpoint not found." on
// api.creativeklux.com — the backend has not built them yet. The screens are
// wired and show the server's own message in a toast until it does.
//
// Every function resolves (never throws) to `{ success, …, error }`, matching
// the weviy shape the screens were written against. `error` is the SERVER'S
// OWN WORDS (serverError), so a 404 reads "Endpoint not found." rather than a
// generic failure.
//
// Auth rides the shared axios instance's interceptor (Bearer from localStorage)
// — the endpoints answer without one too, the token simply comes along.

import api from "@/app/api/axios";
import { serverError } from "@/(lib)/creativesApi";

const BASE = "https://api.creativeklux.com/api/creativeklux-userend";

/**
 * Every article, plus the categories derived from them. The derived list only
 * knows an id (a post carries no category name) — useHelpCenterData prefers the
 * named list from fetchHelpcenterCategories and falls back to this one.
 */
export async function fetchHelpcenterPosts() {
  try {
    const { data: body } = await api.get(`${BASE}/helpcenter-posts`);
    const posts = Array.isArray(body?.data) ? body.data : [];

    const categoryMap = {};
    posts.forEach((post) => {
      const cid = post.category_id;
      if (!categoryMap[cid]) {
        categoryMap[cid] = {
          id: cid,
          name: post.category_name || post.category || `Category ${cid}`,
          description: post.category_description || "",
          posts: [],
          latest_updated_at: post.updated_at,
        };
      }
      categoryMap[cid].posts.push(post);
      if (new Date(post.updated_at) > new Date(categoryMap[cid].latest_updated_at)) {
        categoryMap[cid].latest_updated_at = post.updated_at;
      }
    });

    console.log(`📚 [helpcenter-posts] ${posts.length} articles`);
    return { success: true, posts, categories: Object.values(categoryMap) };
  } catch (error) {
    const { message, status } = serverError(error, "Could not load help articles");
    console.error("❌ [helpcenter-posts]", status, error?.response?.data || error?.message);
    return { success: false, error: message, status, posts: [], categories: [] };
  }
}

/** One article. */
export async function fetchHelpcenterPostById(id) {
  if (!id) return { success: false, error: "Article id is required.", post: null };
  try {
    const { data: body } = await api.get(
      `${BASE}/helpcenter-posts/${encodeURIComponent(id)}`,
    );
    return { success: true, post: body?.data ?? null };
  } catch (error) {
    const { message, status } = serverError(error, "Could not load this article");
    console.error(`❌ [helpcenter-posts/${id}]`, status, error?.response?.data || error?.message);
    return { success: false, error: message, status, post: null };
  }
}

/** The help center's own category list — real names, descriptions and icons. */
export async function fetchHelpcenterCategories() {
  try {
    const { data: body } = await api.get(`${BASE}/helpcenter-categories`);
    const categories = Array.isArray(body?.data) ? body.data : [];
    console.log(`📚 [helpcenter-categories] ${categories.length} categories`);
    return { success: true, categories };
  } catch (error) {
    const { message, status } = serverError(error, "Could not load help categories");
    console.error("❌ [helpcenter-categories]", status, error?.response?.data || error?.message);
    return { success: false, error: message, status, categories: [] };
  }
}
