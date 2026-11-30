"use client";

// The number of autopilot changes waiting for the owner — the count beside
// "Ads autopilot" in the Ad Intelligence sub-nav. Read from `GET /ads-autopilot`
// (`waiting`), again when the brand changes, when the page reports a change
// (AUTOPILOT_CHANGED), and every 60 s while the tab is visible.
// null while loading or on error, so the nav shows nothing rather than a wrong 0.

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AUTOPILOT_CHANGED, fetchAutopilot } from "@/(lib)/adsAutopilotApi";

export default function useAutopilotWaiting() {
  const { activeBrandId, token } = useAuth();
  const [waiting, setWaiting] = useState(null);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      fetchAutopilot({ brandId: activeBrandId })
        .then((r) => alive && setWaiting(typeof r?.waiting === "number" ? r.waiting : null))
        .catch(() => alive && setWaiting(null));
    };
    load();
    const t = setInterval(load, 60_000);
    window.addEventListener(AUTOPILOT_CHANGED, load);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener(AUTOPILOT_CHANGED, load);
    };
  }, [activeBrandId, token]);

  return waiting;
}
