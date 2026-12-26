---
title: 'leptris 1.10.4 — serializing a byte-tight parse no longer crashes'
description: 'A 1.2 MB document whose arena landed byte-tight crashed on serialize with a bus error. The page loop now writes its tree edges through the document-aware encoder, and the crashing document is a committed regression fixture.'
pubDate: 2026-12-19
author: 'the leptris team'
tags: ['release', 'correctness', 'memory', 'safety', 'parser']
---

1.10.4 fixes a crash on ordinary, well-formed input: a 1.2 MB document
whose parse arena happened to be sized to the byte bus-errored the moment
its children were serialized. If you parse and re-serialize documents of
any size, take this patch.

## Highlights

- **No bus error on serialize** — the page loop's tree edges and text
  offsets go through the document-aware compact encoder.
- **In-range deltas keep the fast path** — the plain inline subtraction
  survives; only out-of-range deltas take the overflow table.
- **The crashing document is a fixture** — `test_page_loop_spill` parses
  and serializes the 1.2 MB input; it crashes on 1.10.3 and passes now.
- **Output is unchanged** — same bytes, same handles, same API.

## What changed

### Fixes

- **A truncated sibling pointer.** Since 1.10.0 the default parse lane is
  the page loop, which carves nodes from per-kind bump pages in the
  document arena. On a short page allocation it hands the rest of the
  document to the classic path, and when the arena is exhausted the pool
  serves a malloc'd extension block — so one tree can hold nodes that are
  gigabytes apart. The page loop still wrote its edges
  (`parent_off`, `next_sibling_off`, `first_child_off`,
  `first_attribute_off`, `ns_cache_off`, text content, owner-doc) with a
  raw `(int32_t)` pointer-difference cast; a delta beyond `INT32_MAX`
  truncates to a small integer, decoding produces a wild pointer, and
  serializing that tree crashes. Every page-loop write now goes through
  `leptris_compact_int32_encode_doc_inline`, whose out-of-range entries
  are tagged with the document — the page-loop twin of the classic-path
  fix in #2371.

The reproducer's numbers explain why this stayed hidden: the arena uses
4433792 of 4433798 bytes, and one short allocation tips the remainder into
an extension block more than 2 GB away on macOS arm64.

```c
/* The reported path: parse, then serialize a child. */
LeptrisDocument doc = leptris_parse_file("Document Templates.xml", NULL);
LeptrisElement child = leptris_element_first_child_any(
    leptris_document_root(doc));
char* xml = leptris_element_serialize(child, NULL);   /* crashed before */

leptris_free_string(xml);
leptris_document_free(doc);
```

## Upgrade

- Engine: tag `v1.10.4`.
- Ruby: `gem install leptris -v 1.10.4.0`.
- Python: `pip install leptris==1.10.4.0`.
- TypeScript/WASM: `npm install leptris@0.1.112`.
- No behavior change: serialized output is byte-identical, the crash is
  gone.

## References

- [#2384](https://github.com/leptris/leptris/issues/2384) — the report,
  with the 1.2 MB fixture that reproduces it.
- [#2371](https://github.com/leptris/leptris/issues/2371) — the classic
  path's cast fix, which this completes.
- [The changelog](/changelog) · [internals & FFI](/docs/internals)
