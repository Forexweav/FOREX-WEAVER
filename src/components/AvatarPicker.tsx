"use client";

import { useEffect, useRef, useState } from "react";

export function AvatarPicker({ currentSrc, username }: { currentSrc?: string | null; username: string }) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function choose(file?: File) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setFileName("Choose a PNG, JPEG or WebP image.");
      setPreview(null);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFileName("That photo is larger than 2 MB. Please choose a smaller one.");
      setPreview(null);
      return;
    }
    setFileName(file.name);
    setPreview(URL.createObjectURL(file));
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        {preview || currentSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview ?? currentSrc ?? ""} alt="Profile photo preview" className="h-20 w-20 rounded-full border-2 border-slate-300 object-cover dark:border-slate-700" />
        ) : (
          <div aria-hidden className="flex h-20 w-20 items-center justify-center rounded-full bg-weaver-600 text-2xl font-bold text-white">{username[0]?.toUpperCase() ?? "U"}</div>
        )}
        <div className="min-w-0">
          <p className="font-semibold">@{username}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Choose a profile photo</p>
        </div>
      </div>

      <input ref={galleryRef} type="file" name="avatar" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => choose(event.currentTarget.files?.[0])} />
      <input ref={cameraRef} type="file" name="avatar" accept="image/*" capture="environment" className="sr-only" onChange={(event) => choose(event.currentTarget.files?.[0])} />

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" onClick={() => galleryRef.current?.click()}>Upload a photo</button>
        <button type="button" className="btn-secondary" onClick={() => cameraRef.current?.click()}>Take a photo</button>
      </div>
      <p aria-live="polite" className="text-xs text-slate-500 dark:text-slate-400">
        {fileName || "PNG, JPEG or WebP · Maximum 2 MB. On supported phones, Take a photo opens your camera."}
      </p>
    </div>
  );
}
