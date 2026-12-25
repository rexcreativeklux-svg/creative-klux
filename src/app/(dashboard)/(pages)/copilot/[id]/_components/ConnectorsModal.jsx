"use client";

/**
 * ConnectorsModal — the browse-everything dialog behind BOTH "Add Connector"
 * and "Browse all" on the Plugins screen.
 *
 * One dialog for both, because they are the same request: the header button is
 * "I know I want to add something", the link is "show me the rest", and they
 * land on the same catalog. Two dialogs would be two things to keep in step for
 * no difference the user can name.
 *
 * Apps / MCP tabs, search, a category filter, a sort menu, the grid, and the
 * "Request a connector" line under it.
 *
 * ⚠️ UI ONLY — the backend decides how a copilot's integrations work, so
 * Request a connector emails the request to support (POST copilot/connector-requests).
 * Search, the filter and the sort are real, because they only touch the catalog
 * that is already here.
 */

import { useState } from "react";
import { Search, ArrowUpDown } from "lucide-react";
import ResponsiveModal from "@/app/(components)/ui/ResponsiveModal";
import {
  CONNECTORS,
  CONNECTOR_CATEGORIES,
  CONNECTOR_SORTS,
} from "../../_data/connectors";
import ConnectorCard from "./ConnectorCard";
import DropdownMenu from "../../_components/DropdownMenu";

// MCP servers come back as a tab once a copilot can actually use one.
const TABS = ["Apps"];

/**
 * @param {Object} props
 * @param {boolean} props.isOpen
 * @param {() => void} props.onClose
 * @param {() => void} props.onRequest  "Request a connector" — the page swaps
 *   this dialog for the request form rather than stacking one on the other.
 * @param {(connector: Object) => void} props.onConnectPlatform  Connects the app
 *   for the whole brand — the same integration the /integrations page manages.
 *   See useBrandIntegrations.
 * @param {Map<string, Object>} [props.connectedBy]  platform id → integration row.
 * @param {(integrationId: string|number) => void} [props.onDisconnect]
 * @param {string} [props.connectingId]     Platform whose handshake is open.
 * @param {string|number} [props.disconnectingId]  Integration being removed.
 */
export default function ConnectorsModal({
  isOpen,
  onClose,
  onRequest,
  onConnectPlatform,
  connectedBy,
  onDisconnect,
  connectingId,
  disconnectingId,
}) {
  const [tab, setTab] = useState("Apps");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState(CONNECTOR_SORTS[0].label);

  const term = query.trim().toLowerCase();
  const active = CONNECTOR_SORTS.find((s) => s.label === sort);

  let visible = CONNECTORS.filter(
    (connector) =>
      (category === "All" || connector.category === category) &&
      (!term ||
        connector.name.toLowerCase().includes(term) ||
        connector.description.toLowerCase().includes(term)),
  );
  // The catalog's own order IS "Most popular", so a sort either replaces it, or
  // reverses it for "Newest" — see the ⚠️ in _data/connectors.js.
  if (active?.compare) visible = [...visible].sort(active.compare);
  else if (active?.reverse) visible = [...visible].reverse();

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Connectors"
      size="3xl"
      fullHeightSheet
    >
      <p className="-mt-1 text-sm text-gray-500">
        Connect your copilot to the apps and services you already use.
      </p>

      {/* ── Tabs (drawn only when there is more than one) ───────── */}
      {TABS.length > 1 && (
      <div className="mt-5 flex items-center gap-6 border-b border-gray-200">
        {TABS.map((name) => {
          const on = tab === name;
          return (
            <button
              key={name}
              onClick={() => setTab(name)}
              aria-pressed={on}
              className={`-mb-px border-b-2 pb-2.5 text-sm transition-colors cursor-pointer ${
                on
                  ? "border-blue-600 text-gray-900 font-semibold"
                  : "border-transparent text-gray-500 font-medium hover:text-gray-900"
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>
      )}

      {tab === "Apps" ? (
        <>
          {/* ── Toolbar ─────────────────────────────────────────── */}
          <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-lg border border-gray-300 bg-surface px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-gray-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search connectors..."
                className="w-full bg-transparent text-sm text-gray-900 placeholder-gray-400 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <DropdownMenu
                trigger={category}
                items={CONNECTOR_CATEGORIES.map((name) => ({
                  label: name,
                  selected: name === category,
                  onClick: () => setCategory(name),
                }))}
              />
              <DropdownMenu
                heading="Sort by"
                trigger={
                  <>
                    <ArrowUpDown className="h-4 w-4 text-gray-400" />
                    {sort}
                  </>
                }
                items={CONNECTOR_SORTS.map((option) => ({
                  label: option.label,
                  selected: option.label === sort,
                  onClick: () => setSort(option.label),
                }))}
              />
            </div>
          </div>

          {/* ── Grid ────────────────────────────────────────────── */}
          {visible.length ? (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              {visible.map((connector) => (
                <ConnectorCard
                  key={connector.id}
                  platform={connector}
                  stacked
                  onConnect={() => onConnectPlatform(connector)}
                  // Same connected state the grid behind this dialog shows —
                  // browsing the catalog should not offer to connect something
                  // that already is.
                  connected={connectedBy?.get(connector.id)}
                  onDisconnect={() =>
                    onDisconnect?.(connectedBy?.get(connector.id)?.id)
                  }
                  // Without this the button sits inert while the provider's
                  // window is open — and the second click that invites starts a
                  // second handshake.
                  busy={
                    connectingId === connector.id ||
                    (disconnectingId != null &&
                      disconnectingId === connectedBy?.get(connector.id)?.id)
                  }
                />
              ))}
            </div>
          ) : (
            <p className="mt-8 text-center text-sm text-gray-500">
              No connectors match “{query}”.
            </p>
          )}

          {/* ── Footer line ─────────────────────────────────────── */}
          {/* Inside the scroll area rather than the modal's sticky footer: it is
              the end of the list, not an action on the dialog. */}
          <p className="mt-6 border-t border-gray-200 pt-5 text-center text-sm text-gray-500">
            Can&apos;t find what you need?{" "}
            <button
              onClick={onRequest}
              className="font-medium text-gray-900 underline underline-offset-2 hover:text-blue-600 transition-colors cursor-pointer"
            >
              Request a connector
            </button>
          </p>
        </>
      ) : (
        null
      )}
    </ResponsiveModal>
  );
}
