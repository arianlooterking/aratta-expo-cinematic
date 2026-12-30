// A small PDF writer for pages that are pictures: the official form's own page
// images, unchanged, with the visitor's writing laid over them. It runs in the
// browser, so what people type into the form never has to leave their device.

export type PdfInk = {
  /** One byte of opacity per pixel, top line first, already packed with `filter`. */
  mask: Uint8Array;
  filter: "FlateDecode" | "RunLengthDecode";
  width: number;
  height: number;
  color: [number, number, number];
};

export type PdfPicture = { jpeg: Uint8Array; width: number; height: number; /** x, y, w, h as fractions of the page, from its top left corner. */ box: [number, number, number, number] };

export type PdfPage = { jpeg: Uint8Array; width: number; height: number; ink?: PdfInk; pictures?: PdfPicture[] };

const A4 = { width: 595, height: 842 };

/** PackBits, for browsers that cannot deflate: long empty runs are all a page of writing needs. */
export function runLength(data: Uint8Array) {
  const out = new Uint8Array(data.length + Math.ceil(data.length / 128) + 1);
  let o = 0;
  let i = 0;
  while (i < data.length) {
    let run = 1;
    while (run < 128 && i + run < data.length && data[i + run] === data[i]) run += 1;
    if (run > 1) {
      out[o++] = 257 - run;
      out[o++] = data[i];
      i += run;
      continue;
    }
    const start = i;
    while (i < data.length && i - start < 128 && data[i] !== data[i + 1]) i += 1;
    out[o++] = i - start - 1;
    out.set(data.subarray(start, i), o);
    o += i - start;
  }
  out[o++] = 128;
  return out.slice(0, o);
}

const latin = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0) & 0xff);
/** Any language in the file's title. */
const hexText = (text: string) => `<FEFF${Array.from({ length: text.length }, (_, i) => text.charCodeAt(i).toString(16).padStart(4, "0")).join("").toUpperCase()}>`;
const num = (n: number) => String(Math.round(n * 1000) / 1000);

export function buildPdf(pages: readonly PdfPage[], title: string) {
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const write = (bytes: Uint8Array | string) => {
    const b = typeof bytes === "string" ? latin(bytes) : bytes;
    parts.push(b);
    length += b.length;
  };
  // 1 catalogue, 2 page tree, 3 information, 4 the blending that lets paper show through a stamp.
  let next = 5;
  const object = (id: number, dict: string, stream?: Uint8Array) => {
    offsets[id] = length;
    write(`${id} 0 obj\n${stream ? dict.replace(/>>$/, `/Length ${stream.length}>>`) : dict}\n`);
    if (stream) {
      write("stream\n");
      write(stream);
      write("\nendstream\n");
    }
    write("endobj\n");
  };
  const jpeg = (id: number, p: { jpeg: Uint8Array; width: number; height: number }) =>
    object(id, `<</Type/XObject/Subtype/Image/Width ${p.width}/Height ${p.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode>>`, p.jpeg);

  write("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  const kids: number[] = [];
  for (const page of pages) {
    const full = `q ${A4.width} 0 0 ${A4.height} 0 0 cm`;
    const names: string[] = [];
    let content = "";
    const background = next++;
    jpeg(background, page);
    names.push(`/Bg ${background} 0 R`);
    content += `${full} /Bg Do Q\n`;
    (page.pictures ?? []).forEach((picture, i) => {
      const id = next++;
      jpeg(id, picture);
      const [x, y, w, h] = picture.box;
      names.push(`/P${i} ${id} 0 R`);
      content += `q /Mul gs ${num(w * A4.width)} 0 0 ${num(h * A4.height)} ${num(x * A4.width)} ${num((1 - y - h) * A4.height)} cm /P${i} Do Q\n`;
    });
    if (page.ink) {
      const { ink } = page;
      const mask = next++;
      const colour = next++;
      object(mask, `<</Type/XObject/Subtype/Image/Width ${ink.width}/Height ${ink.height}/ColorSpace/DeviceGray/BitsPerComponent 8/Filter/${ink.filter}>>`, ink.mask);
      object(colour, `<</Type/XObject/Subtype/Image/Width 1/Height 1/ColorSpace/DeviceRGB/BitsPerComponent 8/SMask ${mask} 0 R>>`, Uint8Array.from(ink.color));
      names.push(`/Ink ${colour} 0 R`);
      content += `${full} /Ink Do Q\n`;
    }
    const stream = next++;
    object(stream, "<<>>", latin(content));
    const id = next++;
    object(id, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${A4.width} ${A4.height}]/Resources<</XObject<<${names.join("")}>>/ExtGState<</Mul 4 0 R>>>>/Contents ${stream} 0 R>>`);
    kids.push(id);
  }
  object(1, "<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</DisplayDocTitle true>>>>");
  object(2, `<</Type/Pages/Kids[${kids.map((k) => `${k} 0 R`).join(" ")}]/Count ${kids.length}>>`);
  object(3, `<</Title${hexText(title)}/Author(Aratta Expo)>>`);
  object(4, "<</Type/ExtGState/BM/Multiply>>");

  const start = length;
  write(`xref\n0 ${next}\n0000000000 65535 f \n`);
  for (let id = 1; id < next; id += 1) write(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  write(`trailer\n<</Size ${next}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${start}\n%%EOF\n`);

  const file = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}
