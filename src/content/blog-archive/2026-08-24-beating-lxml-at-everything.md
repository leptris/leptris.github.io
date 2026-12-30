---
title: 'leptris 1.6.1 for Python — every operation beats lxml'
description: 'A ~180-line abi3 C accelerator took Python object construction from 0.10 µs to 0.026 µs per element, and the last three losing rows in the matrix fell. Five cp39-abi3 wheels plus the sdist make pip install the whole setup.'
pubDate: 2026-08-24
author: 'the leptris team'
tags: ['release', 'python', 'performance', 'benchmarks']
---

If you read XML with lxml, leptris 1.6.1 is the release where the Python
binding stopped losing: parse, queries, unions and traversal all measure
ahead of lxml on the same harness, and `pip install leptris` resolves a
compiled accelerator on macOS, Linux and Windows. The API is unchanged —
it still mirrors lxml, so read-path code ports with an import change.

## Highlights

- **Every operation beats lxml** — including the three rows that were
  honestly lost after the 1.4/1.5 sprint: plain node-set queries, unions
  and traversal.
- **Element construction moved into C** — 0.10 µs → 0.026 µs per
  `Element`, a 4× cut, in a ~180-line abi3 accelerator
  (`_leptrisaccel`).
- **The API stays in Python** — no method was re-expressed in C; only the
  one measured hotspot moved.
- **Five cp39-abi3 wheels plus the sdist on PyPI** — macOS arm64 and
  x86_64, manylinux x86_64 and aarch64, Windows — with the accelerator
  confirmed inside every wheel.
- **The manylinux aarch64 wheel is back** — 1.6.0's emulated build had
  silently skipped it; it now builds natively on an arm runner.

## The matrix

Final scoreboard against lxml 6.0.2 — macOS arm64, Python 3.10,
libleptris 1.3.0, same harness as the Ruby matrix, run in CI with
canonical artifacts.

| operation | leptris 1.6.1 | lxml 6.0.2 | margin |
|---|---:|---:|---:|
| parse medium (12 KB) | **15.2 µs** | 121 µs | 8× |
| `count(//book)` | **1.7 µs** | 8.1 µs | 4.7× |
| `//book[@id='50']` | **3.8 µs** | 37 µs | 10× |
| `//book[price > 50]` | **9.7 µs** | 52 µs | 5.3× |
| serialize | **18.4 µs** | 67 µs | 3.7× |
| `//book` (100 elems) | **6.4 µs** | 12.0 µs | 1.9× |
| union (200 elems) | **19.2 µs** | 27.9 µs | 1.5× |
| traversal (401 elems) | **18.0 µs** | 21.6 µs | 1.2× |

The last three rows are the ones that used to be losses. The
`//book` row had trailed both lxml and ElementTree at 15.3 µs; unions had
trailed lxml; traversal had been 15× behind lxml before engine-side
subtree walks brought it to 2.6×, and it now leads.

## Where the gap actually was

The engine underneath already beat libxml2 on every XPath benchmark —
and lxml *is* libxml2 — so whatever remained had to live in the binding.
Cost accounting found it in one place: **Python object construction**,
about 0.10 µs per `Element`. Every nodeset query and every iteration
paid it per node; on operations touching hundreds of nodes, that was the
entire deficit.

So allocation moved into C. The accelerator is a C heap type that
constructs elements at 0.026 µs each while the whole API surface stays in
Python, its methods attached onto the C type. Only the measured hotspot
moved, which is why nothing about the API changed.

## The three rows that fell, one by one

Each of the three rows the 1.4/1.5 sprint still lost fell to a different
change:

- **Plain node-set queries** — nodesets materialize through
  `leptris_xpath_result_get_nodes`, one batch FFI call when every result
  node is an element: `//book` (100 results) 30.4 → 16.4 µs, then
  `Element` construction moved into C to take the rest.
- **Unions** — the same batch path: `//author | //title` (200 results)
  63.4 → 34.4 µs before the accelerator.
- **Traversal** — `iter()` / `iterdescendants()` delegate the subtree walk
  to the engine: one `descendant-or-self` / `descendant` XPath evaluation
  at C speed plus batch materialization, replacing about two FFI
  dispatches per element (291 → 58 µs).

The 1.5.0 line also carries `Element.sourceline` (lxml parity, via
`leptris_node_line`), bulk child fill from four children up, and
document-scoped XPath errors.

## The accelerator, precisely

`leptris._leptrisaccel` is an abi3 C extension of roughly 180 lines. It
defines a C heap type that constructs an `Element` at 0.026 µs, and the
existing Python methods are attached onto that type, so the whole public
API surface is unchanged. There was one measured hotspot in the binding
and it is the only thing that moved.

The wheel ships compiled. Without a toolchain the package degraded to an
equivalent pure-Python class — `LEPTRIS_PURE=1` forced it — until 1.9.0
removed the fallback: the accelerator is now a required component, and an
sdist install without a toolchain fails loudly instead of quietly
slowing down.

## The wheel matrix

Five cp39-abi3 wheels plus the sdist: macOS arm64 and x86_64, manylinux
x86_64 and aarch64, Windows. The 1.6.0 build had silently skipped the
manylinux aarch64 wheel (cross-arch emulation was not configured); the
release workflow now builds it natively on an `ubuntu-24.04-arm` runner,
and the release confirms the accelerator is inside every wheel.

## Use it

```python
from leptris import fromstring, tostring

root = fromstring("<library><book id='1' lang='en'>Ulysses</book></library>")

root.tag                     # "library"
root[0].get("id")            # "1"
root[0].attrib               # {"id": "1", "lang": "en"}
root.xpath("count(//book)")  # 1.0
tostring(root[0], encoding="unicode")
```

`leptris.libleptris_version()` reports the loaded engine at runtime, so
a wheel can be checked instead of trusted.

## The ledger stays honest

The [benchmarks page][ledger] keeps its ledger of losses: attr-heavy
parse still trails pugixml in C, and Ox still holds the Ruby traversal
crown. The Python rows are gone from it, replaced by a note that they
fell, and when. The harness that produced every number above is in the
tree — `benchmarks/matrix.py` in [leptris-py][py], same fixtures as the
Ruby matrix. Run it yourself.

## Upgrade

- `pip install leptris==1.6.1` — cp39-abi3 wheels for macOS arm64/x86_64,
  manylinux x86_64/aarch64 and Windows, plus the sdist.
- Engine: the wheels carry libleptris 1.3.0.
- No code changes; the API is the lxml-shaped surface the 1.3.x line
  introduced.
- Later lines removed the pure-Python fallback (1.9.0): the accelerator
  is now a required component, and sdist installs without a toolchain
  fail loudly instead of degrading.

## References

- [The changelog](/changelog) · [the Python benchmarks][ledger] ·
  [Python docs](/docs/python)
- [leptris-py](https://github.com/leptris/leptris-py) — source, tests and
  `benchmarks/matrix.py`.
- [The race, per language](/blog/2026-08-23-leptris-1-2-0-the-race-per-language/)
  — the matrix as it stood before the accelerator.

[ledger]: /benchmarks/xml/#python
[py]: https://github.com/leptris/leptris-py
