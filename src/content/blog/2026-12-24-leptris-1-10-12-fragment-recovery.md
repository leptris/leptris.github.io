---
title: 'leptris 1.10.12 — fragments recover again, like libxml2'
description: 'Document#fragment and Node#add_child(String) always recover, as xmlParseInNodeContext does: an unclosed tag closes at EOF and a bare ampersand is dropped. 1.10.11 had turned markup-string appends with a bare ampersand into a ParseError; that is fixed, along with two more recover-mode gaps.'
pubDate: 2026-12-24
author: 'the leptris team'
tags: ['release', 'correctness', 'parser', 'ruby', 'conformance']
---

1.10.12 restores a contract 1.10.11 broke by accident: fragment parsing
always recovers, exactly as libxml2's `xmlParseInNodeContext` does. If you
spliced markup with a bare `&` in it — `add_child("<a>text & more</a>")`
— 1.10.11 raised a `ParseError` where every earlier release, and libxml2,
returned a tree. Two adjacent recover-mode gaps close in the same patch.

## Highlights

- **`add_child` with markup never raises on a bare `&`** — fragments
  always recover, as libxml2 does.
- **Recover mode drops a stray `<` in text** — `<r>text < b</r>` recovers
  to `text  b`, one text node, instead of keeping the `<` literal.
- **Ignored content after the root is recorded** — a RECOVER-class
  diagnostic carries libxml2's "Extra content at the end of the document"
  instead of dropping it silently.
- **Trailing whitespace, comments and PIs stay quiet** — only real extra
  content is reported.

## What changed

### Fixes

- **Fragments parsed strictly.** `leptris_parse_fragment` — the face
  behind leptris-ruby's `Document#fragment` and `Node#add_child(String)`
  — parsed its wrapped source strictly, so 1.10.11's bare-`&` strict
  rejection turned `add_child("<a>text & more</a>")` into a `ParseError`.
  libxml2's `xmlParseInNodeContext` always recovers, and so does the
  engine now: the fragment parses with `LEPTRIS_PARSE_RECOVER`, an
  unclosed tag closes at EOF, a mismatched close closes the innermost
  element, a stray close ends the fragment, and a bare `&` or a stray `<`
  in text is dropped.
- **A stray `<` was kept literal.** The earlier fold kept an unescaped
  `<` where libxml2 drops it ("StartTag: invalid element name"); it is
  dropped now, on the generic and `KEEP_ENTITY_REFS` lanes alike.
- **Extra content vanished silently.** An element, text or a close tag
  following the closed root is still ignored, but no longer silently.

```ruby
doc = Leptris::XML.parse("<root/>")

node = doc.root.add_child("<a>text & more</a>")   # ParseError in 1.10.11
frag = doc.fragment("<p>one<p>two")                # closes at EOF, both kept

doc2 = Leptris::XML.parse("<r>text < b</r>", recover: true)
doc2.root.content                                  # => "text  b"
```

The libxml2-parity `ParseFragment` specs pin the recovery; the spec that
pinned the strict failure (`InvalidXmlReturnsNull`) is gone with the
behavior it pinned.

## Upgrade

- Engine: tag `v1.10.12`.
- Ruby: `gem install leptris -v 1.10.12.0` — this is the release to be on
  if 1.10.11 broke markup-string appends.
- Python: `pip install leptris==1.10.12.0`.
- TypeScript/WASM: `npm install leptris@0.1.121`.
- Rust: `cargo add leptris@1.10.12`.
- **Behavior change:** fragment parses never fail on malformed markup —
  you get a best-effort tree. Code that rescued `ParseError` around
  `add_child(String)` can keep the rescue; it just stops firing.

## References

- [#2435](https://github.com/leptris/leptris/issues/2435) — the fragment
  recovery report and the two recover-mode gaps.
- [The changelog](/changelog) · [Ruby docs](/docs/ruby) — `Document#fragment`
  and `Element#add_child`.
