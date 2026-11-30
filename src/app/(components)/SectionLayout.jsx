"use client";

/**
 * SectionLayout — shared shell for sections that group several pages behind a
 * secondary sidebar (Ad Intelligence, Social Content, Ads Content).
 *
 * Desktop: a slim vertical nav panel sits flush against the main sidebar
 * (matching the main sidebar's look), with the section's pages scrolling
 * independently on the right. The panel collapses to icon-only (with the same
 * hover tooltips as the primary sidebar) via its own collapse button in the
 * panel footer — state comes in via SecondarySidebarContext, owned by
 * (dashboard)/layout.js. While a section is open the PRIMARY sidebar stays
 * collapsed in the flow and hover/pin expands it as an overlay ABOVE this
 * panel (see Sidebar's overlayMode).
 * Below lg: the same nav collapses into a horizontal, scrollable pill bar
 * pinned above the page content.
 *
 * ⚠️ That `lg` (1024px) is shared with Sidebar.jsx and the --ck-rail-*
 * alignment — a section route renders the primary sidebar in overlay mode, so
 * if the two disagree about where "desktop" starts, one of them reserves rail
 * width the other is not drawing. See the --ck-rail-* note in globals.css.
 *
 * The dashboard layout skips its default page padding for these routes (see
 * SECONDARY_SIDEBAR_ROUTES in (dashboard)/layout.js), so this shell owns the
 * full content area below the fixed header and applies the equivalent padding
 * around `children` itself.
 *
 * Usage (from a section's layout.jsx):
 *   <SectionLayout title="Ad Intelligence" items={NAV_ITEMS}>{children}</SectionLayout>
 *
 * @param {Object}   props
 * @param {string}   props.title    Section heading shown at the top of the panel
 * @param {Array<{label: string, href: string, icon: import("react").ElementType, group?: string}>} props.items
 *                                  Navs rendered in the secondary sidebar. An
 *                                  optional `group` puts a small heading above
 *                                  the first item of each run with that group.
 * @param {boolean}  [props.bleed]  Hand the content area to the page UNPADDED.
 *                                  For sections whose pages run edge to edge —
 *                                  Magic Studio's history lattice draws its own
 *                                  hairlines out to the panel and the window, and
 *                                  a gutter around it would leave the grid
 *                                  floating in a frame. Such a page owns its own
 *                                  padding. Off by default: an ordinary section
 *                                  page expects the same frame the dashboard puts
 *                                  around every other route.
 * @param {object}   [props.accounts] The section's connected accounts, listed
 *                                  ABOVE the page links the way Metricool lists
 *                                  networks (Social and Ads Content). Clicking
 *                                  one calls `onChange(id)`; the section owns
 *                                  the value. `action` is the "+ More
 *                                  connections" button under the list.
 * @param {string}   props.accounts.heading
 * @param {string}   props.accounts.value
 * @param {(id: string) => void} props.accounts.onChange
 * @param {Array<{id: string, label: string, sublabel?: string, Icon: import("react").ElementType, color?: string}>} props.accounts.options
 * @param {boolean}  [props.accounts.loading] Shimmer rows while the list loads.
 * @param {string}   [props.accounts.emptyText] Shown when nothing is connected.
 * @param {{label: string, onClick: () => void}} [props.accounts.action]
 * @param {import("react").ReactNode} props.children  The active section page
 */

import { Fragment, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import { useSecondarySidebar } from "@/context/SecondarySidebarContext";

const SectionLayout = ({ title, items, accounts, bleed = false, children }) => {
  const pathname = usePathname();
  const { isOpen, toggle } = useSecondarySidebar();

  // An item's href may carry a query (?platform=…) — match on the path alone.
  const isActive = (href) => {
    const path = href.split("?")[0];
    return pathname === path || pathname?.startsWith(path + "/");
  };

  // ── Collapsed-panel label tooltip ──────────────────────────────
  // Same pattern as the primary sidebar: the panel clips overflow while
  // collapsed, so ONE fixed-positioned tooltip is rendered from a snapshot of
  // the hovered item's rect instead of absolute positioning inside the panel.
  const [hoverTip, setHoverTip] = useState(null);

  const showTip = (e, label, active = false) => {
    if (isOpen) return; // labels are already visible when expanded
    const rect = e.currentTarget.getBoundingClientRect();
    setHoverTip({
      label,
      active,
      top: rect.top + rect.height / 2, // vertically centred on the icon
      left: rect.right + 14, // just outside the panel's right border
    });
  };

  const hideTip = () => setHoverTip(null);

  // Drop a stale tooltip when the panel expands (its coords no longer apply).
  // Adjusted during render (not in an effect) to avoid a cascading re-render.
  const [lastOpen, setLastOpen] = useState(isOpen);
  if (isOpen !== lastOpen) {
    setLastOpen(isOpen);
    if (isOpen) setHoverTip(null);
  }

  return (
    <div className="h-full pt-header flex flex-col lg:flex-row overflow-hidden">
      {/* ── Desktop: vertical secondary sidebar ─────────────────── */}
      <aside
        className={`hidden lg:flex lg:flex-col shrink-0 h-full bg-surface border-r border-gray-200
          transition-all duration-300 ease-in-out overflow-hidden
          ${isOpen ? "w-52" : "w-15"}`}
      >
        {isOpen ? (
          <p className="px-5 pt-5 pb-3 text-[15px] font-semibold tracking-tight text-gray-900 truncate">
            {title}
          </p>
        ) : (
          <div className="pt-4" />
        )}
        <nav
          className={`flex-1 overflow-y-auto overflow-x-hidden hide-scrollbar pb-4 flex flex-col gap-1 ${isOpen ? "px-3" : "px-2"}`}
          onScroll={hideTip}
        >
          {/* Connected accounts first, then "+ More connections" — as Metricool
              lists its networks above everything else. */}
          {accounts && (
            <>
              {isOpen && (
                <p className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-gray-400">
                  {accounts.heading}
                </p>
              )}
              {accounts.loading
                ? [0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className={`flex items-center gap-3 rounded-xl py-2 ${isOpen ? "px-3" : "justify-center"}`}
                    >
                      <span className="h-5 w-5 shrink-0 animate-pulse rounded-full bg-gray-200" />
                      {isOpen && <span className="h-3 flex-1 animate-pulse rounded bg-gray-200" />}
                    </div>
                  ))
                : accounts.options.map(({ id, label, sublabel, Icon, color }) => {
                    const active = accounts.value === id;
                    const tip = sublabel ? `${label} · ${sublabel}` : label;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => accounts.onChange(id)}
                        aria-pressed={active}
                        title={isOpen && sublabel ? tip : undefined}
                        className={`group flex items-center gap-3 w-full cursor-pointer rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150
                        ${active ? "bg-blue-50 text-blue-600" : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"}
                        ${!isOpen ? "justify-center px-0" : ""}`}
                        onMouseEnter={(e) => showTip(e, tip, active)}
                        onMouseLeave={hideTip}
                        onFocus={(e) => showTip(e, tip, active)}
                        onBlur={hideTip}
                      >
                        <Icon
                          className="h-4.5 w-4.5 shrink-0"
                          style={color ? { color } : undefined}
                        />
                        {isOpen && (
                          <span className="min-w-0 flex-1 text-left leading-tight">
                            <span className="block truncate">{label}</span>
                            {sublabel && (
                              <span
                                className={`block truncate text-[11px] font-normal ${active ? "text-blue-500" : "text-gray-400"}`}
                              >
                                {sublabel}
                              </span>
                            )}
                          </span>
                        )}
                        {/* The account's mark on the right, as Metricool shows
                            each connected profile's avatar. */}
                        {isOpen && sublabel && (
                          <span
                            className="flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: color || "#6b7280" }}
                          >
                            {sublabel.replace(/^@/, "").charAt(0).toUpperCase()}
                          </span>
                        )}
                      </button>
                    );
                  })}
              {!accounts.loading && accounts.options.length === 0 && isOpen && accounts.emptyText && (
                <p className="px-3 py-1 text-xs text-gray-400">{accounts.emptyText}</p>
              )}
              {accounts.action &&
                (isOpen ? (
                  <button
                    type="button"
                    onClick={accounts.action.onClick}
                    className="mx-auto mt-2 flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#003dda] px-3 py-1.5 text-xs font-semibold text-[#003dda] transition-colors hover:bg-[#003dda] hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {accounts.action.label}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={accounts.action.onClick}
                    aria-label={accounts.action.label}
                    className="mx-auto mt-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#003dda] text-[#003dda] transition-colors hover:bg-[#003dda] hover:text-white"
                    onMouseEnter={(e) => showTip(e, accounts.action.label)}
                    onMouseLeave={hideTip}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                ))}
            </>
          )}

          {/* With accounts in the panel, the pages move to tabs across the top
              of the content instead (see below). */}
          {!accounts && items.map(({ label, href, icon: Icon, group, count }, index) => {
            const active = isActive(href);
            // Optional grouping: a heading (or, collapsed, a hairline) wherever
            // `group` changes. Sections that don't set it render as before.
            const startsGroup = !!group && group !== items[index - 1]?.group;
            return (
              <Fragment key={href}>
                {startsGroup &&
                  (isOpen ? (
                    <p className="px-3 pt-4 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-gray-400">
                      {group}
                    </p>
                  ) : (
                    <div className="mx-2 my-2 border-t border-gray-200" />
                  ))}
                <Link
                  href={href}
                  className={`group relative flex items-center gap-3 w-full rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150
                  ${active ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"}
                  ${!isOpen ? "justify-center px-0" : ""}`}
                  onMouseEnter={(e) => showTip(e, label, active)}
                  onMouseLeave={hideTip}
                  onFocus={(e) => showTip(e, label, active)}
                  onBlur={hideTip}
                >
                  {/* h-4.5 as well as w-4.5 — see the matching note in Sidebar.jsx:
                    lucide sets height="24", so width alone letterboxes the glyph. */}
                  <Icon
                    className={`h-4.5 w-4.5 shrink-0 transition-transform duration-150 ${active ? "text-blue-600" : "text-gray-500 group-hover:text-gray-900"} ${!isOpen ? "group-hover:scale-110" : ""}`}
                  />
                  {isOpen && <span className="flex-1 truncate">{label}</span>}
                  {/* Optional count (e.g. changes waiting) — a dot when collapsed. */}
                  {count != null &&
                    (isOpen ? (
                      <span className="flex h-5.5 min-w-5.5 items-center justify-center rounded-full bg-[#1447e6] px-1.5 text-[11px] font-bold text-white">
                        {count}
                      </span>
                    ) : (
                      <span className="absolute top-1.5 right-2.5 h-2 w-2 rounded-full bg-[#1447e6]" />
                    ))}
                </Link>
              </Fragment>
            );
          })}
        </nav>

        {/* Panel footer — this panel's own collapse/expand toggle */}
        <div
          className={`shrink-0 border-t border-gray-200 p-2 flex ${isOpen ? "justify-end" : "justify-center"}`}
        >
          <button
            onClick={toggle}
            onMouseEnter={(e) => showTip(e, "Expand")}
            onMouseLeave={hideTip}
            onFocus={(e) => showTip(e, "Expand")}
            onBlur={hideTip}
            className="p-2 rounded-lg cursor-pointer text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-colors"
            aria-label={isOpen ? "Collapse panel" : "Expand panel"}
          >
            {isOpen ? (
              <PanelLeftClose className="h-5 w-5" />
            ) : (
              <PanelLeftOpen className="h-5 w-5" />
            )}
          </button>
        </div>
      </aside>

      {/* Collapsed panel hover label — fixed so the panel's overflow-hidden
          can't clip it; pointer-events off so it never steals the hover. */}
      {!isOpen && hoverTip && (
        <div
          className="hidden lg:block fixed z-60 pointer-events-none"
          style={{
            top: hoverTip.top,
            left: hoverTip.left,
            transform: "translateY(-50%)",
          }}
          role="tooltip"
        >
          <div className="animate-tip-in relative">
            {/* Pointer/caret aimed back at the icon */}
            <span
              className={`absolute -left-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 rounded-[3px] ${
                hoverTip.active ? "bg-blue-600" : "bg-gray-900"
              }`}
            />
            <span
              className={`relative block whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-medium shadow-lg ${
                hoverTip.active
                  ? "bg-blue-600 text-white"
                  : "bg-gray-900 text-surface"
              }`}
            >
              {hoverTip.label}
            </span>
          </div>
        </div>
      )}

      {/* ── Mobile + tablet: horizontal scrollable tab bar ──────── */}
      <div className="lg:hidden shrink-0 bg-surface border-b border-gray-200">
        <p className="px-4 pt-3 pb-1 text-sm font-bold text-gray-900 truncate">
          {title}
        </p>
        {/* The accounts as a row of chips, then "+ More", above the pages */}
        {accounts && (
          <nav
            aria-label={accounts.heading}
            className="flex gap-2 overflow-x-auto hide-scrollbar px-4 pt-1"
          >
            {accounts.options.map(({ id, label, Icon, color }) => {
              const active = accounts.value === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => accounts.onChange(id)}
                  aria-pressed={active}
                  className={`flex cursor-pointer items-center gap-1.5 shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors
                    ${active ? "bg-blue-50 text-blue-600 border-blue-200" : "border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-gray-900"}`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" style={color ? { color } : undefined} />
                  {label}
                </button>
              );
            })}
            {accounts.action && (
              <button
                type="button"
                onClick={accounts.action.onClick}
                className="flex cursor-pointer items-center gap-1 shrink-0 rounded-full border border-[#003dda] px-3 py-1 text-xs font-semibold text-[#003dda] hover:bg-[#003dda] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                {accounts.action.label}
              </button>
            )}
          </nav>
        )}
        <nav className="flex gap-2 overflow-x-auto hide-scrollbar px-4 py-2">
          {items.map(({ label, href, icon: Icon, count }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors
                  ${active ? "bg-blue-50 text-blue-600 border-blue-200" : "text-gray-500 border-gray-200 hover:text-gray-900 hover:bg-gray-100"}`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {label}
                {count != null && (
                  <span className="rounded-full bg-[#1447e6] px-1.5 text-[10px] font-bold leading-4 text-white">{count}</span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* ── Section page content ────────────────────────────────── */}
      {/* `bleed` also drops the SCROLL from this element, not just the padding:
          a full-bleed page wants the height to pin its own furniture against —
          Magic Studio's composer floats at the foot of the canvas — and it can
          only do that if the box it is given ends at the viewport instead of
          growing with its content. Such a page scrolls its own grid. */}
      <div
        className={`flex-1 min-w-0 bg-page ${bleed ? "overflow-hidden" : "overflow-y-auto"}`}
      >
        {/* Desktop page tabs — Publishing / Calendar / Analytics across the top
            of the page, when the panel holds the accounts. Sticky, so they
            stay reachable down a long table. */}
        {accounts && items.length > 0 && (
          <nav
            aria-label={`${title} pages`}
            className="sticky top-0 z-20 hidden border-b border-gray-200 bg-surface/95 px-gutter backdrop-blur lg:flex"
          >
            <div className="-mb-px flex gap-1 overflow-x-auto hide-scrollbar">
              {items.map(({ label, href, icon: Icon }) => {
                const active = isActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3.5 text-sm font-medium transition-colors
                      ${active ? "border-[#003dda] text-[#003dda]" : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-900"}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
        {bleed ? (
          children
        ) : (
          /* Matches the frame the dashboard layout applies to ordinary pages —
             fluid gutters and page rhythm. Section routes are in
             NO_PADDING_ROUTES, so this shell owns that padding itself.

             Not the mobile bar's height though: `main` in (dashboard)/layout.js
             ends the scroll viewport above the bar for every route, so adding
             it here would leave a bar-height gap under the last row. */
          <div className="px-gutter pt-page-y pb-page-y">{children}</div>
        )}
      </div>
    </div>
  );
};

export default SectionLayout;
