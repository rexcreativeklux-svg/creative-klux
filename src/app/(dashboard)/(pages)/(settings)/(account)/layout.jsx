"use client";

/**
 * Settings section layout (/profile, /notifications, /billing, /api-keys,
 * /webhooks and /webhooks/[id])
 * Same shell as Ad Intelligence: the tabs sit in SectionLayout's left panel
 * and the open tab's page fills the rest. (account) is a route group, so the
 * URLs are unchanged.
 *
 * ⚠️ These routes are also listed in SECONDARY_SIDEBAR_ROUTES in
 * (dashboard)/layout.js — keep the two in step.
 */

import SectionLayout from "@/app/(components)/SectionLayout";
import { Bell, CreditCard, KeyRound, User, Webhook } from "lucide-react";

const NAV_ITEMS = [
  { label: "Profile", href: "/profile", icon: User },
  { label: "Notification settings", href: "/notifications", icon: Bell },
  { label: "Plan and Billing", href: "/billing", icon: CreditCard },
  { label: "API keys", href: "/api-keys", icon: KeyRound, group: "Developers" },
  { label: "Webhooks", href: "/webhooks", icon: Webhook, group: "Developers" },
];

export default function SettingsLayout({ children }) {
  return (
    <SectionLayout title="Settings" items={NAV_ITEMS}>
      {children}
    </SectionLayout>
  );
}
