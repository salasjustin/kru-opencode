# Repo layout — one source of truth across harnesses

Step 5 of `{KRU_HOME}/skill/kru-setup/SKILL.md`.

Every harness — opencode, Codex, and Antigravity — runs on a fresh checkout with no machine-local wiring. Setup writes one committed layout regardless of which harness ran it, so any harness can pick up the repo next without breaking the others or churning the diff.

## Canonical committed files

```text
<repo>/
├── AGENTS.md                       # repo guide + 1-line pointer to .agents/rules/kru.md
├── .agents/
│   ├── rules/kru.md                # Kru sheet (seats, skills, MCP names, gates, stamp)
│   └── skills/<name>/SKILL.md      # repo skills (including setup's verify skill)
├── .opencode/
│   └── skills/<name>/SKILL.md      # repo skills opencode loads (including verify)
└── .codex/config.toml              # optional — omitted unless a trigger below holds
```

- **`.agents/rules/kru.md`** holds the harness-neutral Kru sheet (`sheet.md`).
- **`AGENTS.md`** carries repo-authored rules and the pointer line from `sheet.md` → *Fixed wording* (Codex auto-loads `AGENTS.md` and `.agents/skills/` without `.agents/rules/`).
- **`.codex/config.toml`** is **optional and omitted by default**. Commit it only when the repo needs a Codex project override:
  - `project_doc_max_bytes = 65536` when combined `AGENTS.md` docs along a path exceed Codex's 32 KiB default.
  - `project_doc_fallback_filenames = ["AGENTS.md"]` when nested member `AGENTS.md` files exist that are not `AGENTS.md`.
- **Out of VCS:** `.agents/plugins.json`, `.opencode/opencode.json`, MCP secrets, and user/workspace harness configs.

## The 24,000-byte per-file cap

Antigravity truncates any rule file or skill body past **24,000 bytes** silently. Every harness running setup checks `.agents/rules/*.md`, `AGENTS.md`, and every `.agents/skills/*/SKILL.md` against 24,000 bytes. Trim over-cap files during step 3 (within step 5's human-rule bound) or report each remaining over-cap path and its byte size in step 6.

## The three setup scenarios

1. **Fresh repo (no Kru stamp anywhere):** write `.agents/rules/kru.md`, create `.agents/skills/verify/SKILL.md` (when `verify` is derived and absent), add the pointer line to root `AGENTS.md` (creating it if absent), and write thin `AGENTS.md` (`@../AGENTS.md` and `@../.agents/rules/kru.md`).
2. **Already migrated repo (stamp in `.agents/rules/kru.md`, thin `AGENTS.md`):** update `.agents/rules/kru.md` (and `.agents/skills/verify/SKILL.md` if still setup-owned) in place; leave root `AGENTS.md` untouched.
3. **Legacy repo (stamp or repo notes in `AGENTS.md`, or real files in `.opencode/skills/`):** migrate losslessly regardless of which harness runs setup:
   - Write the derived Kru sheet into `.agents/rules/kru.md`.
   - Move non-Kru repo-authored rules (such as `## Design system` or product conventions) from `AGENTS.md` into `AGENTS.md`, merging into existing content within step 5's human-rule bound.
   - Ensure `AGENTS.md` carries the one-line pointer to `.agents/rules/kru.md`.
   - Replace `AGENTS.md` with the thin `@../AGENTS.md` and `@../.agents/rules/kru.md` imports.
   - Move real skill directories from `.opencode/skills/*` into `.agents/skills/*`.
