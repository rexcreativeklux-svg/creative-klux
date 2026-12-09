"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";

import {
  Bell,
  HelpCircle,
  Power,
  Megaphone,
  Share2,
  // Lucide's diagonal chain link. Renamed because `Link` is next/link here.
  Link as ChainLink,
  ShoppingCart,
  Video,
  CreditCard,
  ChevronRight,
  User,
  LayoutDashboard,
  LayoutGrid,
  LayoutTemplate,
  Palette,
  Folder,
  Bot,
  BarChart3,
  Home,
  BookImage,
  Sparkles,
  Image,
  MoreHorizontal,
  X,
  Inbox,
  Smartphone,
} from "lucide-react";
import useSmartCounts from "@/app/(components)/smart/useSmartCounts";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import LogoutModal from "./LogoutModal";
import ThemeSwitcher from "./ThemeSwitcher";
import CopilotNavSections from "@/app/(dashboard)/(pages)/copilot/_components/CopilotNavSections";
import { packageToSubscription } from "@/app/(components)/billing/billingData";
import { useConnectedCount } from "@/app/(components)/integrations/useIntegrationCatalogue";

/**
 * Which app links get a permanent slot in the mobile bottom bar, in order.
 *
 * IDs rather than duplicated link objects, so label, icon and href stay owned
 * by `appsItems` below — a renamed route cannot leave the bottom bar pointing
 * somewhere stale. Everything not listed here lives in the drawer behind
 * "More".
 *
 * Four is the ceiling: five slots on a 360px screen give each one ~72px, and
 * a fifth destination would push the labels below legible.
 */
const BOTTOM_NAV_IDS = ["dashboard", "creatives", "magic-studio", "product-studio"];

/** Category headers for the Designs tab, in display order. */
const APPS_GROUPS = [
  { id: "overview", label: "Overview" },
  { id: "setup", label: "Set up" },
  { id: "make", label: "Make" },
  { id: "publish", label: "Publish" },
  { id: "measure", label: "Measure" },
];

/**
 * ── THE THREE PLACES THIS COMPONENT RENDERS ─────────────────────────────────
 *
 *   1. `lg` and up — the in-flow rail. Expands/collapses, remembers its state
 *      in localStorage, shows hover tooltips while collapsed.
 *   2. Below `lg` — a fixed bottom bar of the FOUR most-used destinations,
 *      plus a "More" button.
 *   3. Below `lg`, inside <Drawer> (`variant="drawer"`) — the SAME rail markup
 *      as (1), always expanded. This is what "More" and the header's hamburger
 *      open, and it is why the Apps/Copilot tabs, the theme switcher and the
 *      account block are no longer desktop-only.
 *
 * The breakpoint moved from `md` (768) to `lg` (1024) so tablet portrait gets
 * the adapted layout rather than the phone one. ⚠️ That switch is shared with
 * SectionLayout.jsx and the --ck-rail-* alignment in globals.css /
 * ThemeSwitcher.jsx / studio/TemplatesSection.jsx / (dashboard)/page.jsx —
 * they must all say `lg`, or the home page's rail hairlines stop lining up
 * with this sidebar's. See the --ck-rail-* note in globals.css.
 *
 * @param {Object}  props
 * @param {boolean} props.isOpen      Expanded/collapsed state (normal mode)
 * @param {Function} props.setIsOpen  Setter for `isOpen` (kept for API compat)
 * @param {boolean} [props.overlayMode] Section routes (secondary sidebar pages):
 *   the sidebar stays collapsed in the layout flow and instead expands as a
 *   floating overlay ON TOP of the secondary sidebar — on hover (auto-closes
 *   on mouse-out) or held open while `pinned`. Item tooltips are disabled
 *   here since hovering reveals the full sidebar anyway.
 * @param {boolean} [props.pinned]    Overlay mode only: header toggle pinned
 *   the overlay open, so it survives mouse-out until unpinned.
 * @param {"default"|"drawer"} [props.variant="default"] "drawer" renders ONLY
 *   the nav panel — always expanded, no `hidden lg:flex`, no bottom bar, no
 *   hover tooltips — for mounting inside <Drawer> on mobile.
 * @param {Function} [props.onOpenNav]  Below `lg`: opens the nav drawer. Wired
 *   to the bottom bar's "More" button.
 * @param {Function} [props.onNavigate] Called when a nav link is followed, so
 *   the drawer that contains it can close itself. Navigation is NOT handled
 *   here — this is only a notification.
 * @param {Function} [props.onClose] Drawer variant only: dismisses the drawer.
 *   Wired to the close (✕) button in the logo row, so the panel has a visible
 *   affordance beside the scrim tap / Escape / swipe-back it already answers
 *   to. Omitted (or in any non-drawer variant) the button is not rendered.
 */
const Sidebar = ({
  isOpen: isOpenProp,
  setIsOpen,
  overlayMode = false,
  pinned = false,
  variant = "default",
  onOpenNav,
  onNavigate,
  onClose,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout, activePackage, packageLoading } = useAuth();
  const planName = packageToSubscription(activePackage).planName;
  // Connected accounts for the active brand — the Connections badge.
  const connectedCount = useConnectedCount();
  // Smart Inbox "needs you" and SmartLinks totals for their badges.
  const smartCounts = useSmartCounts();
  // Overlay mode: hovering the collapsed strip expands the sidebar.
  const [hovered, setHovered] = useState(false);
  const isDrawer = variant === "drawer";
  // What the render tree treats as "expanded". In overlay mode the layout keeps
  // the in-flow width collapsed and this only widens the floating panel.
  // In the drawer there is nothing to collapse INTO — it is already an overlay
  // the user deliberately opened — so it is always expanded.
  const isOpen = isDrawer ? true : overlayMode ? pinned || hovered : isOpenProp;
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showBottomMenu, setShowBottomMenu] = useState(false);
  // ── Apps / Copilot tabs ─────────────────────────────────────────
  // Which nav list the sidebar shows. Derived from the route on load and kept
  // in sync on navigation (any /copilot route → Copilot tab, everything else →
  // Apps), while still letting the user flip tabs freely to browse.
  const [activeTab, setActiveTab] = useState(() =>
    pathname?.startsWith("/copilot") ? "copilot" : "apps",
  );
  const bottomMenuRef = useRef(null);
  // (The mobile bottom bar used to own a second account popup and a ref for
  // its outside-click handling. Both are gone — the drawer behind "More"
  // carries the account block now, so there is one menu instead of two.)
  const userBtnRef = useRef(null);
  // Position for the collapsed user menu — rendered fixed so it isn't clipped
  // by the sidebar's overflow-hidden while collapsed.
  const [userMenuCoords, setUserMenuCoords] = useState({ left: 0, bottom: 0 });

  // ── Collapsed-sidebar label tooltip ─────────────────────────────
  // While collapsed the sidebar (and its scroll area) clip overflow, so an
  // absolutely-positioned tooltip would be cut off. We instead snapshot the
  // hovered item's rect and render ONE fixed-positioned tooltip at the sidebar
  // root: { label, active, top, left } — or null when nothing is hovered.
  const [hoverTip, setHoverTip] = useState(null);

  const showTip = (e, label, active = false) => {
    if (overlayMode) return; // hovering expands the whole sidebar instead
    if (isOpen) return; // labels are already visible when expanded
    const rect = e.currentTarget.getBoundingClientRect();
    setHoverTip({
      label,
      active,
      top: rect.top + rect.height / 2, // vertically centred on the icon
      left: rect.right + 14, // just outside the sidebar's right border
    });
  };

  const hideTip = () => setHoverTip(null);

  // Drop a stale tooltip when the sidebar expands (its coords no longer apply).
  useEffect(() => {
    if (isOpen) setHoverTip(null);
  }, [isOpen]);

  // Toggle the desktop user menu; when collapsed, snapshot the trigger's
  // position so the fixed-positioned popup anchors above the avatar.
  const toggleBottomMenu = () => {
    if (!showBottomMenu && !isOpen) {
      const rect = userBtnRef.current?.getBoundingClientRect();
      if (rect) {
        setUserMenuCoords({
          left: rect.left,
          bottom: window.innerHeight - rect.top + 8,
        });
      }
    }
    setShowBottomMenu((p) => !p);
  };

  // Actual sign-out. Kept lean so LogoutModal owns the loading/close/toast UX:
  // the modal stays open (showing its "Logging out…" state) until this
  // resolves, then toasts success — or catches a thrown error and toasts the
  // failure. We intentionally do NOT close the modal here and let errors
  // propagate so the modal can surface them. `logout()` is best-effort, always
  // clears the local session, and sends the browser to /login itself.
  const handleLogout = async () => {
    setShowBottomMenu(false);
    await logout();
  };

  //   const handleLogout = async () => {
  //   await logout();
  //   router.push("/login");
  // };

  const isActive = (href) =>
    pathname === href || pathname?.startsWith(href + "/");

  // ⚠️ Which nav item owns the current route — the LONGEST matching href, not
  // every matching href.
  //
  // `isActive` alone is a prefix test, so a nested page lights its parent as
  // well as itself: on /copilot/all both "All Copilots" AND "Home" (/copilot)
  // came up blue, and the rail stopped telling the user where they were. The
  // section routes still need the prefix test — /social-content/analytics has to
  // keep "Social Content" lit, because that page's own nav is the SECONDARY
  // sidebar, not this one.
  //
  // Longest-match settles both: an item stays active across its own sub-pages
  // unless a more specific item in the same list also matches. Nothing to keep
  // in sync — add /copilot/[id] later and it just works.
  const activeHrefIn = (items) =>
    items
      .filter(({ href }) => isActive(href))
      .reduce(
        (best, item) => (item.href.length > (best?.length ?? -1) ? item.href : best),
        null,
      );

  // Follow navigation: landing on a /copilot route selects the Copilot tab,
  // navigating to any app page selects Apps. Manual tab flips (to just look)
  // stay until the next navigation. Done during render (React's adjust-state
  // pattern, same as the profile page) rather than in an effect so it doesn't
  // trigger a cascading re-render.
  const routeTab = pathname?.startsWith("/copilot") ? "copilot" : "apps";
  const [lastRouteTab, setLastRouteTab] = useState(routeTab);
  if (routeTab !== lastRouteTab) {
    setLastRouteTab(routeTab);
    setActiveTab(routeTab);
  }

  // ── Close bottom menu on outside click ──
  // useEffect(() => {
  //   const handleClickOutside = (e) => {
  //     if (showLogoutModal) return;
  //     const desktopEl = bottomMenuRef.current;
  //     const mobileEl = mobileBottomMenuRef.current;
  //     const clickedInsideDesktop = desktopEl?.contains(e.target);
  //     const clickedInsideMobile = mobileEl?.contains(e.target);
  //     if (!clickedInsideDesktop && !clickedInsideMobile) {
  //       setShowBottomMenu(false);
  //     }
  //   };

  //   if (showBottomMenu) {
  //     document.addEventListener("mousedown", handleClickOutside);
  //   }
  //   return () => document.removeEventListener("mousedown", handleClickOutside);
  // }, [showBottomMenu, showLogoutModal]);

  // ── Nav items ──────────────────────────────────────────────────
  // Apps tab — flat list, no category headers. Social Content, Ads Content and
  // Ad Intelligence are sections: each opens a page with its own secondary
  // sidebar (see (components)/SectionLayout.jsx) holding the old sub-pages.
  // `short` is the bottom-bar caption — the full label does not fit a ~72px
  // slot, and "Creative S…" is worse than "Creative". Only the four items in
  // BOTTOM_NAV_IDS need one.
  const appsItems = [
    { id: "dashboard", group: "overview", label: "Home", short: "Home", href: "/", icon: LayoutDashboard },
    { id: "brand", group: "setup", label: "Brand Kits", href: "/brand/reuse", icon: Palette },
    {
      id: "integrations",
      group: "setup",
      label: "Connections",
      href: "/integrations",
      icon: ChainLink,
      // A count, not an alert — neutral pill, and it shows "0" too.
      count: connectedCount,
    },
    {
      id: "creatives",
      group: "make",
      label: "Creative Studio",
      short: "Creative",
      href: "/creatives",
      icon: Folder,
    },
    {
      id: "product-studio",
      group: "make",
      label: "Product Studio",
      short: "Product",
      href: "/product-studio",
      icon: BookImage,
    },
    {
      id: "magic-studio",
      group: "make",
      label: "Magic Studio",
      short: "Magic",
      href: "/magic-studio",
      icon: Sparkles,
    },
    {
      id: "social-content",
      group: "publish",
      label: "Social",
      href: "/social-content",
      icon: Share2,
    },
    {
      id: "ads-content",
      group: "publish",
      label: "Ads",
      href: "/ads-content",
      icon: Megaphone,
    },
    {
      id: "smart-inbox",
      group: "publish",
      label: "Smart Inbox",
      href: "/smart-inbox",
      icon: Inbox,
      // An alert: conversations waiting for a person. Hidden at 0.
      badge: smartCounts.needs || null,
    },
    {
      id: "smart-links",
      group: "publish",
      label: "SmartLinks",
      href: "/smart-links",
      icon: Smartphone,
      count: smartCounts.links,
    },
    {
      id: "ad-intelligence",
      group: "measure",
      label: "Ad Intelligence",
      href: "/ad-intelligence",
      icon: BarChart3,
    },
    // Parked ideas (pages exist but are not surfaced yet):
    // { id: "brandPulse", label: "Brand Pulse", href: "/brandPulse", icon: Activity },
    // { id: "creativeIQ", label: "Creative IQ", href: "/creativeIQ", icon: Brain },
    // { id: "adGuard", label: "AdGuard", href: "/adGuard", icon: ShieldCheck },
    // { id: "rivalLens", label: "Rival Lens", href: "/rivalLens", icon: Radar },
  ];

  // Copilot tab — UI-first pages until the Copilot backend lands.
  const copilotItems = [
    { id: "copilot-home", label: "Home", href: "/copilot", icon: Home },
    {
      id: "copilot-all",
      label: "All Copilots",
      href: "/copilot/all",
      icon: LayoutGrid,
    },
    {
      id: "copilot-templates",
      label: "Templates",
      href: "/copilot/templates",
      icon: LayoutTemplate,
    },
  ];

  // Resolved against `appsItems` so the bar cannot drift from the sidebar.
  // `.filter(Boolean)` guards the case where an id in BOTTOM_NAV_IDS no longer
  // matches an app — the slot simply disappears rather than crashing the bar.
  const bottomNavItems = BOTTOM_NAV_IDS.map((id) =>
    appsItems.find((item) => item.id === id),
  ).filter(Boolean);

  const bottomMenuLinks = [
    { label: "Profile Settings", href: "/profile", icon: User },
    { label: "Notifications", href: "/notifications", icon: Bell },
    { label: "Gallery", href: "/gallery", icon: Image },
    { label: "Connections", href: "/integrations", icon: ChainLink },
    { label: "Resell", href: "/resell", icon: ShoppingCart },
    { label: "Tutorial Videos", href: "/help/tutorial-videos", icon: Video },
    { label: "Plans And Billing", href: "/billing", icon: CreditCard },
    { label: "Help", href: "/help", icon: HelpCircle },
  ];
  // /help/tutorial-videos also sits under /help: light only the closest match.
  const activeBottomHref = bottomMenuLinks
    .map(({ href }) => href)
    .filter(isActive)
    .sort((a, b) => b.length - a.length)[0];

  // ── Link item ──────────────────────────────────────────────────
  // `active` is decided by the LIST (see renderNavList), not by the item, so a
  // parent route can hand the highlight to a more specific sibling.
  const renderNavItem = ({ id, href, icon: Icon, label, badge, count }, active) => {
    return (
      <Link
        key={id}
        href={href}
        // In the drawer, following a link should also dismiss the drawer —
        // otherwise the user arrives at the new page with the nav still over
        // it. The drawer owner supplies this; navigation itself is untouched.
        onClick={onNavigate}
        className={`
          group flex items-center gap-3 w-full rounded-xl px-3 py-2.5 text-[13px] font-medium
          transition-all duration-150
          ${active ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"}
          ${!isOpen ? "justify-center px-0" : ""}
        `}
        onMouseEnter={(e) => showTip(e, label, active)}
        onMouseLeave={hideTip}
        onFocus={(e) => showTip(e, label, active)}
        onBlur={hideTip}
      >
        {/* h-4.5 matters as much as w-4.5: lucide renders height="24" on the
            <svg>, so a width-only class leaves an 18px glyph letterboxed inside
            a 24px box — which is what made these rows read as crowded. */}
        <Icon
          className={`h-4.5 w-4.5 shrink-0 transition-transform duration-150 ${active ? "text-blue-600" : "text-gray-500 group-hover:text-gray-900"} ${!isOpen ? "group-hover:scale-110" : ""}`}
        />
        {isOpen && <span className="flex-1 truncate">{label}</span>}
        {isOpen && badge && (
          <span className="text-[10px] font-semibold bg-rose-500 text-white px-1.5 py-0.5 rounded-full leading-none">
            {badge}
          </span>
        )}
        {/* `!= null`, not truthiness: 0 is a real answer ("none connected")
            and must show; null means still loading, so nothing shows. */}
        {isOpen && count != null && (
          <span
            className={`min-w-5 text-center text-[10px] font-semibold px-1.5 py-0.5 rounded-full leading-none ${
              active ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-500"
            }`}
          >
            {count}
          </span>
        )}
      </Link>
    );
  };

  /** Render a nav list with exactly one item highlighted. */
  const renderNavList = (items) => {
    const activeHref = activeHrefIn(items);
    return items.map((item) => renderNavItem(item, item.href === activeHref));
  };

  /**
   * Apps list split under category headers (Overview / Set up / Make / …).
   * The active item is still resolved across the WHOLE list, so longest-match
   * keeps working between groups. Collapsed, a header has no room for its
   * label, so it becomes a short hairline between groups instead.
   */
  const renderGroupedNavList = (items) => {
    const activeHref = activeHrefIn(items);
    return APPS_GROUPS.map(({ id: groupId, label }, i) => {
      const groupItems = items.filter((item) => item.group === groupId);
      if (!groupItems.length) return null;
      return (
        <div key={groupId} className="flex flex-col gap-1">
          {isOpen ? (
            <p
              className={`px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400 ${i === 0 ? "" : "pt-3"}`}
            >
              {label}
            </p>
          ) : (
            i > 0 && <div className="mx-2 my-1.5 border-t border-gray-200" aria-hidden="true" />
          )}
          {groupItems.map((item) => renderNavItem(item, item.href === activeHref))}
        </div>
      );
    });
  };

  // ── Apps/Copilot tab switcher ──────────────────────────────────
  // Expanded: a segmented pill control. Collapsed: two stacked icon buttons
  // (labels come from the shared hover tooltip).
  //
  // Each tab is a real link to that tab's home — picking a tab both flips the
  // nav list AND lands you on its landing page, instead of leaving you on the
  // previous tab's page looking at a list you have to click again. `home` is
  // read from the lists above (`appsItems`/`copilotItems` first entry) so a
  // renamed route cannot leave a tab pointing somewhere stale.
  //
  // <Link> rather than a button: it keeps prefetch, middle-click and
  // ctrl+click working. `setActiveTab` still fires on click so the pill
  // highlights immediately — the route-following effect below would otherwise
  // only catch up once the navigation commits.
  const tabDefs = [
    {
      id: "apps",
      label: "Designs",
      icon: LayoutGrid,
      home: appsItems[0].href,
    },
    {
      id: "copilot",
      label: "Copilot",
      icon: Bot,
      home: copilotItems[0].href,
    },
  ];

  // Flip the pill straight away, and let the drawer close behind the link.
  const handleTabClick = (id) => {
    setActiveTab(id);
    onNavigate?.();
  };

  const renderTabs = () =>
    isOpen ? (
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-gray-200 bg-gray-100">
        {tabDefs.map(({ id, label, icon: Icon, home }) => {
          const active = activeTab === id;
          return (
            <Link
              key={id}
              href={home}
              onClick={() => handleTabClick(id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] cursor-pointer transition-all duration-150
                ${active ? "bg-surface text-gray-900 font-semibold shadow-sm" : "text-gray-500 font-medium hover:text-gray-900"}`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${active ? "text-blue-600" : ""}`}
              />
              {label}
            </Link>
          );
        })}
      </div>
    ) : (
      <div className="flex flex-col gap-1 p-1 rounded-xl border border-gray-200 bg-gray-100">
        {tabDefs.map(({ id, label, icon: Icon, home }) => {
          const active = activeTab === id;
          return (
            <Link
              key={id}
              href={home}
              onClick={() => handleTabClick(id)}
              onMouseEnter={(e) => showTip(e, label, active)}
              onMouseLeave={hideTip}
              onFocus={(e) => showTip(e, label, active)}
              onBlur={hideTip}
              className={`flex items-center justify-center rounded-lg py-1.5 cursor-pointer transition-all duration-150
                ${active ? "bg-surface shadow-sm" : "hover:bg-gray-200/60"}`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${active ? "text-blue-600" : "text-gray-500"}`}
              />
            </Link>
          );
        })}
      </div>
    );

  return (
    <>
      {/* ── Sidebar rail ──────────────────────────────────────────
          The same markup serves the desktop rail and the mobile drawer; only
          the outer classes differ. In the drawer it is always visible and
          always expanded, so it drops the `hidden lg:flex`, the width
          transition and the overlay positioning — the <Drawer> owns all of
          that. */}
      {/* Overlay mode: this placeholder holds the collapsed width in the
          layout flow so the floating panel never pushes the content aside. */}
      {overlayMode && !isDrawer && (
        <div className="hidden lg:block w-15 shrink-0" aria-hidden="true" />
      )}
      <nav
        onMouseEnter={overlayMode && !isDrawer ? () => setHovered(true) : undefined}
        onMouseLeave={overlayMode && !isDrawer ? () => setHovered(false) : undefined}
        className={`
          flex flex-col shrink-0 bg-surface overflow-hidden
          ${
            isDrawer
              ? "h-full w-64 max-w-full"
              : `hidden lg:flex h-[100dvh] border-r border-gray-200
                 transition-all duration-300 ease-in-out
                 ${overlayMode ? "fixed left-0 top-0 z-55" : ""}
                 ${overlayMode && isOpen ? "shadow-2xl" : ""}
                 ${isOpen ? "w-56" : "w-15"}`
          }
        `}
      >
        {/* Logo row */}
        <div
          className={`flex items-center h-16 shrink-0 border-b border-gray-200 cursor-pointer
            ${isOpen ? "px-4" : "justify-center px-0"}
          `}
          // Same deal as the nav links' `onNavigate`: the logo is a route to
          // "/" like any other, so in the drawer it has to dismiss the panel
          // too — otherwise home opens with the nav still sitting over it.
          // No-op on the desktop rail, where `onNavigate` isn't supplied.
          onClick={() => {
            router.push("/");
            onNavigate?.();
          }}
        >
          <img
            src="/logoblue.svg"
            alt="Logo"
            className="h-7 w-auto max-w-full object-contain"
            loading="lazy"
          />
          {/* An unclassed <strong> here rendered at the UA's bold + the
              inherited 16px body size, making it the heaviest thing in the
              sidebar. Explicit type keeps it a wordmark rather than a shout. */}
          {isOpen && (
            <span className="ml-2 min-w-0 truncate text-[15px] font-semibold tracking-tight text-gray-900">
              Creative Klux
            </span>
          )}

          {/* Close (drawer only) — the scrim, Escape and the swipe-back strip
              all dismiss the drawer already, but none of them are visible. On a
              phone the rail fills the screen edge to edge, so without this the
              only discoverable way out is a tap on the sliver of page beside it.
              stopPropagation matters: this button sits inside the logo row,
              which navigates to "/" — without it, closing also routes home. */}
          {isDrawer && onClose && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Close navigation menu"
              // -mr-2 pulls the 40px tap target's padding back over the row's
              // px-4, so the glyph still optically lines up with the edge.
              className="-mr-2 ml-auto flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 active:bg-gray-200"
            >
              <X className="h-5 w-5 shrink-0" />
            </button>
          )}
        </div>

        {/* Apps / Copilot tabs */}
        <div className={`shrink-0 pt-3 ${isOpen ? "px-3" : "px-2"}`}>
          {renderTabs()}
        </div>

        {/* Scrollable nav area — flat list for the active tab */}
        <div
          className={`hide-scrollbar flex-1 overflow-y-auto overflow-x-hidden py-3 flex flex-col gap-1 ${isOpen ? "px-3" : "px-2"}`}
          onScroll={hideTip}
        >
          {activeTab === "apps" ? (
            renderGroupedNavList(appsItems)
          ) : (
            <>
              {renderNavList(copilotItems)}
              {/* Favorites + Recents — colocated with the Copilot pages, since
                  every reason they change is a Copilot reason. Expanded only:
                  the collapsed rail has no room for a section label or a name,
                  so it keeps the two links above and nothing else. */}
              {isOpen && <CopilotNavSections onNavigate={onNavigate} />}
            </>
          )}
        </div>

        {/* Theme switcher (UI only) */}
        <div className="shrink-0 border-t border-gray-200">
          <ThemeSwitcher collapsed={!isOpen} />
        </div>

        {/* Bottom user area */}
        {/* Height is pinned to --ck-rail-foot (globals.css) rather than left to
            the content, because the home page's template rail lines its own
            hairlines up with this block's top border. Absolutely-positioned
            children (the popup, its backdrop) are out of flow and unaffected. */}
        <div
          ref={bottomMenuRef}
          className={`shrink-0 border-t border-gray-200 relative flex items-center h-(--ck-rail-foot) ${isOpen ? "px-3" : "px-2"}`}
        >
          {/* Backdrop — closes menu when clicking outside */}
          {showBottomMenu && (
            <div
              className="fixed inset-0 z-40"
              onClick={() => setShowBottomMenu(false)}
            />
          )}

          {/* Bottom popup menu */}
          {showBottomMenu && (
            <div
              style={
                isOpen
                  ? undefined
                  : { left: userMenuCoords.left, bottom: userMenuCoords.bottom }
              }
              className={`mb-2 bg-surface border border-gray-200 rounded-2xl shadow-xl z-50 ${
                isOpen ? "absolute bottom-full left-3 right-3" : "fixed w-56"
              }`}
            >
              {/* remove overflow-hidden here ^ */}
              <div className="py-1.5">
                {bottomMenuLinks.map(({ label, href, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    // Closes the popup AND, in the drawer, the drawer itself —
                    // otherwise navigating from the account menu leaves the
                    // whole nav sitting over the page you just opened.
                    onClick={() => {
                      setShowBottomMenu(false);
                      onNavigate?.();
                    }}
                    className={`flex items-center gap-3 px-4 py-2.5 text-[13px] transition-colors hover:bg-gray-100
              ${href === activeBottomHref ? "text-blue-600 font-semibold" : "text-gray-900 font-medium"}`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-gray-500" />
                    {label}
                  </Link>
                ))}
                <div className="border-t border-gray-200 mt-1 pt-1">
                  <button
                    onClick={() => {
                      setShowBottomMenu(false);
                      setShowLogoutModal(true);
                    }}
                    className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-[13px] font-medium text-red-500 hover:bg-red-50 w-full transition-colors"
                  >
                    <Power className="h-4 w-4 shrink-0" />
                    Logout
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* User button */}
          <button
            ref={userBtnRef}
            onClick={toggleBottomMenu}
            className={`
      flex items-center w-full rounded-xl transition-all duration-150 cursor-pointer
      ${showBottomMenu ? "bg-gray-100" : "hover:bg-gray-100"}
      ${isOpen ? "gap-3 px-3 py-2.5" : "justify-center px-0 py-2.5"}
    `}
          >
            <div className="h-8 w-8 rounded-full bg-linear-to-br from-blue-500 to-blue-600 flex items-center justify-center shrink-0 text-white text-xs font-bold shadow-sm">
              {(user?.username || "?").charAt(0).toUpperCase()}
            </div>
            {isOpen && (
              /* leading-4 on both lines, not leading-tight: it pins this stack
                 to exactly 32px so it matches the avatar beside it. Left to
                 leading-tight the pair measured 32.5px and quietly made the
                 expanded sidebar half a pixel taller than the collapsed one —
                 enough to knock the rail's hairlines off the sidebar's. */
              <div className="flex-1 text-left overflow-hidden">
                <p className="text-[13px] font-medium text-gray-900 truncate leading-4 capitalize">
                  {user?.username}
                </p>
                {/* The shimmer keeps the line's 16px while the package loads, so
                    the 32px stack described above doesn't shift. */}
                {packageLoading ? (
                  <span className="my-1 block h-2 w-16 animate-pulse rounded bg-gray-200" />
                ) : (
                  <p className="text-[11px] text-blue-500 font-medium truncate leading-4 capitalize">
                    {planName}
                  </p>
                )}
              </div>
            )}
            {isOpen && (
              <ChevronRight
                className={`h-4 w-4 text-gray-500 shrink-0 transition-transform duration-200 ${showBottomMenu ? "rotate-90" : "-rotate-90"}`}
              />
            )}
          </button>
        </div>
      </nav>

      {/* ── Collapsed sidebar hover label ──────────────────────────
          Rendered outside <nav> and fixed-positioned so the sidebar's
          overflow-hidden can't clip it. Purely decorative → pointer-events
          are off so it never steals the hover from the item beneath it. */}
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

      {/* ── Mobile Bottom Nav ──────────────────────────────────────
          FIVE fixed slots: the four destinations people actually open, plus
          "More".

          It used to render all eight app links plus an Account button in a
          horizontally-scrolling strip, which meant the last three were off
          screen and every label was clipped. A bottom bar only works when
          every slot is visible at once — past about five, the thing to reach
          for is a drawer, not more scrolling.

          "More" opens the SAME drawer as the header's hamburger, so there is
          one place holding the rest of the navigation rather than a second
          menu that has to be kept in step with the sidebar. That is also why
          the old Account popup is gone: the drawer carries the full account
          block, the theme switcher and the Apps/Copilot tabs already.

          Not rendered inside the drawer — the drawer IS this bar's overflow. */}
      {!isDrawer && (
        <nav
          className="fixed bottom-0 left-0 right-0 z-40 flex items-stretch bg-surface border-t border-gray-200 h-nav pb-(--ck-safe-b) lg:hidden"
          aria-label="Primary"
        >
          {bottomNavItems.map(({ id, label, short, icon: Icon, href }) => (
            <Link
              key={id}
              href={href}
              // basis-0 + flex-1: five equal slots regardless of label length,
              // so the bar can never overflow and never needs to scroll.
              className={`flex flex-1 basis-0 flex-col items-center justify-center gap-0.5 px-1 ${
                isActive(href) ? "text-blue-600" : "text-gray-500"
              }`}
              // The visible caption is abbreviated, so the full name has to
              // reach assistive tech some other way.
              aria-label={label}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="w-full truncate text-center text-2xs font-medium leading-none">
                {short || label}
              </span>
            </Link>
          ))}

          <button
            onClick={onOpenNav}
            aria-label="Open navigation menu"
            className="flex flex-1 basis-0 cursor-pointer flex-col items-center justify-center gap-0.5 px-1 text-gray-500"
          >
            <MoreHorizontal className="h-5 w-5 shrink-0" />
            <span className="w-full truncate text-center text-2xs font-medium leading-none">
              More
            </span>
          </button>
        </nav>
      )}

      <LogoutModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={handleLogout}
      />
    </>
  );
};

export default Sidebar;
