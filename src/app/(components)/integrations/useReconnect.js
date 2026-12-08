"use client";

// app/(components)/integrations/useReconnect.js
// ─────────────────────────────────────────────────────────────────────────────
// Open one network's connect flow from anywhere — for a server message that
// starts with "Reconnect…" (Dec 6 2026 doc). Same server-side OAuth as the
// Connections page; an account chooser, if the network needs one, is finished
// there. Reports the outcome in the server's own words.

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { toApiPlatform } from "@/(lib)/creativesApi";
import { invalidate } from "@/(lib)/requestCache";
import { runServerOAuth } from "./serverOAuth";

export default function useReconnect() {
  const { activeBrandId, connectIntegrationProvider } = useAuth();
  const [reconnecting, setReconnecting] = useState(null);

  const reconnect = useCallback(
    async (platform) => {
      if (!activeBrandId) return toast.error("Select a brand first.");
      setReconnecting(platform);
      try {
        const result = await runServerOAuth(() => connectIntegrationProvider(toApiPlatform(platform), activeBrandId));
        if (result.status === "blocked") toast.error("Allow pop-ups for this site, then try again.");
        else if (result.status === "error") toast.error(result.message);
        else if (result.status === "success") {
          invalidate("integrations|");
          invalidate("social-profiles|");
          if (result.needsSelection) toast.info(`${result.message || "Connected"} — choose the account in Connections to finish.`);
          else toast.success(result.message || "Connected");
        }
        return result;
      } finally {
        setReconnecting(null);
      }
    },
    [activeBrandId, connectIntegrationProvider],
  );

  return { reconnect, reconnecting };
}
