---
title: 'leptris 1.10.1 — the XSLT pattern ladder and the XSD 1.1 fixes'
description: 'A 17-template 1.0 stylesheet hung on a 3.29 MB document; a W3C XSD 1.1 fixture reported an assertion the schema never had; a redefined model group spun forever. Three fixes, one patch.'
pubDate: 2026-12-16
author: 'the leptris team'
tags: ['release', 'xslt', 'xsd', 'conformance']
---

Three field reports landed in a batch — one XSLT performance hang and
two XSD 1.1 mis-verdicts — and 1.10.1 fixes all three.

## 1. The pattern ladder: `apply_to` never returned (#719)

The metanorma flatxml stylesheet uses 17 templates whose patterns look
like `b:sections//b:clause`,
`*[local-name()='sections']/*[local-name()='clause'][@type='scope']`,
and `/*[local-name()='doc-container']/*[1]`. The compiled XSLT
pattern-step fast path only modelled **unprefixed child-axis name
ladders with one boolean predicate on the last step**; anything else
fell back to the general ancestor ladder — a full XPath selection from
every ancestor per candidate — and on a 3.29 MB doc-container that is
effectively a hang.

The ladder now covers those shapes directly:

- prefixed name tests resolve through the template's namespace set
  (XPath 1.0 §2.3), comparing resolved URIs rather than spellings;
- unprefixed name tests match **only** no-namespace elements (this
  also fixed an over-match bug where `x/a` matched `{urn:x}x`);
- `//` steps accept any strict ancestor; `/` steps require the parent;
- each step carries up to 8 predicates; numeric predicates compare
  against the step's matching-sibling position (§2.4);
- shapes the ladder does not model still fall back to the general
  matcher unchanged.

The repro transform now completes in **~0.56 s CPU** (previously
> 60 s) and its output is byte-identical to `xsltproc`.

## 2. XSD: the list builtins validate their items (#713)

`xsd_builtin_valid` had no branch for `xs:NMTOKENS`, `xs:IDREFS` and
`xs:ENTITIES` and fell through to −1 ("not in the tier-1 table"). So
`xsd_builtin_known()` called them unknown types:

- the union assertion pass rejected a `xs:NMTOKENS` member — the W3C
  XSD 1.1 `stE069` fixture reported a phantom *assertion facet
  failed* on a schema with no assertion;
- a plain list-typed element accepted any lexical, `a bad!` included.

They now validate per Part 2 §3.2.20/§3.2.6/§3.2.10: a non-empty
whitespace-separated sequence of NMTOKEN / IDREF / ENTITY items, each
checked through its own builtin validator.

## 3. XSD: redefined group self-references + circular groups (#716)

An `xs:redefine` group body that references its own name must bind to
the **original** group definition (Structures §4.2.2). The engine
resolved the name head-first to the replacement itself, so the model
graph became cyclic — and the model-graph walk in
`xsd_check_substitution_groups` spun forever on a saturated stack (the
W3C XSD 1.1 `schL3` shape hung both standalone and inside the
Schema_w3c batch).

The body's self references now bind to the original group via a
hidden alias (`schL3` expands to `all(c11,c12,c13,c14)` and
validates), and a model group whose content model reaches itself
through `xs:group` refs is rejected at compile time (Structures
§3.8.6). The 96-schema `Schema_w3c` + `Regex_w3c` list that used to
hang now compiles in 0.29 s.

1.10.1 ships in lockstep with gem 1.10.1.0, PyPI 1.10.1.0 and npm
0.1.109, all registry-verified.
