---
title: 'leptris 1.10.19 — XSLT overtakes libxslt, xsl:iterate goes linear'
description: 'The "2.8x behind libxslt" XSLT row was measuring a 16-slot cache cliff, not the engine: compiled handles now own their bytecode, and the serialbench xslt row reads 2.74x / 2.61x ahead of libxslt (medium / large). XSLT 3.0 sequence threading drops from 932 ms to 21 ms on 10 000 records through copy-on-write node sets; the string-eval XPath cache stops thrashing at 40 distinct expressions (8.59x cliff → 0.95x); the append row crosses pugixml (1.02x). The release also bounds absorb retention (leptris_document_unabsorb) and ships the cross-document attach fix in the Ruby binding (#784).'
pubDate: 2026-12-27
author: 'the leptris team'
tags: ['release', 'performance', 'xslt', 'xpath', 'memory']
---

The published scoreboard said the XSLT transform row was 2.8x behind
libxslt, and the xslt30 large row 12x behind Saxon. Both numbers were
real measurements of the wrong thing: in the serialbench process order
the xml leg runs first and overflows a 16-slot XPath AST cache, so every
compiled expression the xslt leg evaluated afterwards fell to the AST
interpreter — a silent ~6x. A fresh process measuring the same
stylesheet read 2.7x *ahead*. 1.10.19 removes the cliff, then takes the
remaining structural costs out of the sequence-threading and cache paths.

## The numbers

Same machine, CPU time (`CLOCK_PROCESS_CPUTIME_ID`, min-of-N,
same-process A/B), against each row's own reference leg:

| row | 1.10.18 | 1.10.19 | reference |
|---|---|---|---|
| serialbench xslt, medium | 0.46x | **2.74x** | libxslt |
| serialbench xslt, large | 0.43x | **2.61x** | libxslt |
| xslt30 large (`transform30.xsl`) | 8 800 ms | 914 → **~21 ms** (iterate row) | Saxon-HE ~2.9 s incl. JVM |
| `xsl:iterate`, 10 000 records | 932 ms — 4.12x per doubling | **21 ms — 2.04x** | for-each twin 14–16 ms |
| string-eval XPath, 40 exprs vs 8 | 1.133 µs — 8.59x | **0.120 µs — 0.95x** | — |
| scorecard predicate-fan | 1.23x | **1.62x** | lxml / libxslt |
| scorecard dispatch-heavy-120 | 2.18x | **2.35x** | lxml / libxslt |
| mutation-cycle create+append | 0.95x | **1.02x** | pugixml |
| sub-KB arena span (config shape) | 61 301 B | **29 901 B** | macOS 32 KB cliff |

## Where it went

- **Compiled XPath handles own their VM image.** A `LeptrisXPathCompiled`
  used to borrow its bytecode from the process-wide 16-slot AST cache;
  eviction from the string cache silently dropped every later transform
  onto the interpreter. The handle now builds and publishes its image
  once (CAS) and keeps it for its lifetime; sequence text is refcounted
  so copies share it. `benchmarks/xslt/bench_xslt_cache_pressure.c`
  gates it (the pre-fix engine measures 10.4x on it).
- **The string API stops thrashing.** `leptris_xpath_eval` and friends
  hashed into the same 16-slot open-addressed table; a working set of
  more than 16 distinct expressions missed on every call and re-parsed.
  The cache is a chained hash table that grows with its live entries,
  capped at 1 024 with LRU eviction (a pinned eviction parks until its
  last borrower releases), and every entry carries its bytecode.
- **Node sets are copy-on-write.** `XPathNodeSet` item arrays are
  refcounted: a deep copy shares in O(1), and the first mutating
  add/filter/sort materializes a private array. An append-only sequence
  (`($labels, $label)`) claims the shared block's next tail slot in
  place, and the scratch varset mirrors the frame chain incrementally
  on push/pop instead of rebuilding on every iteration variable. That
  is the resource law of #1548 applied to node sets — adoption is a
  move or a copy-on-write, never an eager deep copy.
- **Scorecard levers.** The axis enum resolves once per step instead of
  per node (the TODO 113 dispatch never fired because `apply_axis` was
  handed the node-test node); read-only comparisons borrow the
  string-value instead of materializing it; literal result attributes
  skip the AVT path at parse time.
- **The append row crosses pugixml.** A per-document create certificate
  (`mut_last_created`) replaces the three-probe freshness chain:
  12.33 → 11.47 ns per child.
- **Smaller arena spans for tiny documents.** The bounded-census lane
  reserves from legal densities (strict `len/4+8`, attribute clamp
  `min(quotes/2, len/4)+64`, a 4 KB tiny slack floor, tiny first pages),
  keeping the 281-byte config shape under macOS's 32 KB allocator cliff
  where a GC-batched runtime pays 4–5 µs per span above it.

## Memory and correctness

- **`leptris_document_unabsorb(src)`** releases an absorb link when no
  node from the source's pool is reachable from the absorber's tree — a
  document that only ever *donated copies* is no longer retained for the
  absorber's life. While a moved node remains the call refuses and
  nothing changes (the #1548 / #1557 guarantees are untouched).
- **leptris-ruby#784** rides it: cross-document attach re-homes the
  caller's wrapper onto the installed node (the stale `@document` is
  gone), retention is owed only by a borrow, and the Ruby binding
  releases copy-donor sources at their own free / GC.
- The RSS-bound specs skip under TSan as they already did under ASan
  (shadow pages dominate the reading); the ILP32 lane skips the 8 GiB
  far-pointer spec (the arithmetic wraps in a 32-bit address space).

## Toolchain

- The PGO battery trains on mutation shapes (`bench_mutate_ops`) beside
  the parse rows, and the CLI links `Threads::Threads` so glibc < 2.34
  builds (bullseye) link the thread-exit hook.

Bindings ride in lockstep: **leptris-ruby 1.10.19.0** (carrying the #784
fix), **leptris-ts 0.1.127**, **leptris-rs** with the vendored 1.10.19
engine; the leptris-py 1.10.19.0 wheel upload stays held at the PyPI
project size cap (leptris-py#442).
