<!-- kru v0.4.0+kru0.356.0 · derived 2026-12-31 · /kru/setup to re-derive -->
## Team

Load **`kru-lead`** before building, reviewing, or dispatching a seat — it carries how the team works.

- **port + installer** → `kru/node-developer` — `scripts/port.mjs` (the upstream→opencode rewrites), `bin/kru-oc.mjs` (`install`/`doctor`), `scripts/asset/run.sh`
- **opencode plugin** → `kru/extension-builder` — `plugin/kru.ts` (`@opencode-ai/plugin`), `hooks/*.sh`
- **agent docs** — `agent/`, `skill/`, `command/`, `references/`, `*.md` are ported prompts; edit them on `kru-writing-for-agents`, and route upstream-shaped changes through `scripts/port.mjs` (`PORTING.md` → *Hand-owned*)
- **verify** — `bash scripts/verify.sh` (`port.mjs --check`, `tsc`, `scripts/*.test.sh`, `verify-tree.mjs`)

A slice reaching a stack no seat above covers is a question for the user, naming the seat it would need — never a nearby seat pressed into the gap.
