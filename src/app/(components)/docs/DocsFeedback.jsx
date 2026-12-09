"use client";

/**
 * DocsFeedback — "Was this page helpful?" under every article.
 *
 * There is no feedback endpoint yet, so the vote is logged and the row thanks
 * the reader; when one exists, only `submitVote` changes. A "No" also offers the
 * way out that matters — a real person — rather than leaving someone who just
 * said the page failed them with nowhere to go.
 */

import { useState } from "react";
import Link from "next/link";
import { ThumbsDown, ThumbsUp } from "lucide-react";

const BUTTON =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-surface px-3 py-1.5 text-xs font-semibold text-gray-500 transition-colors hover:border-blue-300 hover:text-[#1447e6]";

export default function DocsFeedback({ slug, title }) {
  const [vote, setVote] = useState(null);

  const submitVote = (value) => {
    setVote(value);
    console.log(`👍 Docs feedback — ${value} on "${title}" (${slug})`);
  };

  return (
    <div className="mt-12 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-gray-50 px-5 py-4">
      {vote ? (
        <p className="text-sm text-gray-600">
          Thanks — that helps us decide what to rewrite next.
          {vote === "no" && (
            <>
              {" "}
              In the meantime,{" "}
              <Link
                href="/community-and-support"
                className="font-semibold text-[#1447e6] hover:text-[#0f3bbf]"
              >
                ask a real person
              </Link>
              .
            </>
          )}
        </p>
      ) : (
        <>
          <p className="text-sm font-semibold text-gray-900">
            Was this page helpful?
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => submitVote("yes")} className={BUTTON}>
              <ThumbsUp className="h-3.5 w-3.5" />
              Yes
            </button>
            <button type="button" onClick={() => submitVote("no")} className={BUTTON}>
              <ThumbsDown className="h-3.5 w-3.5" />
              No
            </button>
          </div>
        </>
      )}
    </div>
  );
}
