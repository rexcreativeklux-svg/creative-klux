// smartLinksApi.js
// ─────────────────────────────────────────────────────────────────────────────
// Every SmartLinks endpoint ("SmartLinks and Smart Inbox API.md", Nov 25 2026).
// Base /api/smart-links; public pages live at app.creativeklux.com/sl/{slug}
// (the link's `url`), passed through to the API's /api/sl/{slug} by the rewrite
// in next.config.mjs.
//
// Shapes checked against the live API on 2026-11-25:
//   list       {links[], counts{all,live,draft}, templates[]}
//   link       id, title, slug, url, status, design, settings, blocks[], visits,
//              clicks, customers, value, published_at, created_at, updated_at
//   summary /  {visits, clicks, click_rate (null when no visits), customers,
//   analytics   value, daily[14]{date,visits,clicks}, sources[], blocks[]}

import api from "@/app/api/axios";
import { smartError } from "@/(lib)/smartInboxApi";

const BASE = "https://api.creativeklux.com/api/smart-links";

async function call(method, path, { brandId, body, params } = {}, fallback = "SmartLinks request failed") {
  try {
    const res = await api.request({
      method,
      url: `${BASE}${path}`,
      data: body,
      params,
      headers: brandId ? { "X-Brand-Id": String(brandId) } : {},
    });
    return res.data?.data ?? res.data;
  } catch (error) {
    throw smartError(error, fallback);
  }
}

/** q, status=live|draft, sort=new|visits|customers|az */
export const fetchLinks = (params = {}, { brandId } = {}) =>
  call("get", "", { brandId, params }, "Couldn't load your SmartLinks");
export const fetchLinksSummary = ({ brandId } = {}) =>
  call("get", "/summary", { brandId }, "Couldn't load SmartLinks numbers");
/** → {slug, available, error, url} */
export const checkSlug = (slug, ignore, { brandId } = {}) =>
  call("get", "/check-slug", { brandId, params: { slug, ...(ignore ? { ignore } : {}) } }, "Couldn't check the address");

export const createLink = ({ title, slug, template }, { brandId } = {}) =>
  call("post", "", { brandId, body: { title, slug, template } }, "Couldn't create the SmartLink");
export const fetchLink = (id, { brandId } = {}) =>
  call("get", `/${id}`, { brandId }, "Couldn't open the SmartLink");
/** The editor's Save: any of title, slug, status, design, settings, blocks. */
export const saveLink = (id, fields, { brandId } = {}) =>
  call("put", `/${id}`, { brandId, body: fields }, "Couldn't save the SmartLink");
export const publishLink = (id, { brandId } = {}) =>
  call("post", `/${id}/publish`, { brandId }, "Couldn't publish the SmartLink");
export const unpublishLink = (id, { brandId } = {}) =>
  call("post", `/${id}/unpublish`, { brandId }, "Couldn't unpublish the SmartLink");
export const duplicateLink = (id, { brandId } = {}) =>
  call("post", `/${id}/duplicate`, { brandId }, "Couldn't duplicate the SmartLink");
export const deleteLink = (id, { brandId } = {}) =>
  call("delete", `/${id}`, { brandId }, "Couldn't delete the SmartLink");
export const restoreLink = (id, { brandId } = {}) =>
  call("post", `/${id}/restore`, { brandId }, "Couldn't restore the SmartLink");
export const fetchLinkAnalytics = (id, { brandId } = {}) =>
  call("get", `/${id}/analytics`, { brandId }, "Couldn't load this SmartLink's numbers");

/*
 * Customers — email sign-ups and conversions ("SmartLinks — sign-ups,
 * customers & counting fix", Dec 15 2026).
 *
 *   GET /smart-links/{id}/customers   one SmartLink's, newest first
 *   GET /smart-links/customers        every SmartLink of the brand
 *     ?q= (email contains) &per_page=1–200 (50) &page= &format=csv
 *   → {customers[{id, email, type, value, source, block,
 *                 smart_link{id,title,slug}, created_at}], total, page, last_page}
 *
 * ⚠️ The doc puts these under /api/creativeklux-userend/smart-links — that
 * answers "Endpoint not found". They live with the other SmartLink routes at
 * /api/smart-links (probed 2026-12-15).
 */

const customersPath = (id) => (id ? `/${id}/customers` : "/customers");

/** @param {string|number|null} id  A SmartLink, or null for the whole brand. */
export const fetchCustomers = (id, { q, page = 1, perPage = 50 } = {}, { brandId } = {}) =>
  call(
    "get",
    customersPath(id),
    { brandId, params: { page, per_page: perPage, ...(q ? { q } : {}) } },
    "Couldn't load your customers",
  );

/**
 * The CSV, fetched with the auth header and saved as a file — opening the URL
 * in a tab would arrive without the token.
 */
export async function downloadCustomersCsv(id, { q } = {}, { brandId } = {}) {
  try {
    const res = await api.get(`${BASE}${customersPath(id)}`, {
      params: { format: "csv", ...(q ? { q } : {}) },
      headers: brandId ? { "X-Brand-Id": String(brandId) } : {},
      responseType: "blob",
    });
    const named = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(res.headers?.["content-disposition"] || "")?.[1];
    const name = named ? decodeURIComponent(named) : `customers${id ? `-${id}` : ""}.csv`;
    const url = URL.createObjectURL(res.data);
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return name;
  } catch (error) {
    // An error body arrives as a Blob too — read it so the server's words show.
    const data = error?.response?.data;
    if (data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await data.text());
      } catch {
        /* not JSON — keep the status fallback */
      }
    }
    throw smartError(error, "Couldn't download the CSV");
  }
}
