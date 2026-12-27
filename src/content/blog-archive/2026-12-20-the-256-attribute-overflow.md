---
title: 'leptris 1.10.6 — correct counts and buffers past 255 attributes'
description: 'An element with 40,000 attributes reported a count of 64, and a caller sizing its snapshot arrays at attribute_count + 1 got writes past the end. The count now saturates at 255 and the accessor reports the exact length.'
pubDate: 2026-12-20
author: 'the leptris team'
tags: ['release', 'correctness', 'memory', 'safety', 'api']
---

1.10.6 fixes a counting bug that only shows up on elements with more than
255 attributes — and when it does, it is a memory-safety bug, not a
cosmetic one. C14N output was truncated, digests overran a count-sized
array, and the attribute snapshot wrote past caller buffers.

## Highlights

- **`leptris_element_attribute_count` is exact again** — 40,000
  attributes report 40,000, not 64.
- **No writes past caller arrays** — the snapshot's trailing offsets sit
  at the loop count, so sizing at `attribute_count + 1` is safe again.
- **C14N and digest cover every attribute** — neither truncates at the
  wrapped count nor overruns its count-sized array.
- **`leptris_element_get_attribute_by_index` takes `size_t`** and walks to
  the real end of the list.
- **The element stays 36 bytes** — the count field is still one byte; it
  now saturates instead of wrapping.

## What changed

### Fixes

- **A one-byte count wrapped mod 256.** The compact element's `attr_count`
  is one byte, and it wrapped: 256 attributes read as 0, 300 as 44,
  40,000 as 64. The linked list was always complete — the walkers saw
  every attribute — but every consumer that trusted the count was wrong.
  Two did more than read a bad number:
  `leptris_element_attributes_snapshot` writes one offset per real
  attribute while placing the trailing offset at the wrapped index, so a
  caller sizing its offset arrays at `attribute_count + 1`, exactly as
  documented, got tens of thousands of writes past its arrays; and c14n
  sized its sorted attribute array from the accessor while digest
  allocated from it and then filled from the full list.
- **The fix is saturation, not a wider field.** `attr_count` stays one
  byte and now means "255 or more": increments stop at 255, parse stamps
  clamp, and removal at saturation recounts the list after the unlink. The
  count accessor walks the list when the byte is saturated and returns the
  exact length.

```c
size_t n = leptris_element_attribute_count(elem);   /* exact, at any width */

/* Two-phase snapshot: NULL buffers return the capacity each lane needs. */
size_t cap = leptris_element_attributes_snapshot(
    elem, NULL, 0, NULL, NULL, 0, NULL, NULL, 0, NULL, NULL, 0, NULL);
char*  names  = malloc(cap);
char*  values = malloc(cap);
size_t name_offs[n + 1], value_offs[n + 1];        /* n + 1 is safe again */

leptris_element_attributes_snapshot(
    elem, names, cap, name_offs, values, cap, value_offs,
    NULL, 0, NULL, NULL, 0, NULL);
```

`test_attr_count` pins 255, 256, 300 and 40,000 attributes: count, list
walk, indexed lookup, snapshot lanes sized `count + 1` with correct
trailing totals, `count(/e/@*)` = 300, c14n coverage past 255, digest
equality and inequality, and the removal recount at saturation
(300 − 46 = 254).

## Upgrade

- Engine: tag `v1.10.6`.
- Ruby: `gem install leptris -v 1.10.6.0`.
- Python: `pip install leptris==1.10.6.0`.
- TypeScript/WASM: `npm install leptris@0.1.114`.
- Behavior change, in your favor: counts, canonical output and digests on
  very wide elements change to the correct values.

## References

- [#2394](https://github.com/leptris/leptris/issues/2394) — the report.
- [The changelog](/changelog) · [internals & FFI](/docs/internals)
