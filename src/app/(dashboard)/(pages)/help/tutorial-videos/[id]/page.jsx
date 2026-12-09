"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircle, ChevronLeft, MonitorPlay } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Skeleton from "@/app/(components)/skeletons/Skeleton";
import { getEmbedUrl, getWatchUrl, timeAgo } from "../_lib/tutorials";
import { FreeBadge, PlayDot, YoutubeThumb } from "../_components/TutorialParts";

// Keyed by id, so moving to another video (e.g. from More Tutorials) starts
// with a clean loading state.
export default function TutorialVideo() {
  const { id } = useParams();
  return <TutorialVideoView key={id} id={id} />;
}

function TutorialVideoView({ id }) {
  const { tutorialVideos, fetchTutorialVideos, fetchTutorialVideoById } = useAuth();

  const [video, setVideo] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  // GET /tutorial-videos/{id} for this video, and the list for "More Tutorials"
  // (reused when the dashboard already loaded it). If the single-video route
  // fails, the same video from the list is used instead, so the page still
  // opens; the route's error only shows when the list doesn't have it either.
  useEffect(() => {
    let live = true;
    const list =
      tutorialVideos.length > 0 ? Promise.resolve(tutorialVideos) : fetchTutorialVideos();
    fetchTutorialVideoById(id)
      .catch(async (e) => {
        const found = (await list).find((v) => String(v.id) === String(id));
        if (found) return found;
        throw e;
      })
      .then((v) => live && setVideo(v))
      .catch((e) => live && setError(e.message || "Failed to load tutorial video."))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const related = tutorialVideos.filter((v) => String(v.id) !== String(id)).slice(0, 5);

  if (error) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center px-gutter py-20 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
          <AlertCircle className="h-8 w-8 text-red-500" />
        </div>
        <p className="font-medium text-gray-700">{error}</p>
        <Link
          href="/help/tutorial-videos"
          className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
        >
          Back to Tutorials
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-full px-gutter py-4">
      {loading || !video ? (
        <Skeleton className="h-20 w-full rounded-none" />
      ) : (
        <div className="bg-blue-600 px-4 py-6 text-center">
          <h1 className="text-2xl font-bold text-white lg:text-3xl">{video.title}</h1>
        </div>
      )}

      <Link
        href="/help/tutorial-videos"
        className="mt-8 mb-6 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-blue-700 hover:underline"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to all tutorials
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          {loading || !video ? (
            <>
              <Skeleton className="aspect-video w-full rounded-lg" />
              <Skeleton className="h-40 w-full rounded-2xl" tone="soft" />
            </>
          ) : (
            <>
              <Player video={video} />
              <About video={video} />
            </>
          )}
        </div>
        <Related videos={related} />
      </div>
    </div>
  );
}

// The thumbnail with a play button; clicking swaps in the YouTube player, so
// the page doesn't load the player until it's wanted.
function Player({ video }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="overflow-hidden rounded-lg border border-gray-100 bg-black shadow-sm">
      <div className="relative aspect-video">
        {playing ? (
          <iframe
            src={getEmbedUrl(video, { autoplay: true })}
            title={video.title}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 cursor-pointer"
            aria-label={`Play ${video.title}`}
          >
            <YoutubeThumb video={video} quality="maxresdefault" />
            <div className="absolute inset-0 bg-black/20 transition-colors group-hover:bg-black/30" />
            <div className="absolute right-4 top-4">
              <FreeBadge large />
            </div>
            <div className="absolute inset-0 flex items-center justify-center">
              <PlayDot
                size="w-20 h-20"
                icon="w-9 h-9"
                className="shadow-2xl transition-transform duration-200 group-hover:scale-110"
              />
            </div>
          </button>
        )}
      </div>
    </div>
  );
}

function About({ video }) {
  const lines = (video.description || "").split(/\r?\n/).filter(Boolean);
  const watchUrl = getWatchUrl(video);

  return (
    <div className="rounded-2xl border border-gray-100 bg-surface p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-lg font-bold text-gray-900">About this tutorial</h2>
        <span className="text-xs text-gray-400">{timeAgo(video.created_at, true)}</span>
      </div>
      <div className="flex flex-col gap-3 text-sm leading-relaxed text-gray-600">
        {lines.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      {watchUrl && (
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-red-600 hover:text-red-700"
        >
          <MonitorPlay className="h-5 w-5" />
          Watch on YouTube
        </a>
      )}
    </div>
  );
}

function Related({ videos }) {
  return (
    <div className="flex flex-col">
      <h2 className="mb-4 font-bold text-gray-900">More Tutorials</h2>
      {videos.length === 0 ? (
        <p className="text-sm text-gray-400">No other tutorials available.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {videos.map((v) => (
            <Link
              key={v.id}
              href={`/help/tutorial-videos/${v.id}`}
              className="group flex items-start gap-3 rounded-lg border border-gray-100 bg-surface p-3 hover:border-gray-200"
            >
              <div className="relative h-18 w-28 shrink-0 overflow-hidden rounded-lg bg-black">
                <YoutubeThumb
                  video={v}
                  quality="mqdefault"
                  className="transition-transform duration-200 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <PlayDot size="w-7 h-7" icon="w-3 h-3" className="opacity-80" />
                </div>
              </div>
              <div className="min-w-0">
                <h3 className="line-clamp-2 text-xs font-semibold text-gray-900 group-hover:text-blue-600">
                  {v.title}
                </h3>
                <p className="mt-1 text-[10px] text-gray-400">{timeAgo(v.created_at, true)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
      <Link
        href="/help/tutorial-videos"
        className="mt-4 rounded-xl border border-blue-200 py-2.5 text-center text-sm font-medium text-blue-600 hover:bg-blue-50"
      >
        View All Tutorials
      </Link>
    </div>
  );
}
