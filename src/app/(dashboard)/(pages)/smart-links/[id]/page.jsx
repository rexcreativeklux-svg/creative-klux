"use client";

// /smart-links/[id] — the SmartLink editor. See LinkEditor.jsx.
// Suspense: the editor reads ?tab= with useSearchParams.
import { Suspense, use } from "react";
import LinkEditor from "@/app/(components)/smart/LinkEditor";
import KluxLoader from "@/app/(components)/KluxLoader";

export default function SmartLinkEditorPage({ params }) {
  const { id } = use(params);
  // key: opening another SmartLink (e.g. after Duplicate) starts a fresh editor.
  return (
    <Suspense fallback={<div className="ck-home"><KluxLoader label="Opening your SmartLink" /></div>}>
      <LinkEditor key={id} id={id} />
    </Suspense>
  );
}
