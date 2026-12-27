---
title: 'leptris 1.10.0 — the fast parse lane is now the default'
description: 'The page-loop parser that carried the 1.9 wave becomes the default lane in 1.10.0, with no public-header change and a big-endian scan fix for s390x. Every published scoreboard row — parse, serialize, mutation, SAX, XSLT, HTML — now reads ahead of or at parity with the incumbents.'
pubDate: 2026-12-15
author: 'the leptris team'
tags: ['release', 'performance', 'parser', 'benchmarks']
---

1.10.0 is the release where the parser work behind the 1.9 wave becomes
the lane every user gets by default. Nothing in your code changes: the
public headers are byte-identical, handles stay stable for the document's
lifetime, and the whole suite passes unmodified. What changes is that the
fastest parse path no longer needs an opt-in.

## Highlights

- **The page loop is the default lane** — the register-promoted loop over
  per-kind bump pages now runs for every parse; `LEPTRIS_PAGE_LOOP=0`
  selects the classic lane when you need to bisect.
- **Every published row at or ahead** — DOM parse, serialize, mutation,
  SAX, XSLT and HTML measure ahead of or at parity with pugixml, libxml2,
  libxslt and nokogiri.
- **Tree traversal reaches parity with libxml2** — 1.41 → 0.93 µs CPU on
  the traversal shape, closing the last visible loss row.
- **Append passes pugixml** — 140 → 112 µs against pugixml's 118 µs.
- **Big-endian scans find the first byte** — the s390x page-loop scan no
  longer stalls on text that ends in `=` before a `<`.

## What changed

### The default parse lane

The tree pages behind the DOM use a flat-page contract: every
child-bearing node carries its two tree edges at fixed offsets (`+8`
parent, `+12` next-sibling), so walkers decode one unified edge without
asking the node what kind it is, and storage is carved from per-kind bump
pages — elements on element pages, attributes on attribute pages, text on
text pages. The loop over those pages is register-promoted and keeps
multi-attribute work in-loop.

Phases 1–3 shipped across the 1.9.x line behind `LEPTRIS_PAGE_LOOP=1`,
with a nightly fuzz soak leg and a forced-lane CI leg. 1.10.0 turns it on
for everyone and keeps the escape hatch:

```bash
LEPTRIS_PAGE_LOOP=0 ./your-app   # classic lane, for bisection only
```

There is nothing to migrate. Parsing, XPath, serialization and the
bindings keep the same API and the same output.

### Fixes

- **Big-endian SWAR probes marked the wrong lane.** The haszero
  subtraction's borrow chain can light a `0x01` lane on the side the
  borrow runs toward — toward earlier memory bytes on a raw big-endian
  load — so a text run ending `=` before `<` marked the `=` lane ahead of
  the true hit, and the s390x page-loop scan stalled on itself
  (`<OMB>AB==</OMB>`). `dp_find_lt16`, `dp_text_probe32`, `dp_pl_find_lt`
  and `dp_pl_find_lt_guarded` now convert the loaded word to little-endian
  lane order at the boundary, and the classic probes return the first of
  several `<` in one probe word.

## Performance

The 1.9.470 wave set the table the day before; 1.10.0 rides the same
cuts as the default lane.

| shape | before | after | baseline |
|---|---:|---:|---|
| tree traversal (DOM walk) | 1.41 µs | **0.93 µs** | parity with libxml2 |
| append (`create_child`) | 140 µs | **112 µs** | pugixml 118 µs |
| `serialize_text` | — | **−40%** | CI A/B |
| `serialize_attr` | — | **−35%** | CI A/B |
| SAX one-shot fast path | — | **2.0–9.9×** | libxml2 |

A later ubuntu-latest CI artifact (2026-12-17, commit `8ab179a3`) reads:
DOM parse 10.6× libxml2, XPath 6.9–23.9×, SAX 2.6–2.9×, append 3.2×
pugixml, attribute access 4.64×. Every row is tracked with its harness on
the [XML benchmarks](/benchmarks/xml/) and
[XSLT benchmarks](/benchmarks/xslt/) pages — including the rows that sit
at parity rather than ahead.

## Upgrade

- Engine: tag `v1.10.0`.
- Ruby: `gem install leptris -v 1.10.0.0`.
- Python: `pip install leptris==1.10.0.1`.
- TypeScript/WASM: `npm install leptris@0.1.108`.
- **Behavior change to know:** the page loop is now the default parse
  lane. If you are bisecting a parse issue, set `LEPTRIS_PAGE_LOOP=0` to
  compare against the classic lane.

## References

- [#2352](https://github.com/leptris/leptris/issues/2352) — the flat-page
  node contract (phases 1–4).
- [#2298](https://github.com/leptris/leptris/issues/2298) — the SWAR
  first-hit law the big-endian fix follows.
- [The changelog](/changelog) · [XML benchmarks](/benchmarks/xml/) ·
  [XSLT benchmarks](/benchmarks/xslt/) · [parsing models](/docs/parsing)
