---
title: 'leptris 1.10.14 — parallel transforms keep their templates'
description: 'A Ruby Ractor worker''s XSLT transform could silently fall back to built-in rules: the template-dispatch dedupe generation was a thread-local counter and Ractors run on pooled OS threads. The generation is now process-wide, with a deterministic regression spec.'
pubDate: 2026-12-25
author: 'the leptris team'
tags: ['release', 'xslt', 'ruby', 'correctness']
---

If you run XSLT transforms in parallel Ruby Ractor workers, take this
patch. A worker's transform could silently answer with built-in-rule text
(`a` instead of `<out>1</out>`) about one run in three: the dedupe stamp
behind template dispatch was keyed on a thread-local generation, and
Ractor workers do not stay on one OS thread. 1.10.14 makes the generation
process-wide and atomic.

## Highlights

- **Parallel transforms always run their templates** — the dispatch
  generation is a process-wide 64-bit atomic, so a fresh pooled OS thread
  can no longer match a template's stale stamp.
- **A deterministic regression pin** — one stylesheet handle applied by one
  thread, then by a fresh thread: red on 1.10.13, green now.
- **A follow-up to the 1.10.13 Ractor patch** — same investigation
  (`leptris-ruby#757`); no API changes, no behavior changes beyond the fix.

## What was wrong

`xslt_select_template` stamps every candidate template with the dispatch
generation (#866) so that a template reachable through several name keys
is evaluated once per dispatch. The generation was a `__thread` counter,
which is sound only while one OS thread runs a stylesheet's transforms in
sequence.

Ruby Ractor workers do not have that guarantee: their calls land on
pooled OS threads. When a worker's next transform runs on a fresh thread,
the thread-local counter restarts at 1, the stylesheet's root template is
still stamped 1 by the earlier call, and the dedupe skips it as already
seen. The transform then runs only the built-in rules — the source text
comes back where the template output belongs. In Ruby terms,
`Leptris::XML::XSLT.parse(sheet).apply_to(doc).to_xml` could answer `""`
or bare source text instead of `<out>…</out>`; a retry on the same
document and stylesheet was correct again, because the next generation no
longer collided.

## The fix

The generation is a process-wide 64-bit atomic and the stamp is read and
written with relaxed atomics (`__atomic` on GCC/Clang, `_Interlocked` on
MSVC with the cmpxchg8b Win32 branch); `XsltTemplate.dispatch_stamp` is
now `unsigned long long`.

```c
static unsigned long long xslt_dispatch_next_gen(void) {
    return __atomic_add_fetch(&g_xslt_dispatch_gen, 1, __ATOMIC_RELAXED);
}

/* in the candidate loop: */
if (xslt_stamp_load(t) == gen) continue;
xslt_stamp_store(t, gen);
```

A global counter never repeats, so a stamp can only equal the generation
of the dispatch that wrote it. The stamp is a filter, never a
publication — relaxed ordering is enough.

Pinned by `test/concurrency/test_xslt_dispatch_stamp.cpp`: one stylesheet
handle applied by one thread, then by a fresh thread — the second answer
must be the template's. It was red against 1.10.13 and is green now. With
the fix, the Ruby two-worker repro that failed about one run in three is
24/24 clean.

## Upgrade

- Engine: tag `v1.10.14`.
- Ruby: `gem install leptris -v 1.10.14.0` — take this if you run XSLT
  transforms in parallel Ractors.
- Python: `pip install leptris==1.10.14.0`.
- TypeScript/WASM: `npm install leptris@0.1.123`.
- Rust: `cargo add leptris@1.10.14`.

## References

- [#2451](https://github.com/leptris/leptris/issues/2451) — the
  process-wide dispatch generation.
- [#2442](https://github.com/leptris/leptris/issues/2442) and
  [leptris-ruby#757](https://github.com/leptris/leptris-ruby/issues/757)
  — the 1.10.13 XPath-cache races from the same investigation.
- [1.10.13 — the XPath cache is Ractor-safe](/blog/2026-12-25-leptris-1-10-13-ractor-safe-xpath-cache/)
- [The changelog](/changelog) · [XSLT / XPath docs](/docs/xpath) ·
  [Ruby docs](/docs/ruby)
