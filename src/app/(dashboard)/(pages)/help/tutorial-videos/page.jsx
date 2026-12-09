"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Video, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Skeleton from "@/app/(components)/skeletons/Skeleton";
import { SkeletonCardGrid } from "@/app/(components)/skeletons/PageSkeleton";
import { timeAgo } from "./_lib/tutorials";
import { FreeBadge, PlayDot, YoutubeThumb } from "./_components/TutorialParts";

export default function TutorialVideos() {
  const [search, setSearch] = useState("");
  const { tutorialVideos, tutorialVideosLoading, tutorialVideosError, fetchTutorialVideos } =
    useAuth();

  // The dashboard loads the tutorials on sign-in; fetch here only when they
  // aren't in yet. Until that first answer, show the skeleton rather than
  // flashing "No tutorials found".
  const [fetched, setFetched] = useState(false);
  useEffect(() => {
    if (tutorialVideos.length > 0) return;
    fetchTutorialVideos().finally(() => setFetched(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ready = fetched || tutorialVideos.length > 0 || !!tutorialVideosError;

  const q = search.trim().toLowerCase();
  const filtered = q
    ? tutorialVideos.filter(
        (v) =>
          v.title?.toLowerCase().includes(q) || v.description?.toLowerCase().includes(q),
      )
    : tutorialVideos;

  const count = search
    ? `${filtered.length} result${filtered.length === 1 ? "" : "s"} for "${search}"`
    : `${tutorialVideos.length} tutorial${tutorialVideos.length === 1 ? "" : "s"} available`;

  const loading = tutorialVideosLoading || !ready;

  return (
    <div className="min-h-full px-gutter py-4">
      {/* Header + search */}
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Tutorial Videos</h1>
          <p className="mt-1 text-sm text-gray-500">
            Explore detailed guides and step-by-step lessons to get the most out of Creative
            Klux
          </p>
        </div>
        <div className="relative w-full md:w-72 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            className="w-full rounded-lg border border-gray-200 bg-surface py-2.5 pl-9 pr-9 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              title="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-gray-400 hover:text-gray-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {tutorialVideosError && !loading && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          <span>{tutorialVideosError}</span>
          <button
            type="button"
            onClick={() => fetchTutorialVideos()}
            className="cursor-pointer rounded-lg bg-blue-600 px-4 py-1.5 text-white hover:bg-blue-700"
          >
            Try Again
          </button>
        </div>
      )}

      {loading ? (
        <>
          <Skeleton className="mb-6 h-4 w-40" />
          <SkeletonCardGrid
            count={6}
            aspect="aspect-video"
            columns="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
            gap="gap-6"
          />
        </>
      ) : (
        <>
          {!tutorialVideosError && <p className="mb-6 text-sm text-gray-500">{count}</p>}
          {filtered.length === 0 ? (
            !tutorialVideosError && <NoResults searching={!!search} />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((video) => (
                <VideoCard key={video.id} video={video} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function VideoCard({ video }) {
  return (
    <Link
      href={`/help/tutorial-videos/${video.id}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="relative aspect-video overflow-hidden bg-black">
        <YoutubeThumb
          video={video}
          quality="mqdefault"
          className="transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute right-3 top-3">
          <FreeBadge />
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <PlayDot
            size="w-10 h-10 group-hover:w-14 group-hover:h-14"
            icon="w-4 h-4 group-hover:w-6 group-hover:h-6"
            className="opacity-80 shadow transition-all duration-200 group-hover:opacity-100 group-hover:shadow-xl"
          />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-bold text-gray-900 transition-colors group-hover:text-blue-600">
          {video.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-gray-500">
          {video.description?.replace(/\r?\n/g, " ")}
        </p>
        <div className="mt-auto flex items-center justify-between pt-3 text-[10px]">
          <span className="text-gray-400">{timeAgo(video.created_at)}</span>
          <span className="font-medium tracking-wide text-blue-600">WATCH NOW →</span>
        </div>
      </div>
    </Link>
  );
}

function NoResults({ searching }) {
  return (
    <div className="flex flex-col items-center py-20 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
        <Video className="h-8 w-8 text-gray-400" />
      </div>
      <p className="font-medium text-gray-600">No tutorials found</p>
      <p className="mt-1 text-sm text-gray-400">
        {searching ? "Try a different search term" : "No tutorials available yet"}
      </p>
    </div>
  );
}
