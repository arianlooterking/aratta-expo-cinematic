import { useId } from "react";

type Hair = "short" | "side" | "bun" | "scarf" | "curly" | "beard" | "long" | "cap";
type Hat = "snapback" | "bucket" | "beanie" | "fedora" | "helmet" | "beret" | "headphones";
type Glasses = "round" | "square" | "gold" | "shades";
type Preset = {
  bg: string;
  skin: string;
  hair: string;
  style: Hair;
  shirt: string;
  glasses?: Glasses;
  /** What is worn on the head, its colour, and the colour of its patch or band. */
  hat?: [Hat, string, string];
};

/** The built-in avatar set. Staff pick one in their profile; until then one is chosen from their id. */
export const AVATAR_PRESETS: Preset[] = [
  { bg: "#cfe8df", skin: "#f1c7a5", hair: "#2b1d16", style: "short", shirt: "#0e5d4c" },
  { bg: "#f7e2b8", skin: "#e8b48f", hair: "#3a2a20", style: "scarf", shirt: "#b07a1e" },
  { bg: "#dbe7f7", skin: "#c98f6b", hair: "#141414", style: "beard", shirt: "#2364a8", glasses: "round" },
  { bg: "#ece3fa", skin: "#f3d2b6", hair: "#6b3a22", style: "bun", shirt: "#6a43b8" },
  { bg: "#fbe0dc", skin: "#d9a07c", hair: "#1f1a17", style: "curly", shirt: "#c0362c" },
  { bg: "#e3efe0", skin: "#f1c7a5", hair: "#7c7468", style: "side", shirt: "#3d7a4e", glasses: "round" },
  { bg: "#f5e6d3", skin: "#b9805e", hair: "#22160f", style: "scarf", shirt: "#0f6b78" },
  { bg: "#e0ecf2", skin: "#edc09c", hair: "#4a2f20", style: "long", shirt: "#a8670d" },
  { bg: "#efe6da", skin: "#c98f6b", hair: "#111111", style: "cap", shirt: "#2f3e46" },
  { bg: "#dff1ee", skin: "#f3d2b6", hair: "#2b1d16", style: "beard", shirt: "#0e5d4c" },
  { bg: "#f9e7c9", skin: "#e2a982", hair: "#5a3824", style: "scarf", shirt: "#7a3f9e", glasses: "round" },
  { bg: "#e6e9f5", skin: "#a66e4e", hair: "#151515", style: "short", shirt: "#c46a2c" },
  { bg: "#f3e0ea", skin: "#f1c7a5", hair: "#8a4b2a", style: "long", shirt: "#b23a6b" },
  { bg: "#e2efe6", skin: "#d9a07c", hair: "#2a2a2a", style: "side", shirt: "#1f5f8b" },
  { bg: "#f4ead7", skin: "#edc09c", hair: "#3b2618", style: "bun", shirt: "#4d7c0f", glasses: "round" },
  { bg: "#e4e4ea", skin: "#c98f6b", hair: "#9a958c", style: "beard", shirt: "#374151" },
  // New ones go at the end: people keep the number they chose.
  { bg: "#d8e6df", skin: "#edc09c", hair: "#1c1512", style: "short", shirt: "#12372f", glasses: "square", hat: ["snapback", "#161b1a", "#d9ab4d"] },
  { bg: "#fde3cf", skin: "#c98f6b", hair: "#141414", style: "short", shirt: "#e4572e", glasses: "shades", hat: ["bucket", "#f4f0e6", "#e4572e"] },
  { bg: "#e7eaee", skin: "#f1c7a5", hair: "#3a2a20", style: "beard", shirt: "#20262e", hat: ["beanie", "#c4212b", "#ffffff"] },
  { bg: "#eadfcf", skin: "#d9a07c", hair: "#5b5148", style: "beard", shirt: "#3c2f26", glasses: "round", hat: ["fedora", "#6b4a32", "#2a1d14"] },
  { bg: "#dcebf7", skin: "#b9805e", hair: "#151515", style: "short", shirt: "#e8772e", hat: ["helmet", "#f5c22b", "#ffe07a"] },
  { bg: "#dff1ee", skin: "#f3d2b6", hair: "#1f5f6b", style: "scarf", shirt: "#e8772e", glasses: "square", hat: ["helmet", "#ffffff", "#e3e8ea"] },
  { bg: "#f5e3ea", skin: "#edc09c", hair: "#7a2747", style: "scarf", shirt: "#4d1a30", glasses: "gold" },
  { bg: "#e9e6f7", skin: "#e2a982", hair: "#23202e", style: "scarf", shirt: "#5b46b0", glasses: "shades" },
  { bg: "#d9f0f4", skin: "#c98f6b", hair: "#20140e", style: "curly", shirt: "#126b7d", glasses: "square", hat: ["headphones", "#1b2230", "#3fd0c9"] },
  { bg: "#f7e4dc", skin: "#f3d2b6", hair: "#6b3a22", style: "long", shirt: "#262626", glasses: "round", hat: ["beret", "#9e2a2b", "#7c1f20"] },
  { bg: "#e5e0f5", skin: "#f1c7a5", hair: "#2a2a2a", style: "short", shirt: "#f2f2ef", glasses: "shades", hat: ["snapback", "#4b2e83", "#c9f24b"] },
  { bg: "#e3efe0", skin: "#edc09c", hair: "#8a4b2a", style: "long", shirt: "#33553d", glasses: "gold", hat: ["beanie", "#2f6b4a", "#f3d489"] },
];

/** Drawn over the hair; every hat ends above the eyes. */
function HatArt({ hat: [kind, color, detail] }: { hat: [Hat, string, string] }) {
  switch (kind) {
    case "snapback":
      return (
        <g>
          <path d="M19 23C19 14 24 9.5 32 9.5S45 14 45 23z" fill={color} />
          <rect x="26" y="13" width="12" height="6.2" rx="1.2" fill={detail} />
          <path d="M29.7 18l2.3-4 2.3 4M30.6 16.7h2.8" fill="none" stroke={color} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M17 24.4c1.6-3 6.4-4 15-4s13.4 1 15 4c.4 1.2-.5 1.8-1.7 1.5-8-1.9-18.6-1.9-26.6 0-1.2.3-2.1-.3-1.7-1.5z" fill={color} />
          <path d="M18.5 23.3c3-1.7 7.3-2.3 13.5-2.3s10.5.6 13.5 2.3" fill="none" stroke="#fff" strokeWidth=".7" opacity=".35" />
        </g>
      );
    case "bucket":
      return (
        <g>
          <path d="M21.5 20.5l2.2-9.7c4.3-1.9 12.3-1.9 16.6 0l2.2 9.7z" fill={color} />
          <path d="M22 18.2c6-1.5 14-1.5 20 0l.5 2.3h-21z" fill={detail} />
          <path d="M14.5 25.5c1.5-4.3 7-6 17.5-6s16 1.7 17.5 6c-6-2.6-29-2.6-35 0z" fill={color} />
          <path d="M17.5 23.6c5-2.3 24-2.3 29 0" fill="none" stroke="#000" strokeWidth=".7" opacity=".18" />
        </g>
      );
    case "beanie":
      return (
        <g>
          <path d="M20 22C20 12 25 8 32 8s12 4 12 14z" fill={color} />
          <path d="M26.5 9.5V19M32 8v11M37.5 9.5V19" stroke="#000" strokeWidth=".8" opacity=".16" />
          <rect x="18.5" y="17.5" width="27" height="7" rx="3" fill={color} />
          <rect x="18.5" y="17.5" width="27" height="7" rx="3" fill="#000" opacity=".12" />
          <rect x="27" y="18.8" width="10" height="4.4" rx=".8" fill={detail} />
          <path d="M29 21h6" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
        </g>
      );
    case "fedora":
      return (
        <g>
          <path d="M21.5 21c.3-8.2 2.5-12.7 6-12.2 1.7.3 2.8 1.3 4.5 1.3s2.8-1 4.5-1.3c3.5-.5 5.7 4 6 12.2z" fill={color} />
          <path d="M21.7 17.2c6 1.5 14.6 1.5 20.6 0l.2 3.8h-21z" fill={detail} />
          <path d="M11 22.3c3-3.7 9.5-2.7 21-2.7s18 -1 21 2.7c-5 3.4-13 3-21 3s-16 .4-21-3z" fill={color} />
        </g>
      );
    case "helmet":
      return (
        <g>
          <path d="M18.5 22C18.5 13 23.8 8 32 8s13.5 5 13.5 14z" fill={color} />
          <path d="M29.3 7.6c1.8-.5 3.6-.5 5.4 0V21h-5.4z" fill={detail} />
          <path d="M24.5 10.5c-1.6 2.6-2.3 6-2.3 9.5M39.5 10.5c1.6 2.6 2.3 6 2.3 9.5" fill="none" stroke="#000" strokeWidth=".8" opacity=".15" />
          <rect x="15.5" y="20.8" width="33" height="3.8" rx="1.9" fill={color} />
          <rect x="15.5" y="23.2" width="33" height="1.4" rx=".7" fill="#000" opacity=".14" />
        </g>
      );
    case "beret":
      return (
        <g>
          <path d="M18.5 20.5C14 13 23 8 33 8c9.5 0 16.5 4 14.8 9.2-1.2 3.5-7 3.8-15.3 3.8-6 0-11 .5-14-.5z" fill={color} />
          <path d="M19.5 20.7c5-1.9 19-2.2 24.5-.2l-.3 2.2c-6-1.7-18-1.7-23.9.2z" fill={detail} />
          <path d="M33 8.2l.8-2.6" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
    case "headphones":
      return (
        <g>
          <path d="M17.8 28C17.8 16.5 24 9.8 32 9.8S46.2 16.5 46.2 28" fill="none" stroke={color} strokeWidth="3" />
          <rect x="14.8" y="24.5" width="6.4" height="10.5" rx="3" fill={color} />
          <rect x="42.8" y="24.5" width="6.4" height="10.5" rx="3" fill={color} />
          <path d="M16.6 27.5v4.5M47.4 27.5v4.5" stroke={detail} strokeWidth="1.3" strokeLinecap="round" />
        </g>
      );
  }
}

function GlassesArt({ kind, ink }: { kind: Glasses; ink: string }) {
  if (kind === "shades")
    return (
      <g>
        <path d="M22.3 26h8.9c.3 3.9-1.3 6.2-4.3 6.2s-4.8-2.3-4.6-6.2zM32.8 26h8.9c.2 3.9-1.6 6.2-4.6 6.2s-4.6-2.3-4.3-6.2z" fill="#14181c" />
        <path d="M21.5 26.2h21" stroke="#14181c" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M24 28.8l2-1.8M34.5 28.8l2-1.8" stroke="#fff" strokeWidth=".9" strokeLinecap="round" opacity=".6" />
      </g>
    );
  if (kind === "square")
    return (
      <g fill="#fff" fillOpacity=".16" stroke={ink} strokeWidth="1.4">
        <rect x="22.8" y="25.3" width="8.3" height="6.5" rx="1.7" />
        <rect x="32.9" y="25.3" width="8.3" height="6.5" rx="1.7" />
        <path d="M31.1 27.7h1.8" />
      </g>
    );
  const gold = kind === "gold";
  return (
    <g fill="none" stroke={gold ? "#b98a2c" : ink} strokeWidth={gold ? 1.1 : 1.3}>
      <circle cx="27.5" cy="28.5" r={gold ? 4 : 3.6} />
      <circle cx="36.5" cy="28.5" r={gold ? 4 : 3.6} />
      <path d={gold ? "M31.5 28q.5-.5 1 0" : "M31.1 28.5h1.8"} />
    </g>
  );
}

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
        {p.glasses ? <GlassesArt kind={p.glasses} ink={ink} /> : null}
        {p.hat ? <HatArt hat={p.hat} /> : null}
      </g>
    </svg>
  );
}
