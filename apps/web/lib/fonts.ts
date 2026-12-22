import { Figtree, Noto_Sans_Bengali } from 'next/font/google';
import { GeistSans } from 'geist/font/sans';

// Typography (2026-12-22): Figtree is GHOR's typeface for all marketplace text.
//  - next/font/google downloads the official Google Fonts files at build time and serves
//    them from our own origin (no browser request to Google), with size-adjusted
//    fallbacks so the swap doesn't shift layout. Figtree is the variable font (wght
//    300–900), upright and italic.
//  - Noto Sans Bengali covers Assamese and Bengali text, which Figtree has no glyphs for.
//    It is never preloaded, and its @font-face carries the Bengali unicode-range, so it is
//    only downloaded when a page actually contains Bengali-script text.
//  - Geist stays for one thing only: the GHOR wordmark (components/logo.tsx), which is
//    unchanged.
// Licences (SIL OFL 1.1): licenses/fonts/.

export const figtree = Figtree({
  subsets: ['latin', 'latin-ext'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-figtree',
});

export const notoSansBengali = Noto_Sans_Bengali({
  subsets: ['bengali'],
  display: 'swap',
  preload: false,
  variable: '--font-noto-bengali',
});

export const wordmarkFont = GeistSans;

/** Class names that define every font variable; put them on <html>. */
export const fontVariables = [figtree.variable, notoSansBengali.variable, wordmarkFont.variable].join(' ');
