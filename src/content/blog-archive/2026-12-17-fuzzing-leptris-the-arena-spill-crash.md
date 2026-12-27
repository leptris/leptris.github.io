---
title: 'leptris 1.10.2 — a recover-parse crash the nightly fuzzer found'
description: 'A malformed document whose DTD entity expansion exhausts the parse arena crashed the XPath attribute axis with an out-of-bounds read. 1.10.2 stores those tree edges in the overflow-aware encoder; the 625-byte crash input is now a regression test.'
pubDate: 2026-12-17
author: 'the leptris team'
tags: ['release', 'fuzzing', 'safety', 'parser', 'memory']
---

1.10.2 fixes a memory-safety bug in a path most users never reach and
fuzzers reach quickly: a recover-parsed document whose DTD entity
expansion exhausts the parse arena. Reading `//@*` on such a document
dereferenced a wild attribute pointer. If you parse untrusted input — or
input you do not control — this is the release to be on.

## Highlights

- **No out-of-bounds read on the attribute axis** — tree-edge offsets that
  overflow the int32 range now spill to the document-tagged overflow table
  instead of truncating.
- **The exact crash input is pinned** — the minimized 625-byte document is
  a regression test, so it cannot come back silently.
- **The ASan RSS lane stopped flaking** — only the upper bound gates now,
  because negative RSS growth is legitimate page reclaim.
- **In-range offsets keep the fast path** — the normal parse path is
  unchanged; only out-of-range deltas take the table.

## What changed

### Fixes

- **A truncated offset became a wild pointer.** The arena is sized from
  the input census, so a recover-parsed document whose DTD entity
  expansion exhausts it makes the arena-backed pool serve an extension
  block far outside the int32 compact range — more than a terabyte away in
  the crashing run. `direct_parse` stored `first_attribute_off` (and the
  tree edges) with a raw `(int32_t)` pointer-difference cast; the delta
  truncated to a wild pointer and the `//@*` attribute axis read
  `attr->name_view` out of bounds. The stores now use the document-tagged
  compact encoders: out-of-range deltas land in the overflow table
  (`INT32_MIN` sentinel, keyed by field address, freed with the document)
  while in-range deltas keep the plain inline subtraction.
- **A flaky sanitizer assertion.** The ASan RSS-bound assert fired on
  negative growth, which is legitimate page reclaim; it now gates only the
  upper bound, so the lane can hold the line.

```c
/* The pinned regression: recover-parse a document whose entity expansion
   spills the arena, then read every attribute. */
LeptrisParseOptions o = {0};
o.recover = 1;
LeptrisDocument doc = leptris_parse_string_ex(xml, len, &o, &status);

LeptrisXPathResult all = leptris_xpath_eval(doc, NULL, "//@*");
printf("%zu attributes\n", leptris_xpath_result_count(all));

leptris_xpath_result_free(all);
leptris_document_free(doc);
```

### How it was found

Five libFuzzer targets (`fuzz_parse`, `fuzz_mutate`, `fuzz_xpath`,
`fuzz_xslt`, `fuzz_html`) run against main every night under ASan, with
grammar-aware seed generators behind them. On the night of 2026-12-16
`fuzz_xpath` reported an ASan heap-buffer-overflow in
`vm_apply_axis_attribute`; the minimized 625-byte input is now
`XPathAttributeAxis.SpilledArenaAttributeOffsetDecodes`. The same
discipline is available to you: `-DLEPTRIS_ENABLE_FUZZING=ON` builds the
harnesses, and `-DLEPTRIS_ENABLE_ASAN=ON` builds the suite under
AddressSanitizer.

## Upgrade

- Engine: tag `v1.10.2`.
- Ruby: `gem install leptris -v 1.10.2.0`.
- Python: `pip install leptris==1.10.2.0`.
- TypeScript/WASM: `npm install leptris@0.1.110`.
- No behavior change: output is identical, the crash is gone. Anyone
  parsing untrusted input with recover mode should treat this as a
  required upgrade.

## References

- [The changelog](/changelog) — the 1.10.2 entry.
- [Getting started (C)](/docs/getting-started) — ASan and fuzzing build
  flags.
- [Internals & FFI](/docs/internals) — the memory model behind the
  overflow table.
