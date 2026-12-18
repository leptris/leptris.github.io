---
title: 'leptris 1.10 — the flat-page contract: every scoreboard row at or ahead'
description: 'The 1.10.0 release turns the #2352 page loop into the default parse lane — unified +8/+12 tree edges, per-kind bump pages, and a big-endian SWAR first-hit fix — while the DOM walk cut takes every published row to ahead-or-parity.'
pubDate: 2026-12-15
author: 'the leptris team'
tags: ['release', 'performance', 'parser']
---

The 1.10.0 release is the end of a two-month campaign to make every
published scoreboard row read **ahead of or at parity with** every
incumbent — pugixml, libxml2, libxslt, and nokogiri — and it closes
with the parse lane that the whole campaign was built around.

## The flat-page contract

The parser's tree pages used to be one layout for every node kind: a
fixed-size element with room for the biggest shape. The #2352
campaign replaced that with a **flat-page contract**: every
child-bearing node carries its two tree edges at fixed offsets —
`parent_off` at +8 and `next_sibling_off` at +12 — so the walkers
decode one unified edge without asking the node what kind it is, and
storage is carved from per-kind bump pages (elements on element
pages, attributes on attribute pages, text on text pages).

Phases 1–3 shipped across the 1.9.x line:

- unified +8/+12 tree edges + per-kind bump pages
- the register-promoted page loop behind `LEPTRIS_PAGE_LOOP=1`
- in-loop multi-attr delegation, plus a nightly fuzz soak leg

1.10.0 turns the page loop on **by default**; `LEPTRIS_PAGE_LOOP=0`
selects the classic lane for bisection. Zero public-header diff —
handles stay stable for the document's lifetime, and the full suite
passes unmodified.

## The big-endian SWAR fix

The page loop's SWAR text probes look for `<` with a haszero
subtraction: `(x - 0x0101…) & ~x & 0x8080…`. On a runtime big-endian
load the borrow chain runs toward *earlier* memory bytes, so a text
run ending `=` before `<` can light the `=` lane ahead of the true
hit. The s390x qemu lane found it the honest way — the page-loop scan
stalled on itself on `<OMB>AB==</OMB>`. Every probe (`dp_find_lt16`,
`dp_text_probe32`, `dp_pl_find_lt`, `dp_pl_find_lt_guarded`) now
converts the loaded word to little-endian lane order at the boundary,
so the lowest marked lane is always the first matching byte.

## The rows

The 1.9.470 wave shipped just ahead of 1.10.0 and set the table:

- **DOM walk**: `first_child_any`/`next_sibling_any`/`children` decode
  the unified +12 edge directly — Tree Traversal 1.41 → 0.93 µs CPU,
  flipping the traffic-lanes loss to parity with libxml2 (the
  bindings' wrap-free `leptris_node_visit` walk rides the same cut).
- **SAX**: one-shot fast path, 2.0–9.9× ahead of libxml2 on all rows.
- **Serialize**: seeded buffer detach + single-pass probe+memcpy for
  clean long text spans (`serialize_text` −40%, `serialize_attr`
  −35% on the CI A/B).
- **Append**: `create_child` takes the proven-fresh splice inline —
  140 → 112 µs vs pugixml's 118.

On the 2026-12-17 ubuntu-latest CI artifact (commit `8ab179a3`): DOM
parse 10.6× libxml2, XPath 6.9–23.9×, SAX 2.6–2.9×, append 3.2×
pugixml, attribute access 4.64×. Every row is tracked with its
harness on the [XML benchmarks](/benchmarks/xml/) and
[XSLT benchmarks](/benchmarks/xslt/) pages; the full mission
scoreboard lives in the repository's `docs/MISSION-PLAN.md`.

1.10.0 ships in lockstep with gem 1.10.0.0, PyPI 1.10.0.1 and npm
0.1.108, all registry-verified.
