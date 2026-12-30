/** Makes a photo light enough for the web: at most `max` pixels wide or high, as WebP. */
export async function shrinkImage(file: File, max = 1600): Promise<File> {
  if (!/^image\/(?:jpeg|png|webp|heic|heif|avif)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.84));
    // Some browsers cannot write WebP and hand back a PNG; keep the original then.
    if (!blob || blob.type !== "image/webp" || blob.size > file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

/**
 * A profile picture out of any photo: the middle square, 256 pixels wide.
 * Throws when the browser can't open the file, so the screen can say so.
 */
export async function squarePhoto(source: Blob, size = 256): Promise<File> {
  const bitmap = await createImageBitmap(source, { imageOrientation: "from-image" });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  // Clear pictures get a white ground, because the fallback format has no transparency.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  const write = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.86));
  let blob = await write("image/webp");
  // Safari hands back a PNG when asked for WebP; JPEG is far smaller.
  if (blob?.type !== "image/webp") blob = await write("image/jpeg");
  if (!blob) throw new Error("The picture could not be read");
  return new File([blob], blob.type === "image/webp" ? "photo.webp" : "photo.jpg", { type: blob.type });
}

/** Copies the picture of someone's Google account, so it stays when Google can't be reached. */
export async function copyGooglePhoto(url: string): Promise<File> {
  const res = await fetch(url, { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Google answered ${res.status}`);
  return squarePhoto(await res.blob());
}
