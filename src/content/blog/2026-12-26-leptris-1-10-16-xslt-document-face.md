---
title: 'leptris 1.10.16 — the XSLT document face keeps its text'
description: 'leptris_xslt_apply returned an empty document for a value-of-only stylesheet and dropped a text/comment/PI lead on both engine paths, while the string face answered the text. The document face now carries the transform''s top-level result nodes exactly as emitted.'
pubDate: 2026-12-26
author: 'the leptris team'
tags: ['release', 'xslt', 'correctness', 'ruby', 'python']
---

If you take an XSLT result as a document — `Leptris::XML::XSLT#apply_to`
in Ruby, `XSLT(...)(document)` in Python, `leptris_xslt_apply` in C —
and the stylesheet's output is text only (a `value-of` summary, a
count), 1.10.16 gives you that text instead of an empty document.

## Highlights

- **The document face carries top-level result nodes** — a value-of-only
  stylesheet is no longer an empty document; the transform's top-level
  text, comments and PIs are document children, the same shape the
  string face has always emitted.
- **Top-level result text escapes like element content** — markup
  characters in copied text come out as `&lt;` / `&amp;`, never raw.
- **The tree path no longer double-escapes** — fragment text now stores
  the logical string; escaping is the serializer's job. The string
  face's bytes are unchanged.

## What was wrong

`leptris_xslt_apply` materializes the transform's result as a document.
It dropped the transform's top-level nodes on both of its paths: the
streamed path lifted the fragment's child run with the element-only
walker (so a text-only or text-leading run yielded nothing), and the
result-tree path kept its pre-root nodes on the exec's ordered fragment
list, off the document's child chain. A value-of-only sheet therefore
answered an empty document — `to_xml` said nothing where `serialize`
answered the text — and the Ruby `text-only-copy` on-no-match
disposition lost the copied text around a matched hit.

## The fix

The streamed materialization lifts the first child of any kind; the
tree path chains exactly what the string face emits — the fragments,
then the root run — into the document child chain. The rootless
serializer emits TEXT/CDATA through the text serializer, and the
prolog/epilog top-level text emissions take it too, so markup escapes
exactly as it does inside an element.

The fix exposed a second defect on the tree path: fragment-level text
was pre-escaped at node creation, so the document face double-escaped
it (`a&lt;b` came out `a&amp;lt;b`) the moment it carried the node.
Fragment text now stores the logical string, and the serializer does
the escaping (disable-output-escaping keeps its raw flag on the node).

Pinned by `XsltStreamApplyDoc.ValueOfOnlySheetKeepsTopLevelText` and
`XsltStreamApplyDoc.TopLevelRunKeepsOrderOnBothPaths` — both paths
agree, and the string face bytes are unchanged.

## Upgrade

- Engine: tag `v1.10.16`.
- Ruby: `gem install leptris -v 1.10.16.0` —
  `XSLT#apply_to(doc).to_xml` now answers the text (`"2"`, was `""`).
- TypeScript/WASM: `npm install leptris@0.1.125`.
- Rust: `cargo add leptris@1.10.16`.
- Python: `pip install leptris==1.10.16.0` — the wheel upload resumes
  once the PyPI project size cap clears (leptris-py#442).

## References

- [#2450](https://github.com/leptris/leptris/issues/2450) — the
  XSLT document face drops top-level text nodes.
- [#2457](https://github.com/leptris/leptris/pull/2457) — the fix.
- [1.10.15 — recover mode records what it drops](/blog/2026-12-26-leptris-1-10-15-recover-entity-ref-diagnostics/)
- [The changelog](/changelog) · [XPath / XSLT docs](/docs/xpath) ·
  [Ruby docs](/docs/ruby)
