// Which version of the landing hero a device gets. Pure, so it is tested in Node.

export type HeroDevice = {
  /** The browser can open a WebGL context. */
  webgl: boolean;
  /** WebGL runs on the processor, not on a graphics card. */
  softwareGl: boolean;
  /** The visitor asked the system for less motion. */
  reducedMotion: boolean;
  /** The browser's data saver is on. */
  saveData?: boolean;
  /** navigator.connection.effectiveType, where the browser gives it. */
  effectiveType?: string;
  /** navigator.deviceMemory in GB, where the browser gives it. */
  memory?: number;
  /** navigator.hardwareConcurrency. */
  cores?: number;
};

/**
 * "3d" loads the real-time hall. "stills" shows its rendered pictures, one per
 * chapter: the same story with a tenth of the download and no graphics work.
 */
export function heroMode(device: HeroDevice): "3d" | "stills" {
  if (!device.webgl || device.softwareGl || device.reducedMotion || device.saveData) return "stills";
  // On 3G the 3D still comes: the pictures are already on screen, so nobody waits for it.
  if (device.effectiveType && /^(slow-2g|2g)$/.test(device.effectiveType)) return "stills";
  if (device.memory !== undefined && device.memory <= 2) return "stills";
  if (device.cores !== undefined && device.cores <= 2) return "stills";
  return "3d";
}

/** WebGL drivers that draw on the processor. */
export function isSoftwareRenderer(name: string | null | undefined) {
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name ?? "");
}

export type StillForm = "desktop" | "mobile";

/** Picture `index` of the hero: 0 the empty hall, 1 to 8 the end of each chapter, 9 the finished stand. */
export function stillPath(lang: "fa" | "en", theme: "dark" | "light", form: StillForm, index: number) {
  return `/hero-stills/${lang}-${theme}-${form}-${index}.webp`;
}

export const STILL_COUNT = 10;

/** The picture that belongs to a chapter: -1 (before the build) to 8 (the closing frame). */
export function stillForChapter(chapter: number) {
  return Math.max(0, Math.min(STILL_COUNT - 1, chapter + 1));
}
