---
title: 'leptris 1.10.8 — a nested table stays in its cell'
description: 'In the default html4 mode a table nested inside a cell jumped out of the cell and landed after the outer row. It now keeps the cell, row and section it sits in, matching libxml2 and xmllint.'
pubDate: 2026-12-21
author: 'the leptris team'
tags: ['release', 'html', 'correctness', 'conformance', 'typescript', 'rust']
---

1.10.8 fixes an html4-mode tree shape that made table-in-cell markup —
a Note table inside a data cell, common in standards and reference
documents — serialize in the wrong place. The same input already parsed
correctly in WHATWG mode; the libxml2-compatibility mode now agrees with
libxml2.

## Highlights

- **A nested table stays in its cell** — no more relocation after the
  outer row.
- **Matches libxml2 exactly** — `htmlStartClose` has no table-structure
  pair for `newTag=table`, and `xmllint --html` confirms the shape in
  every variant.
- **The `<p>` pair still closes as libxml2 does** — `<td><p><table>`
  leaves the empty `<p>` then the table inside the cell.
- **Nokogiri-parity corpus 791 → 792**; html5lib unchanged at 1555 pass /
  0 fail.

## What changed

### Fixes

- **The implied-end walk closed the cell.** The generic implied-end walk
  pops open elements whose group matches the incoming start tag's
  `closes_grp` column, and `table`'s column carried bits for the cell,
  row and section groups. So a `<table>` start popped the open `<td>` and
  `<tr>`, and the new table was appended where the walk left the stack —
  directly under the outer table.

Before 1.10.8:

```html
<table><tr><td></td></tr><table><tr><td>x</td></tr></table></table>
```

After:

```html
<table><tr><td><table><tr><td>x</td></tr></table></td></tr></table>
```

```c
#include <leptris.h>

/* html4 / libxml2-compatibility mode — the entry that must match
   libxml2's HTMLparser byte for byte. */
LeptrisStatus st = LEPTRIS_OK;
LeptrisDocument doc = leptris_parse_html4_string(html, len, &st);

char* out = leptris_document_serialize_html(doc, NULL);   /* inner table in cell */

leptris_free_string(out);
leptris_document_free(doc);
```

In html4 mode the walk now breaks on an open
td/th/tr/tbody/thead/tfoot when a `<table>` start arrives — the WHATWG
path already had the same cell fence. Pinned by
`HtmlParse.Html4NestedTableStaysInCell`.

## Upgrade

- Engine: tag `v1.10.8`.
- Ruby: `gem install leptris -v 1.10.8.0` — and 1.10.8.1 for the visitor
  fix below.
- Python: `pip install leptris==1.10.8.0`.
- TypeScript/WASM: `npm install leptris@0.1.116`; 0.1.117 adds the faces
  below.
- Behavior change: html4-mode parses of nested tables change shape, to the
  correct one.

### Binding rides on the same engine

- **leptris-ruby 1.10.8.1** — `throw`, `break` and `return` inside the
  visitor bindings (`visit`, `visit_entering`, `traverse`) crashed the
  process with SIGSEGV instead of propagating: the block yield was wrapped
  in `rb_protect` and any non-zero state was treated as an exception, but a
  jump carries a `ThrowData` tag. The visitor state now records the jump
  tag, unwinds the remaining nodes, and the entry points re-raise via
  `rb_jump_tag`.
- **leptris-ts 0.1.117** — `parseHtml` (WHATWG or html4 mode),
  `serializeWithOptions`, `digest`/`nodeDigest`,
  `canonicalDigest`/`canonicalizeXml`, `rootHandle` and `wasmModule`.
- **leptris-rs 1.10.8** — `Document::serialize_html` and
  `serialize_html_with_options` force the HTML method, matching the C
  entrypoint byte for byte.

## References

- [leptris#729](https://github.com/leptris/leptris/issues/729) — the
  "Related" note that reported it.
- [leptris-ruby#732](https://github.com/leptris/leptris-ruby/issues/732)
  — the visitor non-local-exit fix.
- [The changelog](/changelog) · [getting started (C)](/docs/getting-started)
