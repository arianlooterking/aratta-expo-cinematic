// Draws the visitor's answers on the pages of the official form, for the
// preview and for the PDF. Browser only. Nothing here talks to a server except
// to fetch the form's own page pictures from this site.

import { buildPdf, runLength, type PdfInk, type PdfPage } from "./image-pdf.ts";
import { PAGE, SIGN_BOXES, formMarks, type FormValues, type Mark } from "./registration-form.ts";

/** Blue, as from a pen, so the answers stand apart from the printed text. */
export const INK: [number, number, number] = [18, 58, 143];
const inkColour = `rgb(${INK.join(",")})`;

/** Lines drawn with a finger or the mouse; x and y in the units of the pad. */
export type Strokes = Array<Array<[number, number]>>;
export type Stamp = { image: HTMLCanvasElement; jpeg: Uint8Array };
export type Extras = { signature: Strokes; stamp: Stamp | null };

const bytes = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();
const pictures = new Map<string, Promise<HTMLImageElement>>();

export const pageUrl = (page: number) => `/registration-form/jimex-1405/page-${page}.jpg`;

function pageBytes(page: number) {
  const url = pageUrl(page);
  let wait = bytes.get(url);
  if (!wait) {
    wait = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error(`form page ${page}: ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    });
    // A failed download is asked for again the next time.
    wait.catch(() => bytes.delete(url));
    bytes.set(url, wait);
  }
  return wait;
}

export function pageImage(page: number) {
  const url = pageUrl(page);
  let wait = pictures.get(url);
  if (!wait) {
    wait = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`form page ${page}`));
      image.src = url;
    });
    wait.catch(() => pictures.delete(url));
    pictures.set(url, wait);
  }
  return wait;
}

let family = "";
/** The site's own Persian font, loaded before the first line is drawn. */
export async function readyFont() {
  if (!family) {
    const style = getComputedStyle(document.documentElement);
    family = ["--font-persian-script", "--font-persian-latin"].map((v) => style.getPropertyValue(v).trim()).filter(Boolean).concat("Tahoma", "sans-serif").join(", ");
  }
  await Promise.allSettled([document.fonts.load(`600 20px ${family}`, "شرکت ۱۲۳"), document.fonts.load(`600 20px ${family}`, "Company 123")]);
}

function drawMark(ctx: CanvasRenderingContext2D, mark: Mark) {
  const room = mark.x2 - mark.x1;
  const font = (size: number) => (ctx.font = `600 ${size}px ${family}`);
  const width = (text: string, size: number) => {
    font(size);
    return ctx.measureText(text).width;
  };
  ctx.direction = mark.dir ?? "rtl";
  ctx.textAlign = mark.align ?? "center";
  const x = mark.align === "right" ? mark.x2 : mark.align === "left" ? mark.x1 : (mark.x1 + mark.x2) / 2;

  let size = mark.size;
  while (size > 12 && width(mark.text, size) > room) size -= 1;
  if (mark.wrap && width(mark.text, 15) > room) {
    const words = mark.text.split(/\s+/);
    for (size = 16; size >= 11; size -= 1) {
      let first = words.length;
      while (first > 1 && width(words.slice(0, first).join(" "), size) > room) first -= 1;
      const second = words.slice(first).join(" ");
      if (width(second, size) <= room || size === 11) {
        font(size);
        ctx.fillText(words.slice(0, first).join(" "), x, mark.y - size - 1, room);
        if (second) ctx.fillText(second, x, mark.y, room);
        return;
      }
    }
  }
  font(size);
  ctx.fillText(mark.text, x, mark.y, room);
}

/** Draws strokes as a smooth line inside a box of the given size. */
export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Strokes, box: [number, number, number, number], line: number) {
  const points = strokes.flat();
  if (points.length < 2) return;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const w = Math.max(...xs) - left || 1;
  const h = Math.max(...ys) - top || 1;
  const scale = Math.min(box[2] / w, box[3] / h);
  const dx = box[0] + (box[2] - w * scale) / 2;
  const dy = box[1] + (box[3] - h * scale) / 2;
  const at = (p: [number, number]): [number, number] => [dx + (p[0] - left) * scale, dy + (p[1] - top) * scale];
  strokePath(ctx, strokes.map((s) => s.map(at)), line);
}

export function strokePath(ctx: CanvasRenderingContext2D, strokes: Strokes, line: number) {
  ctx.lineWidth = line;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    if (!stroke.length) continue;
    ctx.beginPath();
    ctx.moveTo(stroke[0][0], stroke[0][1]);
    if (stroke.length === 1) ctx.lineTo(stroke[0][0] + 0.1, stroke[0][1]);
    for (let i = 1; i < stroke.length; i += 1) {
      const [px, py] = stroke[i - 1];
      const [x, y] = stroke[i];
      ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      if (i === stroke.length - 1) ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

const signBox = (page: number, v: FormValues) => SIGN_BOXES.find((b) => b.page === page && !(b.rialOnly && v.foreign));

function drawInk(ctx: CanvasRenderingContext2D, page: number, v: FormValues, extras: Extras, colour: string) {
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  ctx.textBaseline = "alphabetic";
  const marks = formMarks(v).filter((m) => m.page === page);
  marks.forEach((m) => drawMark(ctx, m));
  const box = signBox(page, v);
  const signed = Boolean(box && extras.signature.length);
  if (box && signed) drawStrokes(ctx, extras.signature, box.signature, 2.6);
  return marks.length > 0 || signed;
}

/** The page as it will be printed, drawn on a visible canvas. */
export async function drawPage(canvas: HTMLCanvasElement, page: number, v: FormValues, extras: Extras, still: () => boolean) {
  const [image] = await Promise.all([pageImage(page), readyFont()]);
  if (!still()) return;
  if (canvas.width !== PAGE.width) {
    canvas.width = PAGE.width;
    canvas.height = PAGE.height;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(image, 0, 0, PAGE.width, PAGE.height);
  const box = signBox(page, v);
  if (box && extras.stamp) {
    const [x, y, w, h] = stampBox(extras.stamp, box.stamp);
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(extras.stamp.image, x, y, w, h);
    ctx.globalCompositeOperation = "source-over";
  }
  drawInk(ctx, page, v, extras, inkColour);
}

function stampBox(stamp: Stamp, [x, y, w, h]: readonly [number, number, number, number]): [number, number, number, number] {
  const scale = Math.min(w / stamp.image.width, h / stamp.image.height);
  const sw = stamp.image.width * scale;
  const sh = stamp.image.height * scale;
  return [x + (w - sw) / 2, y + (h - sh) / 2, sw, sh];
}

async function pack(mask: Uint8Array<ArrayBuffer>): Promise<Pick<PdfInk, "mask" | "filter">> {
  if (typeof CompressionStream === "function") {
    try {
      const stream = new Blob([mask]).stream().pipeThrough(new CompressionStream("deflate"));
      return { mask: new Uint8Array(await new Response(stream).arrayBuffer()), filter: "FlateDecode" };
    } catch {
      /* fall through */
    }
  }
  return { mask: runLength(mask), filter: "RunLengthDecode" };
}

/** The filled-in form as a PDF: the official pages untouched, the answers in a sharper layer above them. */
export async function makePdf(v: FormValues, extras: Extras, title: string): Promise<Blob> {
  await readyFont();
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = PAGE.width * scale;
  canvas.height = PAGE.height * scale;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no canvas");
  const originals = await Promise.all(Array.from({ length: PAGE.count }, (_, i) => pageBytes(i + 1)));
  const pages: PdfPage[] = [];
  for (let n = 1; n <= PAGE.count; n += 1) {
    const page: PdfPage = { jpeg: originals[n - 1], width: PAGE.width, height: PAGE.height };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (drawInk(ctx, n, v, extras, "#000")) {
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const mask = new Uint8Array(canvas.width * canvas.height);
      for (let i = 0; i < mask.length; i += 1) mask[i] = data[i * 4 + 3];
      page.ink = { ...(await pack(mask)), width: canvas.width, height: canvas.height, color: INK };
    }
    const box = signBox(n, v);
    if (box && extras.stamp) {
      const [x, y, w, h] = stampBox(extras.stamp, box.stamp);
      page.pictures = [{ jpeg: extras.stamp.jpeg, width: extras.stamp.image.width, height: extras.stamp.image.height, box: [x / PAGE.width, y / PAGE.height, w / PAGE.width, h / PAGE.height] }];
    }
    pages.push(page);
  }
  // Gives a phone its memory back at once.
  canvas.width = 0;
  canvas.height = 0;
  return new Blob([buildPdf(pages, title)], { type: "application/pdf" });
}

/** Reads a picture of the company stamp, small enough for the form, on white paper. */
export async function readStamp(file: File): Promise<Stamp> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("stamp"));
      i.src = url;
    });
    const scale = Math.min(1, 520 / Math.max(image.naturalWidth, image.naturalHeight, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) throw new Error("stamp");
    return { image: canvas, jpeg: new Uint8Array(await blob.arrayBuffer()) };
  } finally {
    URL.revokeObjectURL(url);
  }
}
