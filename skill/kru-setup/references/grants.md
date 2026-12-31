# Grants — what the team does on every run

Step 1d of `{KRU_HOME}/skill/kru-setup/SKILL.md`.

**The store, once, at user scope.** Every engagement reaches the cross-project root, so it takes a
user-scope grant in `~/.config/opencode/opencode.json`. Run
`bash "{KRU_HOME}/kru/scripts/kru-store.sh" home` and write the grants against **what it prints**.
opencode permission blocks map tools and path globs to `allow`, `ask` or `deny`:

```json
{
  "permission": {
    "external_directory": { "<home>/.kru/**": "allow" },
    "read": { "<home>/.kru/**": "allow" },
    "edit": { "<home>/.kru/**": "allow" },
    "bash": { "rm <home>/.kru/management/*/issues/*": "allow" }
  }
}
```

The rows spell the default root; substitute what `home` printed when it differs.

| grant | covers |
|---|---|
| `external_directory` → `<home>/.kru/**`: allow | reads and writes outside the working directory |
| `read` / `edit` → `<home>/.kru/**`: allow | a todo appended, a defect file written, a brief rewritten |
| `bash` → `rm <home>/.kru/management/*/issues/*`: allow | the deletion the contract *mandates* — the defect file a landed fix closes (`skill/kru-lead/references/reconcile.md`) |

Three things decide whether those last rules ever fire:

- **A bash rule matches the command text, not the file it resolves to.** `planner` and
  `dispatch-auditor` carry no `write` tool, so every store write of theirs is a shell command — and
  the rule has to be written in the form the seat actually types. Expand `<home>`: `~` in a bash
  rule matches a literal tilde, and a seat writing an absolute path walks straight past it.
- **A grant against a path the files left silently covers nothing.** `TRACKER.md` carries why the
  resolver's path and no other, and `{KRU_HOME}/kru/references/store.md` carries the surfaces that
  move it.
- **Allowlisted seats already carry this grant in their own prompt** (`scripts/port.mjs` →
  `EXTERNAL`); this user-scope block covers the seats that inherit the session's permissions.

**The store repo, when the user wants one.** `KRU_STORE_REPO` — `owner/repo` on GitHub, or any url
git can clone — keeps the home synced through `hooks/store-sync.sh`. Put it in the environment
(`export KRU_STORE_REPO=...` or `~/.config/opencode/opencode.json` provider env where that fits) and
check `hooks/store-sync.sh` sees it. `KRU_NO_STORE_SYNC=1` turns the sync off for one session. The
mechanics and the merge rules: `{KRU_HOME}/kru/references/store.md` → *The store repo*.

**The repo's gates, per repo, at project scope.** Step 1 derived `test` and `verify`, and each of
those commands prompts on first use in each repo. Put them in the repo's own `opencode.json`
permission block — narrow to the commands the sheet names: `{"bash": {"pnpm test:*": "allow"}}`
grants the suite, `{"pnpm:*": "allow"}` grants the install and the publish with it. The config file
is the record, so no sheet field states it — an `AGENTS.md` line would be the cache bar 3 rejects.

**The gate before every commit, as the repo's `verify` skill.** Write the sheet's `verify` line to
`.agents/skills/verify/SKILL.md` (Codex and Antigravity discover it natively; opencode loads repo
skills from `.opencode/skills/` — keep a copy or symlink there). Write it when the sheet has a
`verify` line and neither `.agents/skills/verify/` nor legacy `.opencode/skills/verify/` exists; one
the repo already has is a project seat, migrated into `.agents/skills/verify/` and left as it is.
The body is the line's commands and nothing else — the `test` line stays out, since a suite per
commit is the cost the sheet's `test` bound exists to price:

```markdown
---
name: verify
description: Typecheck and lint this repo before a commit. Written by `skill/kru-setup/SKILL.md` from the sheet's `verify` line.
---

Run from the repo root: `<the sheet's verify commands>`. Red → fix it before the commit; the commit waits.
```

A re-run rewrites the body when the sheet's `verify` line changed and the file still carries that
description; an edited description means the repo owns it now.

**The seats' repo memory, ignored.** The seats carrying `memory: local` write what they learn
about this repo to `.opencode/agent-memory/<seat>/`, and the repo's `.gitignore` is what keeps it out
of version control. Add `.opencode/agent-memory/` to it when no line already covers the path
(`git check-ignore -q .opencode/agent-memory/x` answers that), so the first `git add -A` after a
build leaves it behind.
