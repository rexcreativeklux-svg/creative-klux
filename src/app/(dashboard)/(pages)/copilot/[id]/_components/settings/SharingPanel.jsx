"use client";

/**
 * Sharing & access — who can reach this copilot, and the link to hand them.
 *
 * Copilots belong to a brand, and everyone on that brand's team can open and
 * use them (the backend scopes every copilot route to the active brand). So
 * access is managed where the team is: Brand Settings › Members. This panel
 * says that plainly, gives the copilot's link, and sends "Invite people" there.
 */

import Link from "next/link";
import { Users, UserPlus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Section, CopyField, PanelActions } from "./settingsUi";

export default function SharingPanel({ copilot }) {
  const { activeBrand } = useAuth();
  const brandName = activeBrand?.name || "this brand";

  const link =
    typeof window === "undefined"
      ? ""
      : `${window.location.origin}/copilot/${copilot.id}`;

  return (
    <div className="flex flex-col gap-6">
      <Section
        title="Who can use this copilot"
        description="Copilots belong to a brand, so everyone on the brand's team can open them, chat with them and run their workflows."
      >
        <div className="flex items-start gap-3 rounded-xl border border-gray-200 px-4 py-4">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Users className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-900">Everyone on {brandName}</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-gray-500">
              It runs on the brand&apos;s credits, whoever is chatting.
            </p>
          </div>
        </div>
      </Section>

      <Section
        title="Link"
        description="Send it to a teammate on this brand to open this copilot directly."
      >
        <CopyField label="Copilot link" value={link} />
      </Section>

      <Section
        title="People with access"
        description="Add or remove people in Brand Settings › Members."
      >
        <PanelActions>
          <Link
            href="/brand/manage?tab=members"
            className="flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
          >
            <UserPlus className="h-4 w-4" />
            Invite people
          </Link>
        </PanelActions>
      </Section>
    </div>
  );
}
