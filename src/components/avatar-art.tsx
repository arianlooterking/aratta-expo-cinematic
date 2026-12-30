import { useId } from "react";

type Hair = "short" | "side" | "bun" | "scarf" | "curly" | "beard" | "long" | "cap";
type Preset = {
  bg: string;
  skin: string;
  hair: string;
  style: Hair;
  shirt: string;
  glasses?: boolean;
};

/** The built-in avatar set. Staff pick one in their profile; until then one is chosen from their id. */
export const AVATAR_PRESETS: Preset[] = [
  { bg: "#cfe8df", skin: "#f1c7a5", hair: "#2b1d16", style: "short", shirt: "#0e5d4c" },
  { bg: "#f7e2b8", skin: "#e8b48f", hair: "#3a2a20", style: "scarf", shirt: "#b07a1e" },
  { bg: "#dbe7f7", skin: "#c98f6b", hair: "#141414", style: "beard", shirt: "#2364a8", glasses: true },
  { bg: "#ece3fa", skin: "#f3d2b6", hair: "#6b3a22", style: "bun", shirt: "#6a43b8" },
  { bg: "#fbe0dc", skin: "#d9a07c", hair: "#1f1a17", style: "curly", shirt: "#c0362c" },
  { bg: "#e3efe0", skin: "#f1c7a5", hair: "#7c7468", style: "side", shirt: "#3d7a4e", glasses: true },
  { bg: "#f5e6d3", skin: "#b9805e", hair: "#22160f", style: "scarf", shirt: "#0f6b78" },
  { bg: "#e0ecf2", skin: "#edc09c", hair: "#4a2f20", style: "long", shirt: "#a8670d" },
  { bg: "#efe6da", skin: "#c98f6b", hair: "#111111", style: "cap", shirt: "#2f3e46" },
  { bg: "#dff1ee", skin: "#f3d2b6", hair: "#2b1d16", style: "beard", shirt: "#0e5d4c" },
  { bg: "#f9e7c9", skin: "#e2a982", hair: "#5a3824", style: "scarf", shirt: "#7a3f9e", glasses: true },
  { bg: "#e6e9f5", skin: "#a66e4e", hair: "#151515", style: "short", shirt: "#c46a2c" },
  { bg: "#f3e0ea", skin: "#f1c7a5", hair: "#8a4b2a", style: "long", shirt: "#b23a6b" },
  { bg: "#e2efe6", skin: "#d9a07c", hair: "#2a2a2a", style: "side", shirt: "#1f5f8b" },
  { bg: "#f4ead7", skin: "#edc09c", hair: "#3b2618", style: "bun", shirt: "#4d7c0f", glasses: true },
  { bg: "#e4e4ea", skin: "#c98f6b", hair: "#9a958c", style: "beard", shirt: "#374151" },
];

/** One round illustrated face: dot eyes, a small smile, hair or a headscarf. */
export function AvatarArt({ preset, className }: { preset: number; className?: string }) {
  const clip = `avatar-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const p = AVATAR_PRESETS[preset % AVATAR_PRESETS.length];
  const ink = "#1d2522";
  const scarf = p.style === "scarf";
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <clipPath id={clip}>
        <circle cx="32" cy="32" r="32" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <circle cx="32" cy="32" r="32" fill={p.bg} />
        {scarf ? <path d="M15 34C15 19 22 11 32 11s17 8 17 23l2 14c-5 4-12 6-19 6s-14-2-19-6z" fill={p.hair} /> : null}
        {p.style === "long" ? <path d="M18 30c0-11 6-17 14-17s14 6 14 17v16c-4 2-9 3-14 3s-10-1-14-3z" fill={p.hair} /> : null}
        <path d="M9 64c1-12 10-19 23-19s22 7 23 19z" fill={p.shirt} />
        <rect x="27.5" y="35" width="9" height="11" rx="4" fill={p.skin} />
        <rect x="27.5" y="40" width="9" height="4" fill="#000" opacity=".08" />
        <circle cx="32" cy="28" r={scarf ? 10.5 : 12} fill={p.skin} />
        {p.style === "short" || p.style === "bun" || p.style === "beard" || p.style === "cap" ? <path d="M20 27c0-9 5-14 12-14 8 0 12 5 12 13-3-4-7-6-12-6s-9 3-12 7z" fill={p.hair} /> : null}
        {p.style === "bun" ? <circle cx="32" cy="12" r="5" fill={p.hair} /> : null}
        {p.style === "side" ? <path d="M20 29c-1-10 4-16 12-16 9 0 13 6 12 13-5-1-11-4-14-8-2 4-6 8-10 11z" fill={p.hair} /> : null}
        {p.style === "long" ? <path d="M20 28c0-9 5-14 12-14s12 5 12 14c-4-3-6-6-7-9-3 4-10 7-17 9z" fill={p.hair} /> : null}
        {p.style === "curly" ? (
          <g fill={p.hair}>
            <circle cx="23" cy="21" r="5" />
            <circle cx="29" cy="16.5" r="5.5" />
            <circle cx="36" cy="16.5" r="5.5" />
            <circle cx="41.5" cy="21.5" r="5" />
            <circle cx="20.5" cy="27" r="3.5" />
            <circle cx="43.5" cy="27" r="3.5" />
          </g>
        ) : null}
        {p.style === "cap" ? <path d="M19 24c1-8 6-12 13-12s12 4 13 12zM43 23.5c3 0 6 .5 8 1.5-2 1.5-5 1.8-8 1.5z" fill={p.shirt} /> : null}
        {scarf ? <path d="M21 26c1-7 5.5-10.5 11-10.5S42 19 43 26c-3-4-6.5-6-11-6s-8 2-11 6z" fill={p.hair} /> : null}
        {p.style === "beard" ? <path d="M21 29c1 7 5 11 11 11s10-4 11-11c-2 3-5 4-11 4s-9-1-11-4z" fill={p.hair} /> : null}
        <circle cx="27.5" cy="28.5" r="1.7" fill={ink} />
        <circle cx="36.5" cy="28.5" r="1.7" fill={ink} />
        <circle cx="25" cy="32.5" r="2" fill="#e8737a" opacity=".22" />
        <circle cx="39" cy="32.5" r="2" fill="#e8737a" opacity=".22" />
        <path d={p.style === "beard" ? "M29 34.5q3 1.8 6 0" : "M28.5 33.5q3.5 3 7 0"} fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
        {p.glasses ? (
          <g fill="none" stroke={ink} strokeWidth="1.3">
            <circle cx="27.5" cy="28.5" r="3.6" />
            <circle cx="36.5" cy="28.5" r="3.6" />
            <path d="M31.1 28.5h1.8" />
          </g>
        ) : null}
      </g>
    </svg>
  );
}
