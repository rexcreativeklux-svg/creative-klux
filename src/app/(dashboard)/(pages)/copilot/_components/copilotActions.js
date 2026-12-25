"use client";

/**
 * buildCopilotActions — the ⋯ menu for ONE copilot, in one place.
 *
 * Both the grid card and (when it grows one) the sidebar row open the same
 * shared {@link ResultActionsMenu}, so the only thing that needs sharing is the
 * ordered action list. Building it here means the menu cannot end up with a
 * different order, a different icon, or a "Delete" that skips the store on one
 * surface and not the other.
 *
 * ⚠️ THERE IS NO API YET. The actions split three ways:
 *   • real, and local — favorite / clone / delete mutate the mock store, so the
 *     sidebar reflects them the moment the card does;
 *   • real, and browser-side — Copy copilot ID hits the clipboard;
 *   • real, and server-backed — favourite, rename, clone and delete;
 *   • honest placeholders — sharing and settings still need endpoints, and say
 *     so in a toast rather than silently doing nothing.
 * A dead menu item the user clicks twice before giving up is worse than one that
 * tells them what it is waiting for.
 */

import {
  Star,
  StarOff,
  Share2,
  Pencil,
  CopyPlus,
  Hash,
  Settings,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  toggleFavorite,
  cloneCopilot,
  removeCopilot,
  reportFailure,
} from "../_data/copilots";

/**
 * Run a write and say what happened.
 *
 * ⚠️ THE SUCCESS TOAST WAITS FOR THE SERVER. These used to fire immediately
 * beside a local array mutation, which was honest while the store was a mock and
 * is a lie now that it is a request — "deleted" next to a row that came back is
 * worse than no message at all.
 */
const run = (promise, done, failed) =>
  Promise.resolve(promise)
    .then(() => toast.success(done))
    .catch((err) => reportFailure(err, failed));

/**
 * Open a copilot's settings sheet on a panel. The workspace reads ?settings=
 * when it mounts (see CopilotWorkspaceLayout), so this works from any list.
 */
const openSettings = (id, panel) => {
  window.location.assign(`/copilot/${id}?settings=${panel}`);
};

/**
 * @param {Object} copilot A row from ../_data/copilots.
 * @param {Object} [handlers]
 * @param {(copilot: Object) => void} [handlers.onRename]  Puts the row's title
 *   into an editable field. Passed in rather than handled here because the field
 *   belongs to whichever list drew the row — see useInlineRename. Without it,
 *   Rename says it is still waiting on the backend, which is now only true of
 *   the items that genuinely are.
 * @returns {Array} Items for <ResultActionsMenu actions={…} />.
 */
export function buildCopilotActions(copilot, { onRename } = {}) {
  const { id, name, favorite } = copilot;
  return [
    // No "Move to folder" — folders have no endpoint, and a menu item that only
    // ever says "coming soon" costs a row at the top of every copilot's menu.
    {
      label: favorite ? "Remove from favorites" : "Add to favorites",
      icon: favorite ? StarOff : Star,
      onClick: () =>
        run(
          toggleFavorite(id),
          favorite
            ? `${name} removed from favorites`
            : `${name} added to favorites`,
          "Couldn't update favorites",
        ),
    },
    {
      // Copilots belong to the brand, so anyone on its team can open the link.
      label: "Share",
      icon: Share2,
      onClick: () => {
        navigator.clipboard.writeText(`${window.location.origin}/copilot/${id}`);
        toast.success("Link copied — anyone on this brand's team can open it");
      },
    },
    { separator: true },
    {
      label: "Rename",
      icon: Pencil,
      onClick: () =>
        onRename ? onRename(copilot) : openSettings(id, "personalization"),
    },
    {
      label: "Clone copilot",
      icon: CopyPlus,
      onClick: () =>
        run(cloneCopilot(id), `${name} cloned`, "Couldn't clone this copilot"),
    },
    {
      label: "Copy copilot ID",
      icon: Hash,
      onClick: () => {
        navigator.clipboard.writeText(id);
        toast.success("Copilot ID copied");
      },
    },
    {
      label: "Copilot settings",
      icon: Settings,
      onClick: () => openSettings(id, "general"),
    },
    { separator: true },
    {
      label: "Delete",
      icon: Trash2,
      danger: true,
      onClick: () =>
        run(removeCopilot(id), `${name} deleted`, "Couldn't delete this copilot"),
    },
  ];
}
