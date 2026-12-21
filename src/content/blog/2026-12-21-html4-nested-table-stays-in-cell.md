---
title: 'The nested table that left its cell: html4 implied ends and htmlStartClose'
description: 'In libxml2-compat mode a <table> inside a <td> jumped out of the cell. Why the implied-end walk closed the cell, what libxml2 actually does, and the one-break fix.'
pubDate: 2026-12-21
author: 'the leptris team'
tags: ['release', 'correctness', 'html']
---

The leptris-ruby#729 report had a "Related" note: in the default
(html4/libxml2) mode, a `<table>` nested inside a `<td>` — a Note table
in a table cell — came back outside the cell:

```html
<table><tr><td><table><tr><td>x</td></tr></table></td></tr></table>
```

serialized as

```html
<table><tr><td></td></tr><table><tr><td>x</td></tr></table></table>
```

The inner table became a child of the outer table, after the closed
row.

## The implied-end walk

The parser's generic implied-end walk pops open elements whose
`open_grp` group matches the incoming start tag's `closes_grp` column.
`table`'s `closes_grp` carried bits for the cell, row and section
groups, so a `<table>` start popped the open `<td>` (and `<tr>`), and
the new table was appended where the walk left the stack — directly
under the outer table.

libxml2's `htmlStartClose` table has no table-structure pair for
`newTag=table` — only a, h1–h6, head, listing, p, pre and xmp close on
a table start. A nested table keeps the cell, row and section it sits
in. `xmllint --html` confirms it: the inner table stays inside the
`<td>` in every variant (with text around it, under tbody, under tr).

## The fix

In `src/leptris/html/html_parse.c`, the implied-end walk now breaks on
an open td/th/tr/tbody/thead/tfoot when a `<table>` start tag arrives
in html4 mode — the WHATWG path already had the same cell fence. The
`<p>` pair still closes as libxml2 does (`<td><p><table>` leaves the
empty `<p>` then the table inside the cell).

Pinned by `HtmlParse.Html4NestedTableStaysInCell`; the nokogiri-parity
corpus moves 791 → 792 and the html5lib corpus stays 1555 pass / 0
fail.

1.10.8 ships with gem 1.10.8.0, PyPI 1.10.8.0 and npm 0.1.116, all
registry-verified.
