---
title: 'leptris 1.10.7 — pretty-printed HTML keeps its head'
description: 'A newline between the html and head tags emptied the head and pushed every meta, title and link into body. The WHATWG head/body split now follows the spec whitespace rules, so pretty-printed documents parse like their minified twins.'
pubDate: 2026-12-21
author: 'the leptris team'
tags: ['release', 'html', 'correctness', 'conformance']
---

1.10.7 fixes a WHATWG-mode parsing bug that looks like a data-loss bug: a
pretty-printed HTML document came back with an empty `<head>` and all of
its metadata inside `<body>`. Remove the newlines and the same document
parsed correctly, which is why it survived so long.

## Highlights

- **Pretty-printed documents keep their head** — `<meta>`, `<title>` and
  links stay where the document put them.
- **Whitespace follows the spec** — "before head" whitespace is ignored,
  "in head" whitespace starts the head run (WHATWG 13.2.6.4.1 /
  13.2.6.4.4).
- **Explicit `<html>` documents split correctly** — the split markers
  record the html element's child chain instead of the element itself.
- **`</head>` and `</html>` no longer clobber markers** — they set them.
- **No corpus movement** — html5lib stays 1555 pass / 0 fail.

## What changed

### Fixes

- **A walk that stopped on the first text node.** The WHATWG parser builds
  the tree during the parse and splits head from body at commit time,
  looking for the first head-eligible element to start the head run. A
  whitespace-only text node before it — the `\n` after `<html>` in any
  pretty-printed file — hit the walk's "no head content" break with
  `head_start` still unset, so everything that followed was left as body
  content. An implicit-html document (`<head>\n  <meta>`) took the same
  path. Two more pieces had to line up: the split markers recorded
  `top_tail`, which on an explicit `<html>` document is the html element
  itself rather than its last child, and `</html>` clobbered an existing
  head-end marker.

```html
<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8" />
  <title>T</title>
</head>
<body></body></html>
```

That document now parses with `<meta>` and `<title>` inside `<head>`, in
both spellings:

```c
#include <leptris.h>

LeptrisStatus st = LEPTRIS_OK;
LeptrisDocument doc = leptris_parse_html_string(html, len, &st);

LeptrisElement head = leptris_element_first_child_any(
    leptris_document_root(doc));            /* <head> */
char* out = leptris_document_serialize_html(doc, NULL);

leptris_free_string(out);
leptris_document_free(doc);
```

`leptris_parse_html_string` is the WHATWG-conformant entry;
`leptris_parse_html4_string` is the libxml2-compatibility mode, which is
unchanged by this release. The TypeScript face exposes both through
`parseHtml`.

Pinned by `HtmlParse.BeforeHeadWhitespaceStillAdoptsExplicitHead` (the
exact report) and `HtmlParse.PrettyPrintedHeadStaysInHead`.

## Upgrade

- Engine: tag `v1.10.7`.
- Ruby: `gem install leptris -v 1.10.7.0`.
- Python: `pip install leptris==1.10.7.0`.
- TypeScript/WASM: `npm install leptris@0.1.115`.
- Behavior change: WHATWG-mode parses of pretty-printed documents now keep
  head content in `<head>`. If you were working around the old shape by
  minifying input, you can stop.

## References

- [leptris#729](https://github.com/leptris/leptris/issues/729) and
  [leptris-ruby#729](https://github.com/leptris/leptris-ruby/issues/729)
  — the report.
- [The changelog](/changelog) · [the benchmarks](/benchmarks) (the HTML
  rows) · [getting started (C)](/docs/getting-started)
