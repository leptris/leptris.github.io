---
title: 'leptris 1.10.9 — XSLT positional predicates are linear in sibling width'
description: 'A pattern step ending in a numeric predicate was quadratic in the number of siblings, so Metanorma bilingual flatxml_step1 hung on wide documents. The 4,000-sibling repro drops from 0.10 s to 0.012 s CPU, in line with a plain name test.'
pubDate: 2026-12-22
author: 'the leptris team'
tags: ['release', 'xslt', 'performance', 'benchmarks']
---

1.10.9 removes a quadratic walk from the XSLT pattern matcher. Any
template whose match pattern ends in a numeric positional predicate —
`*[1]`, or `/*[local-name()='doc-container']/*[1]` — paid a cost that
grew with the *parent's* width for every candidate, so a document with
thousands of siblings turned a stylesheet into a hang.

## Highlights

- **Positional predicate patterns are linear** — a `[1]` pattern tests
  the first child and never walks the parent's width.
- **The 4,000-sibling repro runs in 0.012 s CPU** — down from 0.10 s, the
  same as a no-predicate name test.
- **Growth is now linear** — the shape used to cost ~16× per 4× width.
- **Metanorma's bilingual `flatxml_step1` sheet completes** on wide
  documents instead of hanging.
- **Bindings ride in lockstep** — gem 1.10.9.0 with per-Ractor caches,
  PyPI 1.10.9.0 with a wider wheel matrix, npm 0.1.118, crate 1.10.9.

## What changed

### Performance

`step_position_matches` already stopped its position walk at the
requested position, but every candidate still called the public
`leptris_node_previous_sibling()` — which re-walks the parent's child
chain from the first child, O(siblings) per call. The transform therefore
stayed quadratic in the sibling count. The walk now goes **forward** from
the parent's first child over the O(1) next-sibling edges
(`leptris_tree_node_next_sibling` / `leptris_node_parent_inline`) and
stops the moment the count reaches the requested position; a candidate
below the requested position is a miss.

```xml
<!-- Both match patterns stay on the fast ladder, at any sibling width. -->
<xsl:template match="/*[local-name()='doc-container']/*[1]" />
<xsl:template match="b:sections/b:clause[1]" />
```

```c
LeptrisXslt sheet = leptris_xslt_parse_file("flatxml_step1.xsl");
LeptrisDocument doc = leptris_parse_file("wide.xml", NULL);
char* out = leptris_xslt_apply_string(sheet, doc);   /* no longer hangs */

leptris_free_string(out);
leptris_document_free(doc);
leptris_xslt_free(sheet);
```

| shape | before | after | baseline |
|---|---:|---:|---|
| 4,000-sibling positional-predicate repro | 0.10 s CPU | **0.012 s CPU** | ≈ a no-predicate name test |
| cost growth per 4× sibling width | **~16×** | **≈ linear** | quadratic before |

Pinned by `XsltPatterns.NumericPredicateStopsAtTheWantedPosition`,
`XsltPatterns.NumericPositionalPredicateBoundaries`, and two CPU-ratio
guards (`XsltPatterns.NumericPredicateWideSiblingsSubQuadratic`,
`PerfRegression.PositionalPatternScalesLinearly`).

### Binding rides

- **leptris-ruby 1.10.9.0** — Ractor fixes: per-Ractor caches for CSS
  translation, namespace-bound XPath sets, SAX kind templates and the
  capability descriptor; the `install_child_klasses` map is stored frozen
  and shareable; shareable HTML fragment table chains; seven new
  worker-Ractor specs.
- **leptris-py 1.10.9.0** — the wheel matrix: one macOS universal2 wheel,
  manylinux2014 tags for i686 and armv7l (glibc-2.17 libm compat
  re-link), musllinux_1_2 for x86_64/aarch64/armv7l/i686, and
  win32/win_amd64/win_arm64.
- **leptris-ts 0.1.118**, **leptris-rs 1.10.9** — same engine.

## Upgrade

- Engine: tag `v1.10.9`.
- Ruby: `gem install leptris -v 1.10.9.0`.
- Python: `pip install leptris==1.10.9.0`.
- TypeScript/WASM: `npm install leptris@0.1.118`.
- Rust: `cargo add leptris@1.10.9`.
- No behavior change: transforms produce the same output, in linear time.

## References

- [#2414](https://github.com/leptris/leptris/issues/2414) — the
  positional-predicate report.
- [The changelog](/changelog) · [XSLT docs](/docs/xslt) ·
  [XSLT benchmarks](/benchmarks/xslt/)
