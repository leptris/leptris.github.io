---
title: 'Fusing [not(@attr)] into the XPath VM: the last Gate B row'
description: 'One assert — count(//service[not(@port)]) — was 25 of 65 microseconds in the config-validation shape. Why [not(@attr)] missed the fused predicate classifier, and how a new opcode closed the last row behind pugixml.'
pubDate: 2026-12-18
author: 'the leptris team'
tags: ['release', 'performance', 'xpath']
---

After the v1.10.2 deep audit, the benchmark scoreboard had a single
open row: the `config-validation` pipeline shape trailed pugixml
1.512× on ubuntu-latest CI. The shape is small and ordinary — parse a
document, run five validation asserts, serialize — so the time had to
be somewhere specific. It was: `count(//service[not(@port)])` alone
took 25 µs of the shape's 65 µs, while the other four asserts were
each under a microsecond.

## Why that one assert was slow

The XPath compiler recognizes a set of predicate shapes that it can
fuse into the bytecode VM: `[@attr]`, `[@attr='v']`, positional
predicates, numeric comparisons, and so on. A fused predicate runs as
an opcode directly inside the axis walk — no AST node is evaluated per
candidate.

`[not(@attr)]` was not in that set. It fell back to the general path:
for every candidate `service` element the evaluator called into the
AST to run the `not(...)` function and its inner attribute step.
On a few hundred elements that is microseconds of dispatch per
candidate.

## The fix

`classify_predicate` now recognizes a function call to `not` whose
single argument is an unprefixed attribute step, and the compiler
emits a new opcode, `XPATH_BC_PRED_ATTR_NOT_EXISTS`, with the
attribute name's constant-pool index. The VM handler uses the same
hash pre-filtered attribute walk as the existing `ATTR_EXISTS`
opcode — hash, length, `memcmp` — and keeps elements for which no
attribute matched.

The new predicate kind is allowed in the same three predicate chains
as `ATTR_EXISTS`: the specialized-axis path, relative `//` fusion, and
absolute `//` fusion. The single-predicate attribute-equality fast
path still excludes it, as before.

## Numbers

- Local M1 (min of 300): the `not(@port)` assert drops 25 µs → ~0 µs;
  parse + five asserts + serialize goes 58 µs → 33 µs.
- CI (ubuntu-latest benchmark artifact): config-validation **19 µs vs
  pugixml 25 µs — ratio 1.512 → 0.760**, now ahead of pugixml. The
  other three pipeline shapes stay ahead or at parity.

The behavior is pinned by `XPathSubtreeIndex.NotAttrPredicate`, which
covers cold and warm `//item[not(@id)]`, chained `[@id][not(@port)]`
and `[not(@id)][@port]`, the wildcard `//*[not(@id)]`, and an absent
attribute.

1.10.3 ships with gem 1.10.3.0, PyPI 1.10.3.0 and npm 0.1.111, all
registry-verified.
