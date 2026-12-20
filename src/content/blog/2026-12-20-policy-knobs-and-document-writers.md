---
title: 'Policy knobs and document writers: the moxml-rs unblock'
description: 'LeptrisParseOptions gains max_entity_expansion and LEPTRIS_PARSE_REJECT_DOCTYPE; a prolog comment writer lands; and programmatic documents get a coherent document-children chain.'
pubDate: 2026-12-20
author: 'the leptris team'
tags: ['release', 'api', 'security']
---

Three small, additive engine faces close the gaps that kept moxml-rs from
mapping its full parser policy and document model onto libleptris.

## A caller's own expansion budget

Since 1.9.458 the engine has guarded entity expansion with libxml2's
non-`XML_PARSE_HUGE` defaults: nesting depth 20, one expanded text node
at 10,000,000 bytes, and a total-expansion budget of
`max(1,000,000, 5 × input)`, lifted by
`LEPTRIS_PARSE_ALLOW_HUGE_EXPANSION`. A host's own policy carries its
own limit, though.

`LeptrisParseOptions` gains `max_entity_expansion`: `0` keeps the engine
default; `> 0` replaces the default budget with the caller's total
expanded-bytes cap, charged by the same budget code with the same named
limit error on breach. `LEPTRIS_PARSE_ALLOW_HUGE_EXPANSION` still lifts
it. The value is thread-local and scoped to the
`leptris_parse_string_ex` call.

## Rejecting DOCTYPE outright

The other half of a host policy is "no DOCTYPE at all". The new
append-only flag `LEPTRIS_PARSE_REJECT_DOCTYPE = 256u` fails the parse
on any `<!DOCTYPE` before the internal subset is processed — no entity
expansion can even start, without the host pre-scanning the input.
Comments, CDATA, PIs and the XML declaration are untouched.

## Document children on programmatic documents

A parsed document's document node has a children chain:
`[prolog..., root, epilog...]`. A document built with
`leptris_document_create` + `leptris_document_set_root` had no chain,
so `leptris_document_add_comment` (the epilog writer) put its node
*before* the root and dropped the root from the chain; and after
`leptris_document_add_pi` inserted in the prolog, `doc_children_tail`
was still NULL, so a following comment writer clobbered the head.
`set_root`'s splice also moved the tail to the new root even when
epilog nodes followed it.

The writers now seed the chain from the root on first use — spanning
the root's top-level sibling run when one exists — and the `#612`
splice only moves `doc_children_tail` to the new root when the old root
was the tail. Result-fragment documents (XSLT) stay chain-less; their
serializer owns the root-sibling walk.

`leptris_document_add_comment_before_root(doc, content)` completes the
set: the prolog comment writer, the twin of `leptris_document_add_pi`.

1.10.5 ships with gem 1.10.5.0, PyPI 1.10.5.0 and npm 0.1.113, all
registry-verified.
