---
title: 'leptris 1.10.1 — XSLT patterns with prefixes and positions stop hanging'
description: 'A stylesheet whose templates use prefixed names, // separators or numeric predicates no longer falls off the fast path: a 17-template sheet on a 3.29 MB document goes from a hang to 0.56 s, byte-identical to xsltproc. Two XSD 1.1 mis-verdicts are fixed in the same patch.'
pubDate: 2026-12-16
author: 'the leptris team'
tags: ['release', 'xslt', 'xsd', 'conformance', 'performance']
---

1.10.1 fixes three field reports in one patch. The XSLT one is the one
you would have noticed: a stylesheet whose match patterns use namespace
prefixes, `//` separators or positional predicates fell back to a general
matcher that effectively never returned on a multi-megabyte document. The
other two are XSD 1.1 verdicts — a phantom assertion failure and a
compile that never finished.

## Highlights

- **XSLT patterns cover the shapes real stylesheets use** — prefixed name
  tests, `//` separators, up to 8 predicates per step, and positional
  numeric predicates.
- **The repro transform completes in ~0.56 s CPU** — previously more than
  60 s — with output byte-identical to `xsltproc`.
- **Unprefixed name tests no longer over-match** — `x/a` used to match
  `{urn:x}x`.
- **XSD list builtins validate their items** — `xs:NMTOKENS`, `xs:IDREFS`
  and `xs:ENTITIES` are no longer unknown types.
- **Redefine and circular groups behave** — a redefined group's self
  references bind to the original definition; a circular model group is a
  compile-time schema error instead of a spin.

## What changed

### Fixes — XSLT

The compiled pattern-step ladder only modelled unprefixed child-axis name
ladders with one boolean predicate on the last step. Anything else fell
back to the general ancestor ladder — a full XPath selection from every
ancestor per candidate — so a 3.29 MB `doc-container` under the metanorma
flatxml 17-template stylesheet was a hang.

The ladder now handles the shapes directly:

- prefixed name tests resolve through the template's namespace set
  (XPath 1.0 §2.3), comparing resolved URIs rather than spellings;
- unprefixed name tests match **only** no-namespace elements;
- `//` steps accept any strict ancestor, `/` steps require the parent;
- each step carries up to 8 predicates, and a numeric predicate compares
  against the step's matching-sibling position (§2.4);
- shapes the ladder does not model still fall back to the general matcher
  unchanged.

```c
/* match="b:sections//b:clause" and
   match="/*[local-name()='doc-container']/*[1]" — both stay on the
   compiled ladder now. */
LeptrisXslt sheet = leptris_xslt_parse_file("flatxml_step1.xsl");
LeptrisDocument doc = leptris_parse_file("document.xml", NULL);
char* out = leptris_xslt_apply_string(sheet, doc);

leptris_free_string(out);
leptris_document_free(doc);
leptris_xslt_free(sheet);
```

### Fixes — XSD 1.1

- **A phantom assertion failure.** `xsd_builtin_valid` had no branch for
  the list builtins, so `xsd_builtin_known()` called them unknown types
  and the union assertion pass rejected an `xs:NMTOKENS` member — the W3C
  `stE069` fixture reported *assertion facet failed* on a schema with no
  assertion. A plain list-typed element also accepted any lexical
  (`a bad!`). They now validate per Part 2 §3.2.20/§3.2.6/§3.2.10: a
  non-empty whitespace-separated sequence of NMTOKEN / IDREF / ENTITY
  items.
- **A redefine that spun forever.** An `xs:redefine` group body
  referencing its own name resolved head-first to the replacement itself,
  making the model graph cyclic and spinning `xsd_check_substitution_groups`
  (the W3C `schL3` shape hung standalone and inside the `Schema_w3c`
  batch). Self references now bind to the original group through a hidden
  alias (Structures §4.2.2) — `schL3` expands to
  `all(c11,c12,c13,c14)` and validates — and a model group that reaches
  itself through `xs:group` refs is rejected at compile time (Structures
  §3.8.6).

```c
LeptrisStatus st = LEPTRIS_OK;
LeptrisXsdSchema schema = leptris_xsd_compile(xsd_text, len, &st);
if (schema) {
    int valid = leptris_xsd_validate(schema, doc);   /* 1 / 0 / -1 */
}
```

## Performance

| shape | before | after | baseline |
|---|---:|---:|---|
| metanorma flatxml, 17 templates, 3.29 MB doc | > 60 s (hang) | **~0.56 s CPU** | byte-identical to xsltproc |
| `Schema_w3c` + `Regex_w3c` list (96 schemas, `schL3` inside) | never compiled | **0.29 s** | — |

Conformance floors are unchanged by the patch: XPath 438/438, libxslt
205/205, html5lib 1555/1555.

## Upgrade

- Engine: tag `v1.10.1`.
- Ruby: `gem install leptris -v 1.10.1.0`.
- Python: `pip install leptris==1.10.1.0`.
- TypeScript/WASM: `npm install leptris@0.1.109`.
- No behavior change to migrate; the over-match fix means an unprefixed
  name test now stops matching namespaced elements it should not have
  matched.

## References

- [#719](https://github.com/leptris/leptris/issues/719) — the XSLT
  pattern-step ladder.
- [#713](https://github.com/leptris/leptris/issues/713) — XSD list
  builtins.
- [#716](https://github.com/leptris/leptris/issues/716) — redefined model
  groups and circular groups.
- [The changelog](/changelog) · [XSLT docs](/docs/xslt) ·
  [XSLT benchmarks](/benchmarks/xslt/)
