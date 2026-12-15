"use client";

// Customers — the people a SmartLink collected: email sign-ups and
// conversions, newest first. Used as the editor's Customers tab (one link)
// and as the All customers view on the SmartLinks list (`linkId` null, with a
// SmartLink column).
//
//   GET /smart-links/{id}/customers · /smart-links/customers
//     ?q= &page= &per_page= &format=csv
//
// Every value is shown as the server sent it: `type`, `block`, `source`.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Plus, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { downloadCustomersCsv, fetchCustomers } from "@/(lib)/smartLinksApi";
import { agoLong, amount, ch, fmtNum } from "./shared";
import { SOURCE_NAMES, SOURCE_STYLE } from "./LinkParts";

const PER_PAGE = 50;

const fullDate = (v) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

/** "Just now" rather than "in 1 min" when the server's clock runs ahead. */
const when = (v) => (v && new Date(v).getTime() > Date.now() ? "just now" : agoLong(v));

function SourceTag({ source }) {
  if (!source) return <span className="muted">–</span>;
  const key = String(source).toLowerCase();
  const [color, g] = SOURCE_STYLE[key] || [ch(key).color, ch(key).g];
  const name = SOURCE_NAMES[key] || ch(key).name || source;
  return (
    <span className="row" style={{ gap: 8 }}>
      <span className="pf" style={{ background: color }}>{g}</span>
      {name}
    </span>
  );
}

/**
 * @param {string|number|null} props.linkId  A SmartLink, or null for every one.
 * @param {{brandId}} props.brand
 * @param {() => void} [props.onAddSignup]  Empty state's "Add email sign-up".
 */
export default function Customers({ linkId, brand, onAddSignup }) {
  const all = !linkId;
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null); // {customers, total, page, last_page}
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(
    () =>
      fetchCustomers(linkId, { q: q.trim(), page, perPage: PER_PAGE }, brand)
        .then((r) => {
          setError(null);
          setData(r);
        })
        .catch((e) => setError(e.message)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [linkId, q, page, brand.brandId],
  );

  useEffect(() => {
    if (!brand.brandId) return;
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [brand.brandId, load, q]);

  const download = async () => {
    setDownloading(true);
    try {
      const name = await downloadCustomersCsv(linkId, { q: q.trim() }, brand);
      toast.success(`Downloaded ${name}`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setDownloading(false);
    }
  };

  const rows = Array.isArray(data?.customers) ? data.customers : [];
  const total = data?.total ?? 0;
  const lastPage = data?.last_page ?? 1;
  const showValue = rows.some((r) => r.value != null);
  const searching = !!q.trim();
  const empty = data && !rows.length;

  return (
    <section className="card stack" style={{ padding: "14px 0 4px" }}>
      <div className="toolbar" style={{ padding: "0 14px" }}>
        <label className="search-sm">
          <Search size={14} />
          <input
            type="search"
            placeholder="Search emails"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            aria-label="Search customers by email"
          />
        </label>
        <span className="muted" style={{ fontSize: 13 }}>
          {data ? `${fmtNum(total)} ${total === 1 ? "customer" : "customers"}` : ""}
        </span>
        <span className="grow" />
        <button className="btn" onClick={download} disabled={downloading || !total}>
          <Download size={14} />
          {downloading ? "Downloading…" : "Download CSV"}
        </button>
      </div>

      {error && (
        <div style={{ padding: "0 14px" }}>
          <span className="err">{error}</span>{" "}
          <button className="btn btn-sm" onClick={load}>Try again</button>
        </div>
      )}

      {!data && !error && <p className="muted" style={{ padding: "18px 14px" }}>Loading customers…</p>}

      {empty && !searching && (
        <div className="empty-state" style={{ padding: "48px 20px" }}>
          <span className="big-ic"><Users size={24} /></span>
          <p className="muted" style={{ maxWidth: 420, lineHeight: 1.55 }}>
            No customers yet. Add an email sign-up block, or share your link to start collecting.
          </p>
          {onAddSignup && (
            <button className="btn btn-primary" onClick={onAddSignup}><Plus size={14} />Add email sign-up</button>
          )}
        </div>
      )}
      {empty && searching && <p className="muted" style={{ padding: "18px 14px" }}>No emails match “{q.trim()}”.</p>}

      {rows.length > 0 && (
        <div className="scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th style={{ paddingLeft: 14 }}>Email</th>
                {all && <th>SmartLink</th>}
                <th>From block</th>
                <th>Source</th>
                {showValue && <th className="num">Value (USD)</th>}
                <th style={{ paddingRight: 14 }}>Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td style={{ paddingLeft: 14, fontWeight: 600 }}>
                    {c.email || <span className="muted" style={{ fontWeight: 400 }}>No email</span>}
                    {c.type && c.type !== "Email sign-up" && (
                      <span className="pill" style={{ marginLeft: 8 }}>{c.type}</span>
                    )}
                  </td>
                  {all && (
                    <td>
                      {c.smart_link?.id ? (
                        <Link href={`/smart-links/${c.smart_link.id}`} className="link-btn">{c.smart_link.title || c.smart_link.slug}</Link>
                      ) : (
                        "–"
                      )}
                    </td>
                  )}
                  <td>{c.block || <span className="muted">–</span>}</td>
                  <td><SourceTag source={c.source} /></td>
                  {showValue && <td className="num">{c.value != null ? amount(c.value) : "–"}</td>}
                  <td style={{ paddingRight: 14, whiteSpace: "nowrap" }} title={fullDate(c.created_at)}>{when(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {lastPage > 1 && (
        <div className="row" style={{ padding: "6px 14px 10px", justifyContent: "flex-end", gap: 8 }}>
          <span className="muted" style={{ fontSize: 12 }}>Page {data.page ?? page} of {lastPage}</span>
          <button className="icon-btn" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft size={16} />
          </button>
          <button className="icon-btn" onClick={() => setPage((p) => Math.min(lastPage, p + 1))} disabled={page >= lastPage} aria-label="Next page">
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
