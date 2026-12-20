---
title: 'The empty <head>: leading whitespace and the WHATWG head run'
description: 'Whitespace between <html> and <head> moved every meta/title/link into body. Why the head/body split walk stopped on the first text node, and the marker fix.'
pubDate: 2026-12-21
author: 'the leptris team'
tags: ['release', 'correctness', 'html']
---

leptris-ruby#729 showed a surprising serialization: a pretty-printed
HTML document in WHATWG mode came back with an empty `<head>` and its
`<meta>`, `<title>` and links inside `<body>`. Remove the newlines and
the same document parsed correctly.

```html
<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8" />
  <title>T</title>
</head>
<body></body></html>
```

## A walk that stopped on the first text node

The WHATWG parser builds the tree during the parse and splits head from
body at commit time in `h_split_head_body`. The walk looks for the
first head-eligible element to start the head run. But the document
begins with a whitespace-only text node (`\n` after `<html>`): with
`head_start` still NULL the walk hit its "no head content" break, so
everything that followed — the whole head — was left as body content.

Two more pieces had to line up for the split to work on an explicit
`<html>` document:

- **Markers.** `head_tag_tail`, `head_end_tail` and `lift_boundary`
  recorded `top_tail`, which on an explicit `<html>` document is the
  html element itself — children live on the element, so the
  before/after comparisons never matched. A new
  `h_split_chain_tail()` records the html element's last child.
- **`</head>` / `</html>`.** With the structural `<head>` tag dropped
  (no head element on the stack), `</head>` now ends the head phase
  and sets the marker, and `</html>` no longer clobbers an existing
  `head_end_tail`.

## The fix

Whitespace now follows the WHATWG tree-construction rules
(13.2.6.4.1 / 13.2.6.4.4): "before head" whitespace is ignored and
"in head" whitespace starts the head run instead of ending it.
Non-whitespace text still exits to body. Pinned by
`HtmlParse.BeforeHeadWhitespaceStillAdoptsExplicitHead` (the exact
report) and `HtmlParse.PrettyPrintedHeadStaysInHead`; the html5lib
corpus stays 1555 pass / 0 fail.

1.10.7 ships with gem 1.10.7.0, PyPI 1.10.7.0 and npm 0.1.115, all
registry-verified.
