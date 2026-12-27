---
title: 'leptris 1.10.18 — small documents stop paying the fixed cost'
description: 'The per-document fixed cost, not the scanner, kept small XML behind pugixml. Eight levers take the 281-byte serialbench fixture from 0.74x to 0.99x pugixml on parse and from 0.86x to 1.16x on generation; large documents gain 4–5%. Document-scale arena spans are munmapped when the recycle tiers are full, so GC batch drops stop creeping RSS (110 MB → 1.6 MB per 1,000-document round).'
pubDate: 2026-12-26
author: 'the leptris team'
tags: ['release', 'performance', 'parser', 'memory']
---

A 281-byte `config` document has ten elements and nothing to scan.
What it does have is a fixed bill every parse pays: the arena and pool
set-up, the document struct, the root registration, the lock pairs,
and — on macOS — a `tlv_get_addr` call for every thread-local read.
That bill, not the scanner, is what kept small documents behind
pugixml.

## The numbers

Same process, same machine, CPU time (`CLOCK_PROCESS_CPUTIME_ID`,
min-of-7 — wall clock is unusable on a loaded box), pugixml 1.16 with
`parse_ws_pcdata` so both engines build the same tree:

| row | 1.10.16 | 1.10.18 | pugixml |
|---|---|---|---|
| parse small (281 B) | 493 ns — 0.74x | 366–374 ns — **0.99x** | 371 ns |
| parse + generate small | 810 ns — 0.86x | 620 ns — **1.16x** | 724 ns |
| parse `<a/>` (the fixed floor) | 141 ns | 124 ns | 56 ns |
| parse `<?xml …?><r/>` | 231 ns | 192 ns | 102 ns |

Medium (306 KB) holds; large (4.4 MB) improves — parse 3.86 → 3.68 ms,
generate 7.74 → 7.35 ms.

## Where the bill went

- **The UTF-8 gate scanned the declaration for pure-ASCII input.** The
  census already knows whether the buffer holds a high byte; the gate
  now asks that first.
- **A sub-KB document zeroed a worst-case element page** (117 slots,
  4.2 KB). The first page is 32 slots; a denser document refills at
  the steady cap.
- **The canonical declaration went through the byte-wise tokenizer.**
  `version="1.0"` with the optional UTF-8 encoding and/or standalone
  is what every serializer emits; a nine-shape memcmp table answers it,
  and every other spelling keeps the tokenizer.
- **The parsed encoding and version were `strdup`'d, then freed.** They
  live in the document's pool now, with an explicit ownership bit.
- **Construction zeroed 1,640 bytes of document struct** — 1,024 of them
  the mutation-tail cache a parsed document never touches. It zeroes on
  the first mutation that reads it.
- **Three uncontended lock pairs per parse+free cycle.** Two of them
  answer from the document's own chain before taking the lock.
- **macOS thread-local access is a call.** The arena's small-span cache
  takes it once per take and once per give instead of three.
- **The serializer's control struct was a heap allocation.** It lives on
  the frame; only the output buffer is heap, and it is the string you
  get back.

## Batch drops give their memory back

A document released by a GC (Ruby, JS/WASM) dies in a batch, and the
arena span behind it is large for a small document: on macOS a freed
48 KB+ span that no recycle tier can park stays resident — a host
dropping documents in batches watched RSS climb while live allocations
went back to zero (leptris-ruby#778). Document-scale spans (≥ 32 KB)
now come from and return to the OS directly: a fresh span is an
anonymous mapping, a released span parks on a per-thread LIFO of 8 (so
the eager parse/free cycle still recycles with no syscall), and
anything the park cannot hold is munmapped. 1,000-document rounds went
110 MB → 1.6 MB RSS with the parse cost unchanged.

## Upgrade

- Engine: tag `v1.10.18` (1.10.17 carried the iterparse streaming fix, #249).
- Ruby: `gem install leptris -v 1.10.18.0`.
- TypeScript/WASM: `npm install leptris@0.1.126`.
- Rust: `cargo add leptris@1.10.18`.
- Python: `pip install leptris==1.10.18.0` — the wheel upload resumes
  once the PyPI project size cap clears (leptris-py#442).

## References

- [#2459](https://github.com/leptris/leptris/issues/2459) — the
  small-document fixed cost.
- [#2465](https://github.com/leptris/leptris/pull/2465) — the change.
- [1.10.16 — the XSLT document face keeps its text](/blog/2026-12-26-leptris-1-10-16-xslt-document-face/)
- [The changelog](/changelog) · [Benchmarks](/benchmarks) · [Docs](/docs)
