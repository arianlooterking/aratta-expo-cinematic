import localFont from "next/font/local";

// Vazirmatn and Geist are kept with the code (SIL Open Font License, see the
// LICENSE files here), so a build never has to reach Google. That matters when
// the site is built inside Iran, or while the international internet is down.

export const geistSans = localFont({
  src: "./geist-latin-wght-normal.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

// Two files, one for each script, joined as --font-persian in globals.css.
// The unicode ranges are the ones published with the files.
export const persianScript = localFont({
  src: "./vazirmatn-arabic-wght-normal.woff2",
  variable: "--font-persian-script",
  weight: "100 900",
  display: "swap",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0, U+D, U+20, U+A0, U+60C-60D, U+610-612, U+615, U+61B, U+61F, U+621-63A, U+63D, U+640-658, U+65A-65B, U+660-671, U+674, U+679, U+67C, U+67E, U+681, U+685-686, U+688-689, U+691, U+693, U+695-696, U+698, U+69A, U+6A0-6A1, U+6A4, U+6A9-6AD, U+6AF, U+6B5, U+6BA, U+6BC-6BE, U+6C0-6C3, U+6C6-6D0, U+6D2-6D5, U+6DC-6DE, U+6E9, U+6F0-6F9, U+762-763, U+200C-200E, U+2010-2011, U+FB50-FB51, U+FB56-FB59, U+FB66-FB6D, U+FB7A-FB7D, U+FB88-FB95, U+FB9E-FB9F, U+FBA5, U+FBA7-FBB1, U+FBBF-FBC0, U+FBD3-FBDC, U+FBDE-FBDF, U+FBE2-FBE3, U+FBE8-FBE9, U+FBFC-FBFF, U+FD3E-FD3F, U+FDF2, U+FDFC, U+FE70-FE74, U+FE76-FEFC",
    },
  ],
});

export const persianLatin = localFont({
  src: "./vazirmatn-latin-wght-normal.woff2",
  variable: "--font-persian-latin",
  weight: "100 900",
  display: "swap",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0, U+D, U+20-7E, U+A0-FF, U+131, U+152-153, U+1FA-1FB, U+2BC, U+2C6, U+2DA, U+2DC, U+300-301, U+303, U+309, U+323, U+2002, U+2009, U+200B, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+202F, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});
