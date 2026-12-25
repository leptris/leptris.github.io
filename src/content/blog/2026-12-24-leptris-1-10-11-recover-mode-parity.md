---
title: 'leptris 1.10.11 — recover mode matches libxml2'
description: 'Best-effort parses now follow XML_PARSE_RECOVER semantics: a mismatched close only closes the innermost element, a broken root still commits instead of returning an empty document, and malformed entity references follow libxml2 in both modes.'
pubDate: 2026-12-24
author: 'the leptris team'
tags: ['release', 'correctness', 'parser', 'conformance', 'ruby']
---

1.10.11 aligns recover-mode parsing with libxml2's `XML_PARSE_RECOVER`,
which is what you get today from Nokogiri, lxml and every libxml2-based
tool. If you parse damaged documents — scraped pages, truncated feeds,
legacy exports — the trees now come back the same shape, and the root
survives instead of the whole document collapsing to empty.

## Highlights

- **A mismatched close only closes the innermost element** — even when the
  end tag names an open ancestor; the ancestor stays open.
- **A broken root still commits** — once a mismatch has closed the root,
  remaining content is ignored and the root survives instead of the parse
  aborting to an empty document.
- **Malformed entity references follow libxml2** — recover drops them at
  libxml2's error point, strict rejects them, and unknown well-formed
  references stay literal.
- **Element renames invalidate the document index** — `//new-name` finds
  renamed nodes instead of nothing.
- **Alpine-safe Ruby platform gems** — the glibc Linux gems carry an
  explicit `*-linux-gnu` tag, and Ruby 4.1 joins the supported minors.

## What changed

### Fixes

- **Recover-mode end tags.** On a mismatched end tag, `XML_PARSE_RECOVER`
  closes only the innermost open element and drops the end tag — libxml2's
  behavior — where leptris closed further out. Once a mismatch has closed
  the root, remaining content is ignored and the root commits with
  libxml2's "Extra content at the end of the document", rather than
  aborting the parse to an empty document.
- **Element rename left a stale index.** The per-document element index is
  name-keyed and is built lazily; `leptris_element_set_name` did not
  invalidate it, so after a rename `//old-name` still returned the renamed
  nodes and `//new-name` returned none. Renames now invalidate like the
  structural mutation paths do.
- **Malformed entity references in text.** Recover mode now drops a bare
  `&`, an unterminated or unknown `&name`, and a broken `&#...` at
  libxml2's error point; strict mode rejects the same malformed syntax.
  Unknown but well-formed references stay literal.

```ruby
doc = Leptris::XML.parse("<r>a &amp; b</r>")             # strict: fine
doc = Leptris::XML.parse("<r>a & b</r>", recover: true)  # => "a  b"

node = doc.at_xpath("//old-name")
node.name = "new-name"
doc.xpath("//new-name")                                  # finds it now
```

| input | recover mode | strict mode |
|---|---|---|
| `<r>a & b</r>` | `<r>a  b</r>` | error |
| `<r>&#xZZ;</r>` | `<r>ZZ;</r>` | error |
| `<r>&#65x</r>` | `<r>x</r>` | error |
| `<r>&;</r>` | `<r>;</r>` | error |
| `<r>&unknown;</r>` | literal `&unknown;` | literal `&unknown;` |

## Upgrade

- Engine: tag `v1.10.11`.
- Ruby: `gem install leptris -v 1.10.11.0` — the glibc Linux platform
  gems now carry the explicit `*-linux-gnu` tag (RubyGems' bare `-linux`
  wildcard matched musl hosts, so `gem install` on Alpine could pick the
  glibc body); Ruby 4.1 joins `SUPPORTED_MINORS` with a `native_4_1`
  bundle.
- Python: `pip install leptris==1.10.11.0`.
- TypeScript/WASM: `npm install leptris@0.1.120`.
- Rust: `cargo add leptris@1.10.11`.
- **Behavior changes to check:** recover-mode trees have a different
  (libxml2-correct) shape, and strict mode now rejects malformed entity
  references it previously accepted as literal text. If you parse
  fragments with markup strings, also take 1.10.12, which restores
  libxml2's always-recover fragment semantics.

## References

- [#2428](https://github.com/leptris/leptris/issues/2428) and
  [#2430](https://github.com/leptris/leptris/issues/2430) — the recover
  parity work, found while porting metanorma to Moxml.
- [The changelog](/changelog) · [Ruby docs](/docs/ruby) — the recover-mode
  section.
