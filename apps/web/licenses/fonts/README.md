# Font licences

| Font | Use | Source | Licence |
|---|---|---|---|
| Figtree (variable, wght 300–900, upright + italic) | All web marketplace text | Google Fonts, https://fonts.google.com/specimen/Figtree, designed by Erik Kennedy (https://github.com/erikdkennedy/figtree) | SIL OFL 1.1 ([Figtree-OFL.txt](Figtree-OFL.txt)) |
| Noto Sans Bengali (variable) | Fallback for Assamese and Bengali text | Google Fonts, https://fonts.google.com/noto/specimen/Noto+Sans+Bengali (https://github.com/notofonts/bengali) | SIL OFL 1.1 ([NotoSansBengali-OFL.txt](NotoSansBengali-OFL.txt)) |
| Geist Sans | GHOR wordmark only | `geist` npm package (Vercel) | SIL OFL 1.1 (shipped in the package) |

The fonts are loaded with `next/font/google` (see `lib/fonts.ts`). It fetches the official files at build time and serves them from GHOR's own origin. The licence texts were copied unmodified from the google/fonts repository on 2026-12-22.
