---
title: 'Leptris 1.10.0–1.10.19: fast parse lane by default, libxml2 parity, Ractor-safe XSLT'
description: 'Twenty engine releases in thirteen days made the page-loop parser the default lane, taught recover mode to answer exactly like libxml2, took XSLT from a pattern-matching hang to ahead of libxslt, and closed the memory-safety bugs the nightly fuzzer and Ruby Ractors found. One post for the whole 1.10 train, with the evidence and the per-version record.'
pubDate: 2026-12-28
author: 'the leptris team'
tags: ['release', 'parser', 'performance', 'xslt', 'safety', 'conformance']
---

Between 2026-12-15 and 2026-12-27 libleptris cut twenty engine releases,
1.10.0 through 1.10.19, at roughly one a day. Each shipped with its own note.
Read back to back they are not twenty separate stories. They are one story
about a parser that got faster without asking you to opt in, learned to fail
exactly the way libxml2 fails, and had the memory-safety bugs shaken out of
it that only a fuzzer or a Ractor pool can reach.

This post is the whole train in one place: what it achieved, the evidence as
it was measured, which behaviour changed under you, and the per-version
record with a link for each.

## The fast parse lane becomes the default

The 1.9 wave built a new parser behind a flag. 1.10.0 made it the lane every
user gets. Nothing in your code changes: the public headers are
byte-identical, handles stay stable for the document's lifetime, and the
whole suite passes unmodified.

The design is a flat-page contract. Every child-bearing node carries its two
tree edges at fixed offsets — `+8` parent, `+12` next-sibling — so a walker
decodes one unified edge without asking the node what kind it is. Storage is
carved from per-kind bump pages: elements on element pages, attributes on
attribute pages, text on text pages. The loop over those pages is
register-promoted and keeps multi-attribute work in-loop. Phases 1–3 shipped
across the 1.9.x line behind `LEPTRIS_PAGE_LOOP=1`, with a nightly fuzz soak
leg and a forced-lane CI leg; 1.10.0 turned it on for everyone and kept the
escape hatch:

```bash
LEPTRIS_PAGE_LOOP=0 ./your-app   # classic lane, for bisection only
```

Measured as the posts recorded it: tree traversal went 1.41 → 0.93 µs CPU on
the traversal shape, closing the last visible loss row to parity with libxml2;
append (`create_child`) went 140 → 112 µs against pugixml's 118 µs;
`serialize_text` dropped 40% and `serialize_attr` 35% on CI A/B; the SAX
one-shot fast path reads 2.0–9.9× libxml2. A later ubuntu-latest CI artifact
(2026-12-17, commit `8ab179a3`) read DOM parse 10.6× libxml2, XPath
6.9–23.9×, SAX 2.6–2.9×, append 3.2× pugixml, attribute access 4.64×. The same
release fixed a big-endian scan bug: the haszero subtraction's borrow chain
can light a `0x01` lane on the side the borrow runs toward, so on s390x a text
run ending in `=` before a `<` marked the wrong lane and the page-loop scan
stalled on itself.

The rest of the train kept after the costs that were left. 1.10.3 fused the
missing-attribute predicate `[not(@attr)]` into a VM opcode — that single
assert was 25 µs of a 65 µs config-validation shape, and the shape went from
1.512× behind pugixml to 0.760× ahead (19 µs against 25 µs on ubuntu-latest
CI). 1.10.17, which never got its own post, made iterparse's streaming build
linear again on wide parents: large.xml drops from 3.43 s to ~50 ms CPU, an
80–100× correction. 1.10.18 took out the per-document fixed bill — the arena
and pool set-up, the document struct, the root registration, the lock pairs —
which is what kept small XML behind pugixml rather than the scanner. On the
281-byte serialbench fixture, parse went 493 ns → 366–374 ns (0.74× → 0.99×
pugixml's 371 ns) and parse + generate 810 → 620 ns (0.86× → 1.16×), measured
as CPU time (`CLOCK_PROCESS_CPUTIME_ID`, min-of-7) against pugixml 1.16 with
`parse_ws_pcdata` so both engines build the same tree.

## Recovery that answers like libxml2

If you parse damaged documents — scraped pages, truncated feeds, legacy
exports — the tree you get is now the tree libxml2's `XML_PARSE_RECOVER`
gives you, which is what Nokogiri, lxml and every libxml2-based tool return
today. Before this train, leptris closed further out than libxml2 on a
mismatched end tag and could abort the whole parse to an empty document.

1.10.11 set the rule: a mismatched close only closes the innermost open
element and drops the end tag, even when that end tag names an open ancestor;
once a mismatch has closed the root, remaining content is ignored and the root
commits with libxml2's "Extra content at the end of the document". Malformed
entity references follow libxml2 in both modes — recover drops a bare `&`, an
unterminated or unknown `&name` and a broken `&#...` at libxml2's error point,
strict rejects the same syntax, and unknown but well-formed references stay
literal. The same patch made element renames invalidate the per-document
element index, so `//new-name` finds a renamed node instead of nothing.

1.10.12 restored a contract 1.10.11 broke by accident: fragment parsing
always recovers, exactly as libxml2's `xmlParseInNodeContext` does, so
`add_child("<a>text & more</a>")` returns a tree instead of raising. A stray
`<` in text is dropped as libxml2 drops it, and the content ignored after the
closed root is recorded rather than discarded silently. 1.10.13 added the
truncated-start-tag case — `<broken` at EOF still commits its element with
libxml2's "Couldn't find end of Start Tag" — and 1.10.15 closed the gap that
made all of it unsafe to rely on: the recover lane dropped a malformed
reference without a record, so a document whose only defect was an unescaped
`&` recovered to the same tree as a clean document, with nothing to tell them
apart. Dropping a character with no record is data loss a consumer cannot
detect. There is now one `LEPTRIS_DIAG_MALFORMED_ENTITY_REF` per dropped
reference, carrying libxml2 2.13's own message, and an out-of-bounds character
reference recovers as U+FFFD instead of vanishing.

HTML followed the same discipline. 1.10.7 fixed a bug that looked like data
loss: a whitespace-only text node before the first head-eligible element ended
the WHATWG head/body split walk, so a pretty-printed document came back with an
empty `<head>` and every `<meta>`, `<title>` and link inside `<body>` — remove
the newlines and it parsed correctly, which is why it survived. "Before head"
whitespace is now ignored and "in head" whitespace starts the head run
(WHATWG 13.2.6.4.1 / 13.2.6.4.4), and html5lib stays at 1555 pass / 0 fail.
1.10.8 fixed the libxml2-compatibility mode: a `<table>` nested inside a
`<td>` jumped out of its cell and landed after the outer row, because the
implied-end walk popped the open cell, row and section on a `<table>` start.
libxml2's `htmlStartClose` has no table-structure pair for `newTag=table`, and
leptris now agrees with `xmllint --html`; the nokogiri-parity corpus went
791 → 792.

## XSLT: from a hang to ahead of libxslt

The train's XSLT story is the clearest one, because it starts at "hangs" and
ends at "ahead of libxslt".

1.10.1 fixed the shapes real stylesheets use. The compiled pattern-step ladder
only modelled unprefixed child-axis name ladders with one boolean predicate on
the last step; anything else — a prefixed name test, a `//` separator, a
numeric predicate — fell back to a general ancestor ladder that runs a full
XPath selection from every ancestor per candidate. Metanorma's flatxml
17-template stylesheet on a 3.29 MB `doc-container` was a hang. The ladder now
resolves prefixed name tests through the template's namespace set, comparing
resolved URIs rather than spellings; unprefixed name tests match only
no-namespace elements (they used to over-match `x/a` against `{urn:x}x`);
`//` steps accept any strict ancestor while `/` steps require the parent; and
each step carries up to 8 predicates, with a numeric predicate compared against
the step's matching-sibling position. The repro transform went from more than
60 s to ~0.56 s CPU, byte-identical to `xsltproc`. The same patch fixed two
XSD 1.1 mis-verdicts — a phantom assertion failure on the list builtins, and a
`xs:redefine` that spun forever — taking a 96-schema W3C list from "never
compiled" to 0.29 s.

1.10.9 removed a quadratic walk: a pattern step ending in a numeric predicate
computed every candidate's position through the public `previous_sibling()`,
which re-walks the parent's child chain from the first child. The walk now goes
forward from the parent's first child over the O(1) next-sibling edges and
stops at the requested position, so `[1]` tests the first child and never the
parent's width — the 4,000-sibling repro drops 0.10 s → 0.012 s CPU, linear,
in line with a no-predicate name test.

1.10.16 fixed the face of a transform. `leptris_xslt_apply` — Ruby's
`XSLT#apply_to(doc).to_xml`, Python's `XSLT(...)(document)` — materializes the
result as a document, and it dropped the transform's top-level nodes on both of
its paths, so a stylesheet whose output is text only (a `value-of` summary, a
count) answered an empty document where the string face answered the text.
Fixing that exposed a double-escape on the tree path: fragment text was
pre-escaped at node creation, so the document face emitted `a&amp;lt;b` for
`a<b`. Text is stored logically now and the serializer does the escaping.

1.10.19 is the one to read if you had written the XSLT row off. The published
"2.8× behind libxslt" number was a real measurement of the wrong thing: in the
serialbench process order the xml leg runs first and overflows a 16-slot XPath
AST cache, so every compiled expression the xslt leg evaluated afterwards fell
to the AST interpreter — a silent ~6×. A fresh process measuring the same
stylesheet read 2.7× *ahead*. Compiled handles now own their VM image, built
once and published by CAS for the handle's lifetime, instead of borrowing it
from that 16-slot cache. The string API stopped thrashing too: the cache is a
chained hash table that grows with its live entries, capped at 1,024 with LRU
eviction, so the 8.59× cliff at 40 distinct expressions becomes 0.95×. And node
sets are copy-on-write, so a deep copy shares in O(1) and an append-only
sequence claims the shared block's next tail slot in place.

| row | before | after | reference |
|---|---:|---:|---|
| serialbench `xslt`, medium | 0.46× | **2.74×** | libxslt |
| serialbench `xslt`, large | 0.43× | **2.61×** | libxslt |
| `xsl:iterate`, 10,000 records | 932 ms | **21 ms** | for-each twin 14–16 ms |
| xslt30 large (`transform30.xsl`) | 8,800 ms | **914 ms** | Saxon-HE ~2.9 s incl. JVM |
| string-eval XPath, 40 expressions | 8.59× cliff | **0.95×** | — |
| mutation-cycle create+append | 0.95× | **1.02×** | pugixml |

## Hardening: the fuzzer, the arena, and Ractors

Five libFuzzer targets — `fuzz_parse`, `fuzz_mutate`, `fuzz_xpath`,
`fuzz_xslt`, `fuzz_html` — run against main every night under ASan, with
grammar-aware seed generators behind them. The same harnesses are yours to
build: `-DLEPTRIS_ENABLE_FUZZING=ON` builds them and `-DLEPTRIS_ENABLE_ASAN=ON`
builds the suite under AddressSanitizer.

On the night of 2026-12-16, `fuzz_xpath` reported an ASan heap-buffer-overflow
in `vm_apply_axis_attribute`. A recover-parsed document whose DTD entity
expansion exhausts the parse arena makes the pool serve an extension block far
outside the int32 compact range — more than a terabyte away in the crashing
run — and a raw `(int32_t)` pointer-difference cast truncated that delta into a
wild pointer, so reading `//@*` went out of bounds. 1.10.2 stores those edges
in the overflow-aware encoder and pins the minimized 625-byte input as a
regression test. 1.10.4 was the same bug class on ordinary, well-formed input:
a 1.2 MB document whose arena happened to be sized to the byte (4,433,792 of
4,433,798 bytes) bus-errored the moment its children were serialized, because
one short page allocation tipped the remainder into an extension block more
than 2 GB away on macOS arm64. Every page-loop write now goes through the
document-aware encoder, and in-range deltas keep the plain inline subtraction,
so the fast path pays nothing for the fix.

1.10.6 fixed a counting bug that was a memory-safety bug: the compact element's
`attr_count` is one byte and it wrapped mod 256, so an element with 40,000
attributes reported 64. The linked list was always complete — the walkers saw
every attribute — but every consumer that trusted the count was wrong, and two
did worse than read a bad number: the snapshot wrote one offset per real
attribute while placing the trailing offset at the wrapped index, so a caller
sizing its arrays at `attribute_count + 1`, exactly as documented, got tens of
thousands of writes past its buffers; c14n truncated its sorted set and digest
overran its count-sized array. The fix is saturation, not a wider field — the
element stays 36 bytes, and the count accessor walks the list when the byte is
saturated.

Then the threading bugs, which are the ones a Ruby host hits. 1.10.10: the
`INT32_MIN`-sentinel overflow table behind every int32 self-relative field was
thread-local, but a document is not thread-bound — parse on one thread,
serialize on another is legal, and binding finalizers free documents on
whatever thread the GC chooses. A sentinel written on the creating thread
missed the reading thread's empty table, the decode returned NULL, and
`serialize_element_compact` dereferenced it. That was the intermittent segfault
behind a metanorma compile in a non-main Ractor. The table is process-global
now, guarded by one mutex. 1.10.13: a worker Ractor died after ~39 documents
with XSLT running in every worker, and ThreadSanitizer on three parallel
transforms named the races — all in the process-wide XPath AST/bytecode cache,
where a transform claimed the cache for its thread and skipped the mutex,
sound with one transform thread and a data race with parallel workers.
Pinning that under stress surfaced a second defect that is not a crash:
the template-dispatch dedupe generation was a thread-local counter, Ractor
workers run on pooled OS threads, so a fresh thread's counter restarted, the
root template's stale stamp matched, and the transform silently answered with
built-in-rule text instead of its template output about one run in three.
1.10.14 made that generation a process-wide 64-bit atomic.

## Policy knobs for document writers

1.10.5 gave an embedding host the two knobs libxml2 users miss most. Since
1.9.458 the engine has guarded entity expansion with libxml2's non-`HUGE`
defaults: nesting depth 20, one expanded text node at 10,000,000 bytes, and a
total-expansion budget of `max(1,000,000, 5 × input)`, lifted by
`LEPTRIS_PARSE_ALLOW_HUGE_EXPANSION`. A host with its own policy can now set
the budget per parse and refuse a DOCTYPE outright:

```c
LeptrisStatus st;
LeptrisParseOptions opts = {0};
opts.strict_mode = -1;                      /* keep the thread default */
opts.max_entity_expansion = 1024 * 1024;    /* your total expanded bytes */
opts.flags = LEPTRIS_PARSE_REJECT_DOCTYPE;  /* 256u, append-only bit */

LeptrisDocument doc = leptris_parse_string_ex(xml, len, &opts, &st);
```

`0` keeps the engine default, and `LEPTRIS_PARSE_ALLOW_HUGE_EXPANSION` still
lifts either budget. The DOCTYPE flag fails the parse before the internal
subset is processed, so no expansion can even start, and it leaves comments,
CDATA, processing instructions and the XML declaration untouched. The same
release completed the document-level writer set —
`leptris_document_add_comment_before_root(doc, content)`, the comment twin of
`leptris_document_add_pi` — and fixed the children chain on documents built in
code rather than parsed, where the epilog and prolog writers clobbered each
other and dropped the root.

## What to adopt

Adopt **1.10.19** (engine tag `v1.10.19`): `gem install leptris -v 1.10.19.0`,
`npm install leptris@0.1.127`, `cargo add leptris@1.10.19`. It contains every
fix in the train, including the ones below.

- **Treat these as required if they apply to you.** You parse untrusted input
  in recover mode (1.10.2). You serialize documents whose arena lands
  byte-tight (1.10.4). You have elements with more than 255 attributes
  (1.10.6). A document changes threads between parse and free (1.10.10). You
  run XPath or XSLT in parallel Ractor workers (1.10.13, 1.10.14).
- **Behaviour changes to check.** The page loop is the default parse lane; set
  `LEPTRIS_PAGE_LOOP=0` to compare against the classic lane while bisecting.
  An unprefixed XSLT name test no longer matches namespaced elements it should
  not have matched. Counts, canonical output and digests on very wide elements
  change to the correct values. WHATWG parses of pretty-printed documents keep
  head content in `<head>`; html4 parses of nested tables keep the table in its
  cell. Recover-mode trees have libxml2's shape, and strict mode now rejects
  malformed entity references it previously accepted as literal text. Fragment
  parses never fail on malformed markup. On an iconv build, a document no
  longer reports an encoding it never declared.
- **Python is the exception in this train.** leptris-py 1.10.14.0's upload
  stopped at 7 of its 24 files when it hit the PyPI project size cap
  (leptris-py#442), and the wheel uploads for the releases after it stay held.
  The engine at tag `v1.10.19` is current regardless.

## The per-version record

Every version in the span, in order, with the date it shipped and the change
that defines it. The per-version detail lives in
[the changelog](/changelog); the posts that used to sit at these URLs are
folded into the sections above.

<ul>
  <li id="v1-10-0"><strong>1.10.0</strong> — 2026-12-15 — the page loop becomes
    the default parse lane, with a big-endian SWAR first-hit fix for s390x
    (<a href="https://github.com/leptris/leptris/issues/2352">#2352</a>,
    <a href="https://github.com/leptris/leptris/issues/2298">#2298</a>).</li>
  <li id="v1-10-1"><strong>1.10.1</strong> — 2026-12-16 — XSLT patterns with
    prefixed names, <code>//</code> separators and positional predicates stop
    hanging, plus two XSD 1.1 mis-verdicts
    (<a href="https://github.com/leptris/leptris/issues/719">#719</a>,
    <a href="https://github.com/leptris/leptris/issues/713">#713</a>,
    <a href="https://github.com/leptris/leptris/issues/716">#716</a>).</li>
  <li id="v1-10-2"><strong>1.10.2</strong> — 2026-12-17 — a recover-parse crash
    the nightly fuzzer found: no out-of-bounds read on the attribute axis when
    the parse arena spills.</li>
  <li id="v1-10-3"><strong>1.10.3</strong> — 2026-12-18 —
    <code>[not(@attr)]</code> predicates join the fast path, taking the
    config-validation shape ahead of pugixml.</li>
  <li id="v1-10-4"><strong>1.10.4</strong> — 2026-12-19 — serializing a
    byte-tight parse no longer bus-errors
    (<a href="https://github.com/leptris/leptris/issues/2384">#2384</a>).</li>
  <li id="v1-10-5"><strong>1.10.5</strong> — 2026-12-20 — per-parse
    <code>max_entity_expansion</code>, a <code>LEPTRIS_PARSE_REJECT_DOCTYPE</code>
    switch, and a prolog comment writer
    (<a href="https://github.com/leptris/leptris/issues/2386">#2386</a>).</li>
  <li id="v1-10-6"><strong>1.10.6</strong> — 2026-12-20 — correct counts and
    buffers past 255 attributes
    (<a href="https://github.com/leptris/leptris/issues/2394">#2394</a>).</li>
  <li id="v1-10-7"><strong>1.10.7</strong> — 2026-12-21 — pretty-printed HTML
    keeps its head: the WHATWG head/body split follows the spec whitespace
    rules (<a href="https://github.com/leptris/leptris/issues/729">#729</a>).</li>
  <li id="v1-10-8"><strong>1.10.8</strong> — 2026-12-21 — in html4 mode a
    nested table stays in its cell, matching libxml2 and <code>xmllint</code>.</li>
  <li id="v1-10-9"><strong>1.10.9</strong> — 2026-12-22 — XSLT positional
    predicates are linear in sibling width
    (<a href="https://github.com/leptris/leptris/issues/2414">#2414</a>).</li>
  <li id="v1-10-10"><strong>1.10.10</strong> — 2026-12-23 — a document can
    change threads: the compact overflow table is process-wide
    (<a href="https://github.com/leptris/leptris/issues/2422">#2422</a>).</li>
  <li id="v1-10-11"><strong>1.10.11</strong> — 2026-12-24 — recover mode matches
    libxml2 on mismatched closes, broken roots and malformed entity references
    (<a href="https://github.com/leptris/leptris/issues/2428">#2428</a>,
    <a href="https://github.com/leptris/leptris/issues/2430">#2430</a>).</li>
  <li id="v1-10-12"><strong>1.10.12</strong> — 2026-12-24 — fragments recover
    again, as <code>xmlParseInNodeContext</code> does
    (<a href="https://github.com/leptris/leptris/issues/2435">#2435</a>).</li>
  <li id="v1-10-13"><strong>1.10.13</strong> — 2026-12-25 — the XPath cache is
    Ractor-safe, verified by ThreadSanitizer
    (<a href="https://github.com/leptris/leptris/issues/2442">#2442</a>,
    <a href="https://github.com/leptris/leptris/issues/2443">#2443</a>,
    <a href="https://github.com/leptris/leptris/issues/2444">#2444</a>).</li>
  <li id="v1-10-14"><strong>1.10.14</strong> — 2026-12-25 — parallel transforms
    keep their templates: the dispatch generation is process-wide
    (<a href="https://github.com/leptris/leptris/issues/2451">#2451</a>).</li>
  <li id="v1-10-15"><strong>1.10.15</strong> — 2026-12-26 — recover mode records
    what it drops, with libxml2's own diagnostic per dropped reference
    (<a href="https://github.com/leptris/leptris/issues/2453">#2453</a>).</li>
  <li id="v1-10-16"><strong>1.10.16</strong> — 2026-12-26 — the XSLT document
    face keeps its text on both engine paths
    (<a href="https://github.com/leptris/leptris/issues/2450">#2450</a>).</li>
  <li id="v1-10-17"><strong>1.10.17</strong> — 2026-12-26 — iterparse's
    streaming build is linear again: large.xml 3.43 s → ~50 ms CPU on wide
    parents (changelog entry only; no separate post).</li>
  <li id="v1-10-18"><strong>1.10.18</strong> — 2026-12-26 — small documents stop
    paying the fixed cost, and GC batch drops stop creeping RSS
    (<a href="https://github.com/leptris/leptris/issues/2459">#2459</a>).</li>
  <li id="v1-10-19"><strong>1.10.19</strong> — 2026-12-27 — XSLT overtakes
    libxslt once the 16-slot cache cliff is gone, and <code>xsl:iterate</code>
    goes linear (<a href="https://github.com/leptris/leptris/issues/2460">#2460</a>,
    <a href="https://github.com/leptris/leptris/issues/2475">#2475</a>).</li>
</ul>

For everything between two versions, read the repository rather than this post:
[the engine changelog](https://github.com/leptris/leptris/blob/main/CHANGELOG.md)
carries each entry in full, and
[the compare view for the whole train](https://github.com/leptris/leptris/compare/v1.10.0...v1.10.19)
shows every commit from `v1.10.0` to `v1.10.19`. The measured rows, with their
harnesses and the rows that sit at parity rather than ahead, are on
[the XML benchmarks](/benchmarks/xml/), [the XSLT benchmarks](/benchmarks/xslt/)
and [the benchmark methodology](/benchmarks/methodology).
