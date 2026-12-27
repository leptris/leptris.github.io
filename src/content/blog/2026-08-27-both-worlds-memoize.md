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
its own stamp. `readonly: true` is one-way — `Document#readonly!` freezes
the document — so a readonly document's memo has no version to check at
all.

## The rest of the 1.9 line

The line is wider than the cache. The 1.9.0 release adopted the engine's
1.7–1.9 surface: expanded-name attribute access
(`Element#attribute_ns(uri, local)` and `#has_attribute_ns?`, with XML
Namespaces 1.0 semantics), per-attribute namespace accessors
(`Attr#prefix` as written, `Attr#namespace_uri` resolved at read time),
`Leptris::XML.parse(xml, recover: true)` for libxml2's
`XML_PARSE_RECOVER` semantics, and caller-buffer serialization (`#to_xml`
rides `leptris_document/element_serialize_into`, reusing one serialization
through a per-document cache invalidated on mutation).

Around the cache: 1.9.3 completed the readonly read-path cache over a
dozen more readers and made every string crossing the C boundary arrive
UTF-8; 1.9.7 made `DocumentFragment` searchable and added
`Document#last_error_position`; 1.9.11 stopped materialized NodeSets
re-batching; 1.9.8 added the `rake audit:symbols` lockstep drift detector,
which CI now runs; and 1.9.5 committed the read-path harness
(`benchmark/read_paths.rb`) that produced the table above.

## What is memoized

The cache is per-reader, not a blob. 1.6.1 memoized the first four
readers — names, content, children NodeSets, attribute hashes; 1.9.3
completed the set over `namespace`, `namespace_definitions`,
`namespaces`, `keys`, `values`, `attribute_nodes`, `element_children`,
`path`, `css_path`, the text, comment, CDATA and PI content, and
`Document#processing_instructions`. Writable documents cache through the
same readers, each field stamped with the mutation version it was
computed under.

The boundary is the method: a memoized read is not skipped, it is made
cheap. That is why the floors are the Ruby dispatch floor rather than the
C floor — the remaining cost is the call chain, not the walk.

## The lifetime contract, and its price

1.9.5 extended the guard to every borrowed handle: a `c_ptr`-dereferencing
read or mutation on a `Node`, `Element`, `Text`, `Comment`, `CDATA` or PI
raises `Leptris::XML::UseAfterFreeError` once the owning document has
been freed. Before it, `doc.free` followed by `node.name` read freed
memory silently; only `Document`'s own methods checked. Memoized readonly
results stay check-free. 1.9.6 then made the guard the cheapest sufficient
check — `Document#c_ptr.nil?`, since `#free` nils it — clawing back about
20% of the guard's cost on the hottest read.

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
