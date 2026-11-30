"use client";

// /smart-inbox — every DM and comment in one place. See SmartInbox.jsx.
// Suspense: SmartInbox reads ?c= with useSearchParams, which needs a boundary.
import { Suspense } from "react";
import SmartInbox from "@/app/(components)/smart/SmartInbox";

export default function SmartInboxPage() {
  return (
    <Suspense>
      <SmartInbox />
    </Suspense>
  );
}
