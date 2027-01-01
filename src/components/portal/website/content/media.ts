"use client";

import { useEffect, useState } from "react";
import { shrinkImage } from "@/lib/portal/image";
import { newId, type PortalStore } from "@/lib/portal/store";
import type { WebsiteMedia } from "@/lib/portal/types";
import { mediaUrl, type MediaValue } from "@/lib/website-content";
import { usePortal } from "../../PortalProvider";

/** The most one file may weigh: the storage plan's limit. */
export const MAX_FILM_BYTES = 50 * 1024 * 1024;
export const FILM_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

/** Where the portal shows a media file: the site's own address when live, the browser's copy in the demo. */
export function useMediaSrc(src: string | null | undefined) {
  const { store, mode } = usePortal();
  const direct = src && (mode === "live" || src.startsWith("/")) ? mediaUrl(src) : null;
  const [blob, setBlob] = useState<{ src: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!src || direct) return;
    let alive = true;
    void store.fileUrl("website", src).then((url) => alive && setBlob({ src, url }));
    return () => {
      alive = false;
    };
  }, [src, direct, store]);
  return direct ?? (blob && blob.src === src ? blob.url : null);
}

export const asValue = (m: WebsiteMedia): MediaValue => ({ src: m.path, kind: m.kind, poster: m.poster_path, width: m.width, height: m.height, alt: { fa: m.alt_fa ?? "", en: m.alt_en ?? "" } });

export function readableSize(bytes: number | null | undefined, fa: boolean) {
  if (!bytes) return "";
  const mb = bytes / 1024 / 1024;
  const text = mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return fa ? text.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : text;
}

type Uploaded = { ok: true; row: WebsiteMedia } | { ok: false; reason: "type" | "size" | "upload" | "save" };

async function imageSize(file: Blob) {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return { width: null, height: null };
  }
}

/** Opens a film in the browser to read its size and length, and takes a still from it. */
function filmDetails(file: File): Promise<{ width: number | null; height: number | null; duration: number | null; poster: File | null }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    let done = false;
    const finish = (poster: File | null) => {
      if (done) return;
      done = true;
      const out = { width: video.videoWidth || null, height: video.videoHeight || null, duration: Number.isFinite(video.duration) ? video.duration : null, poster };
      URL.revokeObjectURL(url);
      resolve(out);
    };
    const timer = setTimeout(() => finish(null), 15000);
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(1, (video.duration || 0) / 3);
    };
    video.onseeked = () => {
      try {
        const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight, 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            clearTimeout(timer);
            finish(blob ? new File([blob], "poster.webp", { type: blob.type || "image/webp" }) : null);
          },
          "image/webp",
          0.82,
        );
      } catch {
        clearTimeout(timer);
        finish(null);
      }
    };
    video.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
    video.src = url;
  });
}

const extOf = (type: string, name: string) => ({ "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/avif": "avif", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" })[type] ?? (name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Puts one picture or film in the library: made light, uploaded, and listed with its size. */
export async function uploadMedia(store: PortalStore, file: File, who: string): Promise<Uploaded> {
  const id = newId();
  const name = file.name.replace(/\.[^.]+$/, "").slice(0, 200);
  if (file.type.startsWith("image/")) {
    const small = await shrinkImage(file, 2400);
    if (small.size > MAX_FILM_BYTES) return { ok: false, reason: "size" };
    const { width, height } = await imageSize(small);
    const path = `media/${id}.${extOf(small.type, small.name)}`;
    const up = await store.uploadFile("website", path, small);
    if (!up.ok) return { ok: false, reason: "upload" };
    const res = await store.insert("website_media", { id, path, kind: "image", name, width, height, bytes: small.size, created_by: who });
    if (!res.ok) {
      await store.removeFiles("website", [path]);
      return { ok: false, reason: "save" };
    }
    return res.row ? { ok: true, row: res.row } : { ok: false, reason: "save" };
  }
  if (!FILM_TYPES.includes(file.type)) return { ok: false, reason: "type" };
  if (file.size > MAX_FILM_BYTES) return { ok: false, reason: "size" };
  const details = await filmDetails(file);
  const path = `media/${id}.${extOf(file.type, file.name)}`;
  const up = await store.uploadFile("website", path, file);
  if (!up.ok) return { ok: false, reason: "upload" };
  let poster: string | null = null;
  if (details.poster) {
    const posterPath = `media/${id}-poster.webp`;
    if ((await store.uploadFile("website", posterPath, details.poster)).ok) poster = posterPath;
  }
  const res = await store.insert("website_media", {
    id,
    path,
    kind: "video",
    name,
    width: details.width,
    height: details.height,
    bytes: file.size,
    duration_s: details.duration ? Math.round(details.duration * 10) / 10 : null,
    poster_path: poster,
    created_by: who,
  });
  if (!res.ok) {
    await store.removeFiles("website", [path, ...(poster ? [poster] : [])]);
    return { ok: false, reason: "save" };
  }
  return res.row ? { ok: true, row: res.row } : { ok: false, reason: "save" };
}

export function uploadError(reason: "type" | "size" | "upload" | "save", fa: boolean) {
  if (reason === "type") return fa ? "فقط عکس، یا فیلم MP4 و WebM" : "Only pictures, or MP4 and WebM films";
  if (reason === "size") return fa ? "هر پرونده حداکثر ۵۰ مگابایت" : "Each file can be at most 50 MB";
  return fa ? "بارگذاری نشد؛ اینترنت را بررسی کنید و دوباره امتحان کنید" : "It didn't upload; check the connection and try again";
}
