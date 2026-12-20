---
title: 'The 256-attribute overflow: saturating a one-byte count'
description: 'An element with 40,000 attributes reported 64. Why the compact attr_count byte wrapped, how the snapshot wrote past callers'' arrays, and the saturation fix.'
pubDate: 2026-12-20
author: 'the leptris team'
tags: ['release', 'correctness', 'memory']
---

The #2394 report showed a startling number: an element with 40,000
attributes reported `leptris_element_attribute_count` = 64. 40,000 mod
256 is 64.

## The byte that wrapped

The compact element struct is 36 bytes, and its attribute count is one
byte: `uint8_t attr_count`. The linked list was always complete — the
walkers saw every attribute — but the count field wrapped at 256.
`leptris_element_attribute_count` returned the wrapped byte, so any
caller that trusted it saw 0 for 256 attributes, 44 for 300, 64 for
40,000.

Two consumers did more than read a wrong number:

- **`leptris_element_attributes_snapshot`** walks the real linked list
  to write one offset per attribute, but placed the trailing offset
  (the total lane length) at index `elem->attr_count` — the wrapped
  value. A caller that sized its offset arrays at
  `attribute_count + 1`, exactly as documented, got tens of thousands
  of writes past its arrays and an interior slot clobbered.
- **c14n** sized its sorted attribute array from the accessor and
  stopped copying at the wrapped count — truncating canonical output.
  **digest** allocated from the wrapped count and then filled the
  array from the full list. Copy loops stored the count in `uint8_t`.

## The fix

The count field stays one byte (the element layout is pinned at 36
bytes) and now **saturates**: `255` means "255 or more". Increments
stop at 255; parse stamps clamp; removal at saturation recounts the
linked list after the unlink. `leptris_element_attribute_count` walks
the list when the byte is saturated and returns the exact length. The
snapshot's trailing offsets use the loop count — the number of
attributes actually written. `leptris_element_get_attribute_by_index`
takes `size_t` and walks to the real end, and the copy loops, c14n,
digest and XPath compare no longer narrow the count to a byte.

## Tests

New `test_attr_count` covers 255, 256, 300 and 40,000 attributes:
count, list walk, indexed lookup, snapshot lanes sized `count + 1` with
correct trailing totals, XPath `count(/e/@*)` = 300, c14n coverage past
255, digest equality/inequality, and the removal recount at saturation
(300 − 46 = 254).

1.10.6 ships with gem 1.10.6.0, PyPI 1.10.6.0 and npm 0.1.114, all
registry-verified.
