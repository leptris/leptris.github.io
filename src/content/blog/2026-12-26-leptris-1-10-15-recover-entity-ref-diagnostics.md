---
title: 'leptris 1.10.15 — recover mode records what it drops'
description: 'The recover lane drops a malformed entity reference like libxml2 — but it did so silently where libxml2 records a FATAL diagnostic. 1.10.15 records libxml2''s message for every dropped reference, and recovers an out-of-bounds character reference as U+FFFD.'
pubDate: 2026-12-26
author: 'the leptris team'
tags: ['release', 'parser', 'recover', 'libxml2', 'ruby']
---

If you parse untrusted XML in recover mode and watch the diagnostics to
decide whether the input was clean, take this patch. A malformed entity
reference in text — a bare `&`, an unknown `&name;`, a broken `&#…` —
is dropped exactly as libxml2 drops it, but until 1.10.15 the drop left
no record. 1.10.15 records libxml2 2.13's FATAL diagnostic for each
dropped reference.

## Highlights

- **Every dropped entity reference leaves a diagnostic.** One
  `LEPTRIS_DIAG_MALFORMED_ENTITY_REF` (append-only kind 13) per dropped
  reference, with libxml2's message: `xmlParseEntityRef: no name`,
  `EntityRef: expecting ';'`, `Entity 'foo' not defined`,
  `CharRef: invalid hexadecimal value`, `xmlParseCharRef: invalid
  xmlChar value 0`, `xmlParseCharRef: character reference out of
  bounds`.
- **Out-of-bounds character references recover as U+FFFD** —
  `&#x110000;` now yields the replacement character as libxml2 does
  instead of being dropped.
- **The dropped text is unchanged, strict mode is unchanged** — the
  same characters disappear in recover mode as before; strict still
  rejects every one of these shapes. The change is a record, not a new
  behavior, so nothing downstream shifts.

## What was wrong

Since 1.10.11 the recover lane's text decode follows libxml2's
`XML_PARSE_RECOVER`: a malformed entity reference is dropped at the
error point, and the surrounding text kept. That matches libxml2's
tree — but libxml2 also records a FATAL diagnostic per reference
(`xmlParseEntityRef: no name` and friends), and leptris recorded
nothing. A document whose only defect was an unescaped `&` therefore
recovered to the same tree as a clean document with no diagnostic
telling the two apart. Dropping a character with no record is data loss
a consumer cannot detect.

## The fix

The recover text decode now emits one diagnostic per dropped reference
through the existing parse-diagnostic channel, with libxml2 2.13's
message:

| input | diagnostic message |
|---|---|
| `<r>a & b</r>` | `xmlParseEntityRef: no name` |
| `<r>a &foo b</r>` | `EntityRef: expecting ';'` |
| `<r>a &foo; b</r>` | `Entity 'foo' not defined` |
| `<r>a &#xZZ; b</r>` | `CharRef: invalid hexadecimal value` |
| `<r>a &#65x b</r>` | `CharRef: invalid decimal value` |
| `<r>a &#; b</r>` | `xmlParseCharRef: invalid xmlChar value 0` |
| `<r>a &#x110000; b</r>` | `xmlParseCharRef: character reference out of bounds` |

The new kind is a recoverable-lane record of a strict-fatal class — the
`LEPTRIS_DIAG_UNESCAPED_LT` precedent — and the bindings map it to
fatal. The out-of-bounds character reference also recovers with U+FFFD
(`&#x110000;` → `\u{FFFD}`) instead of being dropped, as libxml2 does.

Pinned by `ParseRecover.MalformedReferencesRecordLibxml2Diagnostics`
(ten shapes, one record each, kind and message; two records for two
drops; nothing for clean text) and
`ParseRecover.OutOfBoundsCharRefBecomesReplacementChar`.

## Upgrade

- Engine: tag `v1.10.15`.
- Ruby: `gem install leptris -v 1.10.15.0` — malformed entity references
  now surface as `SyntaxError` diagnostics with `severity: :fatal` and
  libxml2's message.
- Python: `pip install leptris==1.10.15.0` — `parse_diagnostics` names
  the kind `MALFORMED_ENTITY_REF`.
- TypeScript/WASM: `npm install leptris@0.1.124`.
- Rust: `cargo add leptris@1.10.15`.

## References

- [#2453](https://github.com/leptris/leptris/pull/2453) — the
  recover-lane diagnostics fix.
- [leptris-ruby#759](https://github.com/leptris/leptris-ruby/issues/759)
  — the downstream report that surfaced it.
- [1.10.14 — parallel transforms keep their templates](/blog/2026-12-25-leptris-1-10-14-process-wide-xslt-dispatch/)
- [The changelog](/changelog) · [XPath / XSLT docs](/docs/xpath) ·
  [Ruby docs](/docs/ruby)
