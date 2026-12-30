// @ts-check
import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// The leptris 1.10 release train (1.10.0–1.10.19) was folded into one digest
// post, per the news editorial policy. The per-version notes live in
// src/content/blog-archive/ (outside the blog collection, so they no longer
// build, list or feed); each old URL redirects to its anchor in the digest.
// Astro emits a static stub page at the old path with the fragment intact in
// both the meta refresh and the link.
const DIGEST = '/blog/2026-12-28-leptris-1-10-release-train/';
const trainRedirects = {
  '/blog/2026-12-15-leptris-1-10-the-flat-page-contract': `${DIGEST}#v1-10-0`,
  '/blog/2026-12-16-leptris-1-10-1-xsl-pattern-ladder-xsd-1-11': `${DIGEST}#v1-10-1`,
  '/blog/2026-12-17-fuzzing-leptris-the-arena-spill-crash': `${DIGEST}#v1-10-2`,
  '/blog/2026-12-18-fusing-not-attr-xpath-predicates': `${DIGEST}#v1-10-3`,
  '/blog/2026-12-19-page-loop-compact-offsets': `${DIGEST}#v1-10-4`,
  '/blog/2026-12-20-policy-knobs-and-document-writers': `${DIGEST}#v1-10-5`,
  '/blog/2026-12-20-the-256-attribute-overflow': `${DIGEST}#v1-10-6`,
  '/blog/2026-12-21-whatwg-head-run-whitespace': `${DIGEST}#v1-10-7`,
  '/blog/2026-12-21-html4-nested-table-stays-in-cell': `${DIGEST}#v1-10-8`,
  '/blog/2026-12-22-leptris-1-10-9-xslt-positional-predicates': `${DIGEST}#v1-10-9`,
  '/blog/2026-12-23-leptris-1-10-10-cross-thread-overflow-table': `${DIGEST}#v1-10-10`,
  '/blog/2026-12-24-leptris-1-10-11-recover-mode-parity': `${DIGEST}#v1-10-11`,
  '/blog/2026-12-24-leptris-1-10-12-fragment-recovery': `${DIGEST}#v1-10-12`,
  '/blog/2026-12-25-leptris-1-10-13-ractor-safe-xpath-cache': `${DIGEST}#v1-10-13`,
  '/blog/2026-12-25-leptris-1-10-14-process-wide-xslt-dispatch': `${DIGEST}#v1-10-14`,
  '/blog/2026-12-26-leptris-1-10-15-recover-entity-ref-diagnostics': `${DIGEST}#v1-10-15`,
  '/blog/2026-12-26-leptris-1-10-16-xslt-document-face': `${DIGEST}#v1-10-16`,
  '/blog/2026-12-26-leptris-1-10-18-small-document-fixed-cost': `${DIGEST}#v1-10-18`,
  '/blog/2026-12-27-leptris-1-10-19-xslt-overtakes-libxslt': `${DIGEST}#v1-10-19`,
  // The 1.2.0-1.9.17 week: engine/C/Ruby 1.2.0, Python 1.6.1 and Ruby 1.9.x
  // folded into one digest (2026-08-27), per the same policy.
  '/blog/2026-08-23-leptris-1-2-0-the-race-per-language':
    '/blog/2026-08-27-leptris-1-2-0-to-1-9-17/#v1-2-0',
  '/blog/2026-08-24-beating-lxml-at-everything':
    '/blog/2026-08-27-leptris-1-2-0-to-1-9-17/#v1-6-1-python',
  '/blog/2026-08-27-both-worlds-memoize':
    '/blog/2026-08-27-leptris-1-2-0-to-1-9-17/#v1-9-17',
};

export default defineConfig({
  site: 'https://www.leptris.org',
  integrations: [vue(), mdx(), sitemap()],
  redirects: trainRedirects,
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    shikiConfig: {
      theme: 'github-dark',
      wrap: true,
    },
  },
});
