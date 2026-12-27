---
title: 'leptris 1.10.3 — [not(@attr)] predicates join the fast path'
description: 'A missing-attribute test was the slowest assert in a validation pipeline — count(//service[not(@port)]) alone cost 25 of the 65 µs shape. It now compiles to a VM opcode, and the whole shape runs ahead of pugixml.'
pubDate: 2026-12-18
author: 'the leptris team'
tags: ['release', 'performance', 'xpath', 'benchmarks']
---

1.10.3 closes the one scoreboard row that still trailed pugixml. The
shape is small and ordinary — parse a document, run five validation
asserts, serialize — and one of those asserts, a "has no attribute" test,
was costing more than the rest of the pipeline together.

## Highlights

- **`[not(@attr)]` compiles to a fused opcode** — no per-candidate AST
  evaluation on the missing-attribute test.
- **The config-validation shape is ahead of pugixml** — leptris/pugixml
  ratio 1.512 → 0.760 (19 µs vs 25 µs on ubuntu-latest CI).
- **The assert itself is effectively free** — 25 µs → ~0 µs on the local
  M1 harness; the whole shape 58 µs → 33 µs.
- **Works in all three predicate chains** — specialized-axis, relative
  `//` and absolute `//`.
- **Nothing else moved** — the other three pipeline shapes stay ahead or
  at parity.

## What changed

### Performance

The XPath compiler recognizes predicate shapes it can fuse into the
bytecode VM: `[@attr]`, `[@attr='v']`, positional predicates, numeric
comparisons. A fused predicate runs as an opcode inside the axis walk — no
AST node is evaluated per candidate. `[not(@attr)]` was not in that set,
so for every candidate element the evaluator called into the AST to run
the `not()` function and its inner attribute step.

`classify_predicate` now recognizes a function call to `not` whose single
argument is an unprefixed attribute step, and the compiler emits
`XPATH_BC_PRED_ATTR_NOT_EXISTS` with the attribute name's constant-pool
index. The VM handler uses the same hash pre-filtered attribute walk as
the existing `ATTR_EXISTS` opcode — hash, length, `memcmp` — and keeps the
elements for which nothing matched.

```c
/* Both of these now stay inside the axis walk. */
LeptrisXPathResult missing =
    leptris_xpath_eval(doc, NULL, "count(//service[not(@port)])");
LeptrisXPathResult chained =
    leptris_xpath_eval(doc, NULL, "//item[@id][not(@port)]");
```

```ruby
doc.xpath("count(//service[not(@port)])")
doc.xpath("//item[not(@id)]")
```

```python
root.xpath("count(//service[not(@port)])")
root.findall("//item[not(@id)]")
```

| shape | before | after | baseline |
|---|---:|---:|---|
| `count(//service[not(@port)])` assert (local M1, min of 300) | 25 µs | **~0 µs** | — |
| config-validation shape (local M1) | 58 µs | **33 µs** | — |
| config-validation (ubuntu-latest CI) | 1.512× behind | **0.760× — ahead** | pugixml, 25 µs |
| other three pipeline shapes | ahead / parity | **ahead / parity** | pugixml |

The behavior is pinned by `XPathSubtreeIndex.NotAttrPredicate`, which
covers cold and warm `//item[not(@id)]`, chained `[@id][not(@port)]` and
`[not(@id)][@port]`, the wildcard `//*[not(@id)]`, and an attribute that
is absent.

## Upgrade

- Engine: tag `v1.10.3`.
- Ruby: `gem install leptris -v 1.10.3.0`.
- Python: `pip install leptris==1.10.3.0`.
- TypeScript/WASM: `npm install leptris@0.1.111`.
- No behavior change: results are identical, only the path is faster.

## References

- [The changelog](/changelog) — the 1.10.3 entry.
- [XPath docs](/docs/xpath) · [XML benchmarks](/benchmarks/xml/) —
  including the rows that are still at parity rather than ahead.
