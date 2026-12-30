---
title: 'leptris 1.2.0 — namespace-bound XPath, four languages, one race'
description: 'A prefix in an XPath expression now means the namespace it is bound to, not the spelling the document used. Programmatic roots are safe to attach and free, serialized namespaces survive a reparse, and the same engine ships to C, Ruby, Python and Rust.'
pubDate: 2026-08-23
author: 'the leptris team'
tags: ['release', 'xpath', 'api', 'benchmarks', 'ruby', 'python', 'rust']
---

leptris 1.2.0 is for anyone who queries namespaced XML, in C or through
a binding: bind a prefix once and every prefixed name test resolves by
*namespace*, so `//t:title` matches the element whatever prefix — or
default namespace — the document spelled it with. The release also makes
programmatically built roots safe to attach and free, and makes
serialized namespace bindings survive a reparse.

## Highlights

- **Namespace-bound XPath** — `LeptrisXPathNsSet` plus
  `leptris_xpath_eval_ns`: prefixed name tests compare URIs, not
  spellings.
- **`//t:*` is namespace-scoped** — it used to match every element in
  the document.
- **Programmatic roots work end to end** — `leptris_document_set_root`
  accepts a root from `leptris_element_create`, and freeing that document
  no longer touches freed memory.
- **Serializer round-trips namespaces** — names emit `prefix:name`, and
  CDATA containing `]]>` splits the way libxml2 splits it.
- **Ruby**: `Leptris::XML::Document.create` builds an empty document with
  its own pool — no sentinel parse — plus `Document#root=` and
  `Attr#to_xml`.
- **Python**: the binding has its own repository and publishes to PyPI as
  `leptris`, with an lxml-shaped API.

## What's new

### Features and API

C — bind the prefix, evaluate once:

```c
#include <leptris.h>

LeptrisXPathNsSet ns = leptris_xpath_ns_set_new();
leptris_xpath_ns_set_add(ns, "t", "https://example.org/types");

LeptrisXPathResult titles =
    leptris_xpath_eval_ns(doc, NULL, "//t:title", ns);
printf("%zu titles\n", leptris_xpath_result_count(titles));

leptris_xpath_result_free(titles);
leptris_xpath_ns_set_free(ns);
```

Ruby — prefixed XPath resolves against the document's in-scope
declarations, so no binding set is needed:

```ruby
doc = Leptris::XML.parse(xml)
doc.xpath("//t:title")
```

Python — `find`/`findall` accept full XPath 1.0 and `xpath` takes a
namespace map:

```python
from leptris import fromstring

root = fromstring(xml)
root.xpath("//t:title", namespaces={"t": "https://example.org/types"})
```

### Fixes

- **`//t:*` selected the whole document.** Prefix-star name tests were
  namespace-blind in both the compiler fusion and the matcher. Name tests
  now carry their prefix and compare namespaces.
- **A built root could not be attached.** The mutation-block fast path in
  `leptris_element_create` skipped root-to-document registration, so
  `leptris_document_set_root` rejected the root and detached elements
  could not resolve their document. Found through [moxml]'s adapter
  contract (lutaml/moxml#96).
- **Freeing that document read freed memory.** `leptris_document_free`
  released mutation blocks before unregistering from the root map; the
  unregister now runs first.
- **A reparse lost the bindings.** Element and attribute names now
  serialize as `prefix:name`.

## How namespace-bound matching works

XPath 1.0 gives a prefixed name test no meaning by itself: the spec says
the prefix in the expression is bound to a namespace *by the host
language*, not by the document. Before 1.2.0 the engine compared the
prefix it found in the expression with the prefix the document wrote; a
document that used another prefix for the same URI, or a default
namespace, did not match.

Now the host binds the prefix: `leptris_xpath_ns_set_add(ns, "t", uri)`
records the mapping, and every prefixed name test in the expression is
compared by namespace URI. An element matches when it carries the bound
namespace through any prefix or as the default namespace — the spelling
the document chose is irrelevant. The same rule reaches the prefix
wildcard: `//t:*` selects only the elements in `t`'s namespace.

XPointer already had a syntax for the same idea: an
`xmlns(prefix=uri)` component in a pointer now binds the subsequent
`xpointer()` bodies instead of being skipped.

## The language bindings

The C API is the engine; the bindings follow it. The Ruby gem gained
`Leptris::XML::Document.create`, which builds an empty document with its
own pool — no sentinel parse — plus `Document#root=` and `Attr#to_xml`.
The Python binding has its own repository and publishes to PyPI as
`leptris`, with an lxml-shaped API: `find`/`findall` accept full XPath 1.0
and `xpath` takes a namespace map. And the Rust bindings (crate
`leptris`, `bindings/rust`) landed in the same line: safe
`Document`/`Element` wrappers with `Drop`, a `LeptrisStatus` to `Result`
error mapping, attribute and child iteration, mixed-nodeset XPath
accessors and SAX with closures, with CI on ubuntu, macOS and Windows.

## Performance

Different audiences race different incumbents, so the matrices are
published per language — full detail on [the benchmarks page][bench],
every number reproducible from a harness in the tree.

**C and C++ — the embedder's race**, against libxml2 (the de facto
standard under Chrome, Firefox and lxml) and pugixml (the C++ speed
king): 2.5–3.6× faster SAX than libxml2, 1.4–3.6× on parse and DOM
reads, ahead on all ten XPath benchmarks, and union deduplication ~140×
faster on large merged sets since 1.1.2.

**Ruby — the migrant's race**, against Nokogiri, Ox and Oga: leptris
wins 8 of 9 operations — 4.5× on small parses, 16× on medium, 18× on ID
predicates, 3× on serialize — and now wins traversal against Nokogiri
too. Ox keeps the traversal crown; its C-level walk is unbeaten.

**Python — the incumbent's race**, against lxml, ElementTree and
minidom. The 1.4/1.5 line aimed squarely at its losses: batch nodeset
accessors halved plain queries, and engine-side subtree walks cut
traversal 299 → 51 µs.

| operation | leptris | lxml | ElementTree | winner |
|---|---:|---:|---:|---|
| parse small (431 B) | **2.1 µs** | 5.8 µs | 7.9 µs | leptris |
| parse medium (12 KB) | **15.2 µs** | 127.0 µs | 161.6 µs | leptris |
| `count(//book)` | **1.8 µs** | 8.0 µs | — | leptris |
| `//book[@id='50']` | **3.9 µs** | 37.3 µs | 13.9 µs | leptris |
| serialize | **23.8 µs** | 62.0 µs | 627.2 µs | leptris |
| `//book` (100 nodes) | 15.3 µs | 12.0 µs | **8.2 µs** | ElementTree |
| `//author \| //title` | 31.2 µs | **28.0 µs** | — | lxml |
| traverse | 51.4 µs | 20.0 µs | **3.4 µs** | ElementTree |

Six of nine, with a 26× serialize gap over the stdlib. The three losses
are measured and filed rather than buried — and they fell in the 1.6.x
line: [the accelerator post][accel-post] has the final table.

### The ledger of losses

A speed page that only lists wins is marketing. Where leptris loses
today, in public: attr-heavy parse is ~1.5× behind pugixml (the parse
wall is at a compiler-global optimum — eleven failed experiments say
so), and raw child append pays 1.3× for the O(1) duplicate-rejecting
attribute index. Each loss has a reason and an owner; the tombstones of
measured dead ends sit in the perf ledger for anyone tempted to retry
them. Fast as hares, contained as a circle — and when the hares stumble,
you read about it here.

## Upgrade

- Engine: tag `v1.2.0` — build from source, or `vcpkg install leptris`.
- Ruby: `gem install leptris -v 1.2.0` — in lockstep with libleptris
  1.2.0.
- Python: `pip install leptris` — the binding follows its own semver;
  the 1.3.x line was the first PyPI release and adopted an lxml-shaped
  API outright.
- No migration work: the only behavior change is that prefixed name tests
  which matched everything now match their namespace.

## References

- [The changelog](/changelog) · [the benchmarks][bench] ·
  [XPath docs](/docs/xpath) · [Ruby docs](/docs/ruby) ·
  [Python docs](/docs/python)
- [lutaml/moxml#96](https://github.com/lutaml/moxml/issues/96) — the
  adapter contract that surfaced the programmatic-root bug.
- [libleptris 1.2.0 release notes](https://github.com/leptris/leptris/releases/tag/v1.2.0)

[moxml]: https://github.com/lutaml/moxml
[bench]: /benchmarks
[accel-post]: /blog/2026-08-24-beating-lxml-at-everything/
