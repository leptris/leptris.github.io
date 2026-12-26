---
title: 'leptris gem 1.9.x — writable documents now read as fast as readonly ones'
description: 'Readonly documents were already 13–36× faster through memoization. The 1.9 line gives writable documents the same treatment via a mutation-version cache: 29× on namespace inspection and 11× on children, at readonly parity.'
pubDate: 2026-08-27
author: 'the leptris team'
tags: ['release', 'ruby', 'performance', 'benchmarks', 'api']
---

If you parse with the gem's default — a writable document — every read
used to pay full freight, every time. The 1.9 line (1.9.2 → 1.9.17)
closes that gap: writable documents now memoize reads through a
per-document mutation version, so the DOM-editing workload Nokogiri
users know (parse, query repeatedly, mutate occasionally) performs like
the readonly one between mutations.

## Highlights

- **Writable memoization** — namespace inspection 29× faster, children
  11×, both at readonly parity.
- **Readonly loops 13–36× faster** than 1.9.2 on the same shapes.
- **Single-node queries got their own seam** — `at_xpath` / `at_css`
  skip the NodeSet container and one dispatch (up to 3.6×).
- **A lifetime contract** — reads and mutations on a freed document
  raise `UseAfterFreeError` instead of touching freed memory.
- **UTF-8 on both faces of the boundary** — return values *and* SAX
  callbacks.
- **The engine's 1.7–1.9 surface adopted** — expanded-name attribute
  access, per-attribute namespaces, recover parsing, caller-buffer
  serialization.

## What's new

### Features and API

Reads on a writable document are now cached and invalidated by
mutation, with nothing to opt into:

```ruby
doc = Leptris::XML.parse(xml)   # writable — memoizes, invalidates on write
doc.root.namespaces             # cached
doc.root[:id] = "x"             # advances the document's mutation version
doc.root.namespaces             # recomputed, then cached again

doc.at_xpath("//book[1]")       # single-node seam: no NodeSet allocated
```

`readonly: true` still freezes the document (mutations raise
`ReadOnlyError`) and memoizes unconditionally, which is the cheaper
contract when you never write. Freed-document misuse now raises:

```ruby
doc.free
doc.root.name                   # => Leptris::XML::UseAfterFreeError
```

### How invalidation stays sound

Reads could not memoize on writable documents because any mutation might
stale them — that was the premise. But staleness has another cure:
**invalidate**. Every node-level mutation in the binding passes through
one gate (`ensure_writable!`, confirmed by an audit), plus two
document-level mutators (`root=`, `add_pi`). A per-document mutation
version advanced at those points makes writable memoization sound: each
memoized read stores the version it was computed under, and any bump
discards it.

The first implementation used one shared version stamp per node, and the
mutation-invalidation matrix killed it before any benchmark could
flatter it — one field's recompute restamped the node, resurrecting every
*other* field's stale memo. The shipped design gives each memoized field
its own stamp.

## Performance

Published-gem A/B, committed harness (`bundle exec ruby
benchmark/read_paths.rb`, in the gem):

| loop | before | after | margin |
|---|---:|---:|---|
| namespaces (readonly) | 0.62 s | 0.017 s | 36× |
| attributes (readonly) | 0.63 s | 0.048 s | 13× |
| namespaces (writable) | 0.37 s | 0.013 s | **29× — readonly parity** |
| children (writable) | 0.15 s | 0.014 s | **11× — readonly parity** |
| `at_xpath` loop | 0.011 s | 0.0045 s | 2.5× |

The harness is committed and caught its own PR's regression the day it
landed. Writable namespace inspection had measured 47× slower than the
same readonly loop before the arc.

### Honest floors

Both memo worlds now sit at the Ruby dispatch floor (~7 method calls per
read); SAX and NodeSet unions sit at the C floor. The next real jumps
live upstream — [batch-context XPath eval][560] and the pull-attribute
batch — both filed, both waiting.

## Upgrade

- `gem install leptris -v 1.9.17` — or `gem "leptris"` for the latest
  1.9.x; precompiled platform gems need no system library.
- The 1.9 line rides the engine's 1.7–1.9 surface; every gem release
  from 1.9.86 onward pins its engine and passes the lockstep symbol
  audit in CI (`rake audit:symbols` ships in the gem).
- Behavior change: reads on a freed document now raise
  `UseAfterFreeError` instead of reading freed memory, and both faces of
  the C boundary return UTF-8.

## References

- [The changelog](/changelog) · [the benchmarks](/benchmarks) ·
  [Ruby docs](/docs/ruby) — the read-performance section covers the
  versioned cache.
- [leptris#560](https://github.com/leptris/leptris/issues/560) —
  batch-context XPath eval, the next upstream lever.
- [leptris-ruby](https://github.com/leptris/leptris-ruby) —
  `benchmark/read_paths.rb` reproduces every row above.

[560]: https://github.com/leptris/leptris/issues/560
