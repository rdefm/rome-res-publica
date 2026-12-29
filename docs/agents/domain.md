# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`SITEMAP.md`**, the code map
- **`CONTEXT.md`** at the repo root and **`docs/adr/`**, if they exist (neither does yet)

This repo is single-context.

## Use the glossary's vocabulary

Name domain concepts as `src/data/glossaryTerms.ts` and the specs do. Don't drift to synonyms.

## Flag ADR conflicts

If your output contradicts an existing ADR, say so rather than silently overriding it.
