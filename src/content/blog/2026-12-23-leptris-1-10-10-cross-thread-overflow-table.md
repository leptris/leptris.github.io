---
title: 'leptris 1.10.10 — a document can change threads'
description: 'A document parsed on one thread and serialized on another could dereference a NULL name and crash. The compact overflow table is process-wide now, which fixes the intermittent segfault in non-main Ruby Ractors.'
pubDate: 2026-12-23
author: 'the leptris team'
tags: ['release', 'safety', 'memory', 'ruby', 'correctness']
---

1.10.10 fixes an intermittent crash with a threading shape that is
completely legal: parse or mutate a document on one thread, serialize or
free it on another. Ruby Ractors and worker pools do this constantly, and
binding finalizers run on whatever thread the GC chooses.

## Highlights

- **Cross-thread documents work** — a value written on the creating
  thread decodes correctly on any other thread.
- **The intermittent Ractor segfault is gone** — the `fast_element_xml`
  crash seen when a metanorma compile ran in a non-main Ractor.
- **The exact `INT32_MIN` boundary is covered** — a delta equal to the
  sentinel value spills to the table instead of being stored raw.
- **Pinned by a cross-thread test** — a sentinel written on one thread
  decodes on another, through all three encoders.

## What changed

### Fixes

- **A thread-local table behind process-wide data.** Every int32
  self-relative field — `name_off`, the parent/sibling/child edges, text
  content — stores out-of-range deltas in an `INT32_MIN`-sentinel overflow
  table. That table was thread-local, but a document is not
  thread-bound: a sentinel written on the creating thread missed the
  reading thread's empty table, the decode returned NULL, and
  `serialize_element_compact` dereferenced the NULL name. The table is now
  process-global, guarded by one mutex — the same precedent as the
  root-document map — and `leptris_compact_cleanup_document` walks the
  per-document chain under that lock.
- **The sentinel delta itself was stored raw.** A delta of exactly
  `INT32_MIN` is the sentinel value, and it was written with no table
  entry, so the decode returned NULL. It now spills like any other
  out-of-range delta.

```ruby
# Parse on one thread, serialize on another — legal, and safe since 1.10.10.
doc = Leptris::XML.parse(File.read("document.xml"))
Thread.new { doc.to_xml }.value
```

Ractors and worker pools take the same path at larger scale, and binding
finalizers free documents on whatever thread the GC chooses.

The engine-level pin is
`test/concurrency/test_compact_overflow_cross_thread.cpp`: a sentinel
written on one thread decodes on another, and the exact-`INT32_MIN` delta
spills and decodes through the out-of-line, inline and doc-tagged
encoders.

## Upgrade

- Engine: tag `v1.10.10`.
- Ruby: `gem install leptris -v 1.10.10.0`.
- Python: `pip install leptris==1.10.10.0`.
- TypeScript/WASM: `npm install leptris@0.1.119`.
- Rust: `cargo add leptris@1.10.10`.
- No behavior change: same output, same API. Anyone running documents
  across threads — Ractors, worker pools, finalizers — should treat this
  as a required upgrade.

## References

- [#2422](https://github.com/leptris/leptris/issues/2422) — the
  cross-thread overflow-table report.
- [The changelog](/changelog) · [internals & FFI](/docs/internals) ·
  [Ruby docs](/docs/ruby)
