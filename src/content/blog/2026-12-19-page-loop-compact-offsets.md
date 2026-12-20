---
title: 'When the page loop spilled: a byte-tight arena and a truncated offset'
description: 'A 1.2 MB document with an arena sized to the byte bailed to the classic path, spilled pool allocations 2 GB away, and resumed the page loop with a raw int32 cast. The #2384 fix and the regression fixture.'
pubDate: 2026-12-19
author: 'the leptris team'
tags: ['release', 'performance', 'memory']
---

The #2384 report began with a macOS arm64 `fast_element_xml` bus error
when a consumer parsed a 1.2 MB MDG document and serialized its
children. The crash was in `serialize_element_compact`, walking a
sibling pointer that pointed nowhere. The input itself is ordinary
well-formed XML.

## A parse that changes lanes

Since 1.10.0 the default parse lane is the page loop: elements, texts,
attributes and namespace caches are carved in contiguous per-kind
pages through the document arena's bump pointer. It is fast because
the hot loop never sees a general allocator — every node comes from
the next slot in the current page.

The page loop can bail. On a short page allocation it hands the rest
of the document to the classic path, which allocates from the pool.
The pool is arena-backed too, but when the arena is exhausted the pool
serves a malloc'd extension block. When the page loop runs again, its
nodes and the classic nodes are in the same tree, but their addresses
are far apart.

How far apart? On the reproducer the arena is sized to the byte:
**4433792 of 4433798 bytes used**. One short allocation tips it into an
extension block more than **2 GB** away on macOS arm64.

## The truncation

Tree edges in the compact DOM are self-relative `int32` offsets:
`parent_off`, `next_sibling_off`, `first_child_off`, `first_attribute_off`,
`ns_cache_off`, `name_off`, `content_off`, `owner_doc_off`. The classic
path already had an overflow-aware encoder — `leptris_compact_int32_encode_doc_inline`
— with an `INT32_MIN` sentinel and a document-tagged overflow table
(#2371). The page loop had been missed: it still wrote every edge with
a raw `(int32_t)` pointer-difference cast.

In-range deltas are fine. A heap-to-arena delta beyond `INT32_MAX`
truncates to an arbitrary small integer; decoding it produces a wild
pointer. Serializing that tree walks the corrupted sibling pointer and
crashes.

## The fix

Every page-loop write now goes through the document-aware encoder:

- `dp_pl_init_text`: parent, content (via
  `leptris_textnode_set_content_ptr_doc`), owner-doc;
- `dp_pl_init_elem`: parent, name;
- the five child/sibling wiring sites and the `first_attribute_off` /
  `ns_cache_off` stores.

In-range deltas keep the plain inline subtraction, so the hot path is
unchanged.

The regression test, `test_page_loop_spill`, parses and serializes the
1.2 MB fixture — from the lutaml/ea spec data, BSD-2-Clause — whose
arena lands byte-tight. It crashes on 1.10.3 and passes after the fix.

1.10.4 ships with gem 1.10.4.0, PyPI 1.10.4.0 and npm 0.1.112, all
registry-verified.
