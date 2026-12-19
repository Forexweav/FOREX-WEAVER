"use client";

import { useEffect, useRef, useState } from "react";

export function DashboardVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [needsTap, setNeedsTap] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let active = true;

    const start = async () => {
      try {
        video.muted = true;
        await video.play();
        if (active) setNeedsTap(false);
      } catch {
        if (active) setNeedsTap(true);
      }
    };

    void start();
    const onPause = () => {
      if (active && !video.ended) setNeedsTap(true);
    };
    video.addEventListener("pause", onPause);
    return () => {
      active = false;
      video.removeEventListener("pause", onPause);
    };
  }, []);

  const play = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      video.muted = true;
      await video.play();
      setNeedsTap(false);
    } catch {
      setNeedsTap(true);
    }
  };

  return (
    <>
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-contain object-center"
        src="/VID-20261219-WA0127.mp4"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      />
      {needsTap && (
        <button
          type="button"
          onClick={play}
          className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/60 bg-black/80 px-5 py-3 text-sm font-semibold text-white shadow-xl"
        >
          ▶ Tap to play background video
        </button>
      )}
    </>
  );
}
