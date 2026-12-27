---
title: 'leptris 1.10.5 — your own entity budget, and a DOCTYPE off switch'
description: 'Hosts can now cap entity expansion per parse and reject any DOCTYPE before its subset is read. A prolog comment writer completes the document-level API, and programmatic documents keep a coherent children chain.'
pubDate: 2026-12-20
author: 'the leptris team'
tags: ['release', 'api', 'security', 'parser']
---

1.10.5 gives an embedding host the two policy knobs libxml2 users miss
most: a per-parse entity-expansion budget and a hard "no DOCTYPE" switch.
It also completes the document-level writer set and fixes the children
chain on documents built in code rather than parsed.

## Highlights

- **`max_entity_expansion`** — a caller's own total-expanded-bytes cap,
  charged by the same code as the engine default, with the same named
  limit error on breach.
- **`LEPTRIS_PARSE_REJECT_DOCTYPE`** — fails the parse on any `<!DOCTYPE`
  before the internal subset is processed, so no expansion can even
  start.
- **A prolog comment writer** —
  `leptris_document_add_comment_before_root(doc, content)`, the comment
  twin of `leptris_document_add_pi`.
- **Programmatic documents keep their children chain** — epilog and
  prolog nodes no longer clobber each other or drop the root.
- **wasm32 freestanding builds work** — `<unistd.h>`/`getcwd` are guarded
  for the target.

## What's new

### Features and API

Since 1.9.458 the engine has guarded entity expansion with libxml2's
non-`XML_PARSE_HUGE` defaults: nesting depth 20, one expanded text node at
10,000,000 bytes, and a total-expansion budget of
`max(1,000,000, 5 × input)`, lifted by
`LEPTRIS_PARSE_ALLOW_HUGE_EXPANSION`. A host with its own policy can now
set the budget per parse, and refuse DOCTYPE outright:

```c
LeptrisStatus st;
LeptrisParseOptions opts = {0};
opts.strict_mode = -1;                      /* keep the thread default */
opts.max_entity_expansion = 1024 * 1024;    /* your total expanded bytes */
opts.flags = LEPTRIS_PARSE_REJECT_DOCTYPE;  /* 256u, append-only bit */

LeptrisDocument doc = leptris_parse_string_ex(xml, len, &opts, &st);
```

`0` for `max_entity_expansion` keeps the engine default;
`LEPTRIS_PARSE_ALLOW_HUGE_EXPANSION` still lifts either budget. Comments,
CDATA, processing instructions and the XML declaration are untouched by
the DOCTYPE flag.

Document-level writing is now symmetric — comment in the prolog, comment
in the epilog, processing instruction in either:

```c
LeptrisDocument doc  = leptris_document_create();
LeptrisElement  root = leptris_element_create(doc, "report");
leptris_document_set_root(doc, root);

leptris_document_add_pi(doc, "xml-stylesheet", "href='https://example.com/sheet.xsl'");
leptris_document_add_comment_before_root(doc, " generated 2026-12-20 ");
leptris_document_add_comment(doc, " epilog note ");

char* xml = leptris_serialize_document(doc);
```

### Fixes

- **Epilog and prolog writers disagreed.** A document built with
  `leptris_document_create` + `leptris_document_set_root` had no
  document-children chain, so `leptris_document_add_comment` placed its
  node *before* the root and dropped the root from the chain, and after
  `leptris_document_add_pi` the tail stayed NULL, so a following comment
  writer clobbered the head. The writers now seed the chain from the root
  on first use, and `set_root`'s splice only moves the tail to the new
  root when the old root was the tail — epilog nodes after a replaced root
  are kept. Result-fragment documents stay chain-less.
- **wasm32 freestanding builds** failed on `<unistd.h>`/`getcwd`; both are
  guarded for the target now.

## Upgrade

- Engine: tag `v1.10.5`.
- Ruby: `gem install leptris -v 1.10.5.0`.
- Python: `pip install leptris==1.10.5.0`.
- TypeScript/WASM: `npm install leptris@0.1.113`.
- Both new knobs default to today's behavior: `max_entity_expansion = 0`
  keeps the engine budget, and `LEPTRIS_PARSE_REJECT_DOCTYPE` is off
  unless you set the bit.

## References

- [#2386](https://github.com/leptris/leptris/issues/2386) — the parse
  policy knobs.
- [#2387](https://github.com/leptris/leptris/issues/2387) — the prolog
  comment writer.
- [#2388](https://github.com/leptris/leptris/issues/2388) — the
  document-children chain.
- [#2390](https://github.com/leptris/leptris/issues/2390) — wasm32
  freestanding build.
- [The changelog](/changelog) · [getting started (C)](/docs/getting-started)
  · [parsing models](/docs/parsing)
