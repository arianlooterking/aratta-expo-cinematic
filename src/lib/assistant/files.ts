// Reads what a manager attaches, in the browser. The AI gets the text of a
// file, never the file itself, except pictures when the AI can see.
import { cleanCell, openCompanyFile } from "../portal/company-import.ts";

type RawSheet = Awaited<ReturnType<typeof openCompanyFile>>[number];

export type Attachment = {
  name: string;
  kind: "table" | "text" | "image";
  size: number;
  /** Readable text: table rows with " | ", document text, or nothing for a picture. */
  text: string;
  /** Rows or pages, for the chip. */
  count?: number;
  sheets?: RawSheet[];
  /** A small copy for the AI, as a data address. */
  image?: string;
  file?: File;
};

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES = 6;
export const ACCEPT = ".xlsx,.csv,.tsv,.txt,.md,.docx,.pdf,.png,.jpg,.jpeg,.webp";
const MAX_TEXT = 400_000;
const MAX_PAGES = 60;

export type FileProblem = "size" | "type" | "empty" | "read";
export class FileError extends Error {
  readonly problem: FileProblem;
  constructor(problem: FileProblem) {
    super(problem);
    this.problem = problem;
  }
}

/** Sheets as plain rows the AI can read. */
export function sheetsToText(sheets: readonly RawSheet[]) {
  const out: string[] = [];
  for (const s of sheets) {
    const rows = s.rows.map((r) => r.map((c) => cleanCell(c as never)).join(" | ").replace(/(?: \| )+$/, "")).filter(Boolean);
    if (!rows.length) continue;
    if (sheets.length > 1) out.push(`## ${s.name}`);
    out.push(...rows);
  }
  return out.join("\n").slice(0, MAX_TEXT);
}

/** The text of a Word document, from its XML. */
export function docxToText(xml: string) {
  return xml
    .replace(/<w:tab\b[^>]*\/>/g, "\t")
    .replace(/<w:br\b[^>]*\/>/g, "\n")
    .replace(/(?:<\/w:p>\s*)?<\/w:tc>/g, " | ")
    .replace(/<\/w:tr>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t|]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_TEXT);
}

type PdfItem = { str?: string; transform?: number[]; hasEOL?: boolean };

/** Joins the pieces of a PDF page line by line. Persian letters saved as shapes become letters again. */
export function pdfLines(items: readonly PdfItem[]) {
  let out = "";
  let y: number | null = null;
  for (const i of items) {
    if (typeof i.str !== "string") continue;
    const next: number | null = i.transform?.[5] ?? y;
    if (y !== null && next !== null && Math.abs(next - y) > 2 && !out.endsWith("\n")) out += "\n";
    out += i.str + (i.hasEOL ? "\n" : "");
    if (i.str.trim()) y = next;
  }
  return out.normalize("NFKC").replace(/\n{2,}/g, "\n").trim();
}

async function readPdf(file: File) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    const pages: string[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n += 1) {
      const content = await (await doc.getPage(n)).getTextContent();
      const text = pdfLines(content.items as PdfItem[]);
      if (text) pages.push(doc.numPages > 1 ? `[page ${n}]\n${text}` : text);
    }
    // A scan is only a picture of a page; the manager can send it as one.
    if (!pages.length) throw new FileError("empty");
    return { text: pages.join("\n\n").slice(0, MAX_TEXT), count: doc.numPages };
  } finally {
    void task.destroy();
  }
}

async function smallPicture(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const g = canvas.getContext("2d");
  if (!g) throw new FileError("read");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}

/** Reads one file. Throws a FileError with what is wrong. */
export async function readAttachment(file: File): Promise<Attachment> {
  if (!file.size) throw new FileError("empty");
  if (file.size > MAX_FILE_BYTES) throw new FileError("size");
  const base = { name: file.name, size: file.size };
  const ext = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase() ?? "";
  try {
    if (["xlsx", "csv", "tsv"].includes(ext)) {
      const sheets = await openCompanyFile(file);
      const text = sheetsToText(sheets);
      if (!text) throw new FileError("empty");
      return { ...base, kind: "table", text, sheets, count: text.split("\n").length };
    }
    if (["txt", "md"].includes(ext)) return { ...base, kind: "text", text: (await file.text()).slice(0, MAX_TEXT) };
    if (ext === "docx") {
      const { strFromU8, unzipSync } = await import("fflate");
      const parts = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (f) => f.name === "word/document.xml" && f.originalSize < 30_000_000 });
      const text = parts["word/document.xml"] ? docxToText(strFromU8(parts["word/document.xml"])) : "";
      if (!text) throw new FileError("empty");
      return { ...base, kind: "text", text };
    }
    if (ext === "pdf") return { ...base, kind: "text", ...(await readPdf(file)) };
    if (["png", "jpg", "jpeg", "webp"].includes(ext)) return { ...base, kind: "image", text: "", image: await smallPicture(file), file };
  } catch (error) {
    if (error instanceof FileError) throw error;
    throw new FileError("read");
  }
  throw new FileError("type");
}

/** Two files with one name get different names, so the AI can tell them apart. */
export function uniqueName(name: string, taken: readonly string[]) {
  if (!taken.includes(name)) return name;
  const m = /^(.*?)(\.[^.]*)?$/.exec(name)!;
  for (let n = 2; ; n += 1) {
    const next = `${m[1]} (${n})${m[2] ?? ""}`;
    if (!taken.includes(next)) return next;
  }
}
