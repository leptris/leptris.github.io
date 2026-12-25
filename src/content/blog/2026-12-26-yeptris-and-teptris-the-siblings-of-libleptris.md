---
title: 'yeptris and teptris — the siblings of libleptris'
description: 'libleptris has two siblings: yeptris parses YAML 1.2, JSON and CBOR, teptris parses TOML 1.1 — both C engines with the same contract as libleptris, both with Ruby, Python, Rust and JavaScript bindings released in lockstep. What each one is, what each one measures, and where the guides live.'
pubDate: 2026-12-26
author: 'the leptris team'
tags: ['yaml', 'toml', 'family']
---

libleptris is the XML engine: a C99 parser with hard memory bounds, a
W3C-conformant XPath 1.0 engine and a SAX feed. Two engines of the same
family answer the other two formats a configuration file is usually written
in — **yeptris** for YAML, and **teptris** for TOML.

All three keep the same contract, and that is the point of calling them a
family. Each engine is written in C with zero required runtime
dependencies; each exposes a stable C ABI over opaque handles; and each is
delivered by the same four bindings — a Ruby gem, a Python package, a Rust
crate and a JavaScript package — living in their own repositories and
released in lockstep with the engine. One engine, many binding repositories:
no binding carries a second implementation of the grammar.

This post introduces the two siblings, states what each one measures, and
maps every surface to its guide.

## yeptris — YAML at library speed

yeptris is a YAML 1.2 parser, writer and streamer in pure C11. It parses the
block and flow styles, anchors and aliases, tags and the multi-document
stream, and it writes YAML back through a byte-stable emitter — the property
a reproducible build needs from its configuration writer.

Around that core the engine carries two further routes. Strict JSON, which is
a subset of YAML 1.2, is read through a **tape**: one record per token with
no document built, so a large JSON input is read for the bytes it spends
rather than for a tree it never inspects. CBOR, the binary encoding of RFC
8949, is read and written by the engine's own codec under a strict and a
canonical profile, so a binary document enters the same value model as a
text one.

Conformance is measured against pinned corpora, and the corpora are named:

| corpus | standing |
|---|---|
| yaml-test-suite | 395/395 pass |
| JSONTestSuite (YAML mode) | 95/95 accept, 188/188 reject (strict) |
| libyaml emission goldens | 279 snapshots, 0 divergences |
| libyaml parse differential | 405 inputs, full-record equality |

A nightly fuzz campaign runs across every harness, and every catch is
drilled and pinned the same day. On speed, the engine's ledger records DOM
parsing at 5.8×–11.6× per shape against libyaml and emission at 4.7×–21.5×
on ubuntu, and 1.8×–8.5× against rapidyaml across nine shapes — with the
caveat the ledger states itself: the ratios are machine-relative, and the two
CI runners disagree in both directions.

The four bindings ship at the engine's version, 0.6.119, in each registry's
own spelling: `yeptris` **0.6.119.2** on RubyGems (Psych-compatible, FFI, no C
extension), `yeptris` **0.6.119.0** on PyPI (PyYAML-compatible, ctypes), and
`yeptris` **0.6.119** on crates.io and on npm.

## teptris — TOML at library speed

teptris is a TOML parser and writer in pure C99, and its declared contract is
the **TOML 1.1 draft as a strict superset of 1.0**: every TOML 1.0 document
parses unchanged, and the draft's extensions — newlines and trailing commas
inside inline tables, optional seconds in time-of-day, the `\e` escape — are
accepted by default. The emitter is canonical: `parse(emit(d)) == d`, and
emit is idempotent.

Its corpora are named the same way:

| corpus | standing |
|---|---|
| toml-test, 1.1 view (pin `96fd088`) | 720/720 |
| toml-test, 1.0 view | 708/9 — the nine accepts are the 1.1-legalized constructs |
| differential against the reference implementation | 266/266 valid cases + the 9-shape corpus, zero divergences |

Beyond the grammar, teptris compiles **JSON Schema 2020-12** for TOML
documents: a schema compiles once and validates many documents, from every
binding surface, at 1789/1789 on the unified official suite.

The bindings ride their own version lines, because TOML's release train is
not YAML's: the engine is at **0.3.39**, `teptris` **0.3.39.3** on RubyGems,
**0.3.39.1** on PyPI, **0.4.6** on crates.io and **0.3.47** on npm.

## What the three engines share

- **The contract.** C99 or C11, zero required runtime dependencies, a stable
  C ABI, opaque handles. A binding is a thin safe surface over that ABI.
- **The rule that repositories are canonical.** The engine owns the grammar,
  the corpora and the benchmark ledger; each binding repository owns its own
  surface, its CI and its release.
- **A referee for every number.** Each family measures against a pinned
  competitor on the same harness — the [XML](/benchmarks/xml/),
  [YAML](/benchmarks/yaml/) and [TOML](/benchmarks/toml/) campaigns publish
  their lanes and their ledgers, and a claim without a harness is not a
  claim.

## Every surface, and its guide

| engine | C | Ruby | Python | Rust | JavaScript |
|---|---|---|---|---|---|
| libleptris (XML) | [getting started](/docs/getting-started) | [gem](/docs/ruby) | [package](/docs/python) | [crate](/docs/leptris-rust) | [package](/docs/leptris-javascript) |
| libyeptris (YAML) | [getting started](/docs/yeptris-getting-started) | [gem](/docs/yeptris-ruby) | [package](/docs/yeptris-python) | [crate](/docs/yeptris-rust) | [package](/docs/yeptris-javascript) |
| libteptris (TOML) | [getting started](/docs/teptris-getting-started) | [gem](/docs/teptris-ruby) | [package](/docs/teptris-python) | [crate](/docs/teptris-rust) | [package](/docs/teptris-javascript) |

The Rust and JavaScript columns are new: until today the site carried no
guide for the `leptris` crate, the `leptris` npm package, the `yeptris`
crate or the `yeptris` npm package, even though all four are published and
linked from the landing pages. Each new guide documents the surface the
package actually ships — the leptris crate's three build-and-link modes and
its descriptor layout gate, the leptris package's validation, C14N, diff and
plan-walk faces, the yeptris crate's serde bridge and vendored engine
snapshot, and the yeptris package's event drain, JSON tape and CBOR codec —
and each one links back to the repository that owns it.

Two more guides are worth naming for the siblings: [validation and
schemas](/docs/yeptris-validation) for YAML, and [schema
validation](/docs/teptris-schema) for TOML.

## Where to start

Install the binding whose runtime you already have — `gem install yeptris`,
`pip install teptris`, `cargo add leptris`, `npm install yeptris` — or build
an engine from source and link it. The repositories stay canonical: when a
guide and a repository disagree, the repository wins.
