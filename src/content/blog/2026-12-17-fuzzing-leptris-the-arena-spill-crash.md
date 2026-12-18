---
title: 'What the nightly fuzzer found: the arena-spill crash behind leptris 1.10.2'
description: 'A recover-parsed document whose DTD entity expansion exhausted the parse arena made the pool hand out an extension block far outside int32 range. The cast truncation that followed is the fuzzing story of 1.10.2.'
pubDate: 2026-12-17
author: 'the leptris team'
tags: ['release', 'fuzzing', 'safety', 'parser']
---

Every night the fuzz harnesses run against main: five libFuzzer
targets (`fuzz_parse`, `fuzz_mutate`, `fuzz_xpath`, `fuzz_xslt`,
`fuzz_html`) under ASan, with grammar-aware seed generators behind
them. On the night of 2026-12-16, `fuzz_xpath` found a real crash: an
ASan heap-buffer-overflow in `vm_apply_axis_attribute` reading
`attr->name_view` through a wild attribute pointer.

## The crash

The input is a malformed DTD document — a billion-laughs-shaped entity
chain that exhausts the parse arena during recovery. The parser's
arena is sized from the input census, so once the DTD's entity
expansion consumes the span, the arena-backed pool falls back to a
tracked **extension block** — a plain `malloc` that can sit more than
a terabyte away from the span (1.2 TB in this run).

That is fine for absolute pointers — the expanded strings live in the
extension — but not for the compact **int32 offsets** the tree edges
are stored in. `direct_parse` wrote `elem->first_attribute_off` with a
raw `(int32_t)((char*)attr - (char*)elem)` cast. The 1.2 TB
difference truncated into a small negative number, so decoding the
attribute pointer landed *before* the arena — and the XPath `//@*`
attribute axis read eight bytes at that wild address.

## The fix

The offsets that shared the raw-cast pattern now use the
**document-tagged compact encoders**:

- `first_attribute_off` stores in `dp_add_attr_inline` and the
  `dp_parse_attrs` fast loop;
- the `dp_wire_typed` tree edges (parent, next-sibling, first-child).

In-range deltas keep the plain inline subtraction — no cost on the
normal path. Out-of-range deltas spill to the overflow table
(`INT32_MIN` sentinel, keyed by field address, referenced from the
document so they are freed with it). The decoder already handled the
sentinel.

The minimized 625-byte crash input is pinned in
`test/xpath/test_xpath.cpp` as
`XPathAttributeAxis.SpilledArenaAttributeOffsetDecodes`: recover-parse
it and evaluate `//@*` — before the fix, ASan reads through the
truncated pointer; after, the sentinel decodes back to the spilled
attribute.

## Why the gates exist

The nightly fuzzer and the ASan/TSan lanes are the safety
claim of the mission made auditable: memory-safe under sanitizers,
fuzz-clean, reproducibly built. The same week also removed a flaky
assertion from the ASan RSS-bound test (negative RSS growth is
legitimate page reclaim, so only the upper bound gates), so the ASan
lane can hold the line.

1.10.2 ships in lockstep with gem 1.10.2.0, PyPI 1.10.2.0 and npm
0.1.110, all registry-verified.
