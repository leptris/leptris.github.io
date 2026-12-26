---
title: 'leptris 1.10.13 — the XPath cache is Ractor-safe'
description: 'A worker Ractor segfaulted inside compiled XPath evaluation during a metanorma GB corpus compile. Every access to the process-wide AST/bytecode cache now locks, verified by ThreadSanitizer; an iconv build also stops claiming an encoding the document never declared.'
pubDate: 2026-12-25
author: 'the leptris team'
tags: ['release', 'safety', 'ruby', 'xpath', 'correctness']
---

1.10.13 fixes a segfault in parallel Ruby: with XSLT running in every
worker Ractor, compiled XPath evaluation died after ~39 documents
(`leptris-ruby#757`, exit 139). ThreadSanitizer on three parallel
transforms named the races, all in the process-wide XPath AST/bytecode
cache. Two parity fixes ride along: iconv builds record only a *declared*
encoding, and recover mode commits a root for a start tag truncated at
EOF.

## Highlights

- **The XPath cache is mutex-guarded on every path** — the `leptris-ruby#757`
  segfault in parallel worker Ractors is gone.
- **Verified by ThreadSanitizer** — three parallel transforms reported the
  races before the fix and nothing after.
- **No encoding attribute the document never had** — an iconv build
  records only a declared encoding, matching libxml2 and the flags lane.
- **A truncated start tag still commits its element** — `<broken` at EOF
  recovers to `<broken/>` with libxml2's diagnostic; a valueless
  attribute is dropped while the element and its content stay.

## What changed

### Fixes

- **Three races in the XPath cache.** An XSLT transform claimed the cache
  for its thread and skipped the mutex — sound with one transform thread,
  a data race with parallel workers. The compiled-eval path stored its
  fresh bytecode before running it, so a concurrent eviction to the
  graveyard freed it under the VM frame; it now runs before storing, and
  `store_bc` caches on graveyard entries too. The XSLT dispatch-table fill
  (`register_ops`) is mutex-guarded behind an acquire/release ready gate,
  and `leptris_element_attribute`'s debug memo is thread-local.
- **Two lanes disagreed about encoding.** The strict lane stamped the
  *detected* encoding on the document (`UTF-8` for undeclared input,
  `UTF-16LE` for a BOM) while the flags lane stamped nothing, so the two
  public lanes disagreed and the serializer emitted an encoding attribute
  the document never had. libxml2 records only a declared encoding; the
  iconv lane now restores a declared name and stamps nothing else.
- **A truncated start tag lost the document.** `<broken`, `<r><a`, `<br/`
  and `<r a=` still create their element under `XML_PARSE_RECOVER`, with
  libxml2's "Couldn't find end of Start Tag"; an attribute without a value
  (`<r a><b/></r>`) is dropped with "Specification mandates value for
  attribute" while the element and its content stay. Both used to fall to
  an empty document with no diagnostic.

```c
/* Compile once, evaluate from every worker — the documented thread
   contract: the handle is immutable, each thread brings its own document. */
LeptrisXPathCompiled c = leptris_xpath_compile("//clause[not(@id)]");

/* in each worker thread, on its own document: */
LeptrisXPathResult r = leptris_xpath_compiled_eval(c, doc, NULL);
leptris_xpath_result_free(r);

leptris_xpath_compiled_free(c);   /* after the last evaluation returns */
```

In Ruby the same shape is what a Ractor pool does: each worker parses and
queries its own document while the compiled-expression cache behind the
engine is shared process-wide. That shared cache is what raced.

The engine pin is `test/concurrency/test_xpath_cache_threads.cpp`, plus a
new iconv-ON leg in the test workflow carrying
`EncodingEdgeCases.DetectedEncodingIsNotTheDocumentEncoding`.

### Follow-up in 1.10.14 — parallel transforms

Pinning this under stress surfaced a second Ractor defect that is not a
crash: the template-dispatch dedupe stamp was keyed on a thread-local
generation counter. A Ractor worker's calls land on pooled OS threads, so
the fresh thread's counter restarts and a template's stale stamp matches
the new dispatch — the root template is skipped and the transform answers
with built-in-rule text instead of its template output. Fixed in
**1.10.14** with a process-wide atomic generation (detailed in the
1.10.14 post).

## Upgrade

- Engine: tag `v1.10.13`.
- Ruby: `gem install leptris -v 1.10.13.0` — fixes the `#757` segfault;
  if your workers run XSLT transforms in parallel, take `1.10.14.0` too.
- Python: `pip install leptris==1.10.13.0`.
- TypeScript/WASM: `npm install leptris@0.1.122`.
- Rust: `cargo add leptris@1.10.13`.
- **Behavior changes:** with an iconv build, a document parsed from
  undeclared input no longer reports a detected encoding, so the
  serializer's declaration matches the document; and recover mode returns
  an element for a start tag truncated at EOF.

## References

- [#2442](https://github.com/leptris/leptris/issues/2442) and
  [leptris-ruby#757](https://github.com/leptris/leptris-ruby/issues/757)
  — the Ractor segfault and the cache races.
- [#2443](https://github.com/leptris/leptris/issues/2443) — declared
  encoding only on iconv builds.
- [#2444](https://github.com/leptris/leptris/issues/2444) — recover
  commits a root for a truncated start tag.
- [The changelog](/changelog) · [XPath docs](/docs/xpath) ·
  [Ruby docs](/docs/ruby)
