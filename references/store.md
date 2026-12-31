# The store — two roots, one resolver

The team writes two kinds of durable state, and they have different lifetimes:

- **Cross-project** — the preference loop (`inbox`, `patterns/`, `refusals`) and the hooks' own
  session bookkeeping (`audit/`, `lead-gate/`). It follows the **user**, across every engagement.
  Two files in `patterns/` are not banked patterns: `patterns/doop-workspaces` and
  `patterns/doop-libraries` are the standing repo → workspace and repo → library-canvas maps the
  `doop` skill reads, and the sweep never reads, moves or empties them.
- **Project** — one project's plan of record: `TODOS.md`, `issues/`, `notes/`, `plan/`
  (`TRACKER.md` owns its layout).

**`scripts/kru-store.sh` resolves both.** It is the single source of truth for where the store sits:

```sh
bash "{KRU_HOME}/kru/scripts/kru-store.sh" path plan/checkout/brief.md
bash "{KRU_HOME}/kru/scripts/kru-store.sh" where      # the line to report, when there is one
```

Ask it for a path; never assemble one. A skill that spells out `~/.kru/management/<slug>/` is a
second source that goes stale the first time the root moves.

## The logical names

`path <name>` takes these. They are the vocabulary the whole team names the store in.

| Cross-project | Project |
|---|---|
| `inbox` · `patterns/<slug>` · `refusals` | `todos` · `issues/<slug>` · `notes/<slug>` |
| `audit/<session>` · `lead-gate/<session>` | `plan` · `plan/<effort>/<file>` · `agent-memory` |

## Where each root lands

| | Cross-project root | Project root |
|---|---|---|
| default | `~/.kru` | `<cross-project root>/management/<project-slug>` |
| `KRU_STORE_REPO` set | `~/.kru`, a checkout of that repo | under it, as the default row |
| `KRU_HOME` set | that path | under it, as the default row |
| `KRU_PROJECT_STORE` set | — | that path |

**`<project-slug>` is the origin repo's name**, falling back to the repo's dir name; a linked
worktree resolves to the **main** repo — a slice dispatched into a worktree writes to the same store
as the session that dispatched it. **`KRU_PROJECT` overrides the slug** for two repos that share a
name or a repo with no origin. opencode has no committed per-project env file, so `KRU_PROJECT` is
exported in the shell (or set in the user's own `opencode.json` provider env where that fits).
`KRU_PROJECT_STORE` pins a whole path instead.

## The store repo

`KRU_STORE_REPO` — `owner/repo` on github, or any url git can clone — makes the cross-project root
a git checkout, so a store can travel between machines. `hooks/store-sync.sh` does the whole sync,
so no skill or seat knows it exists:

- **session start** — clone into the home when it has no `.git` (files hooks already wrote there
  stay), else `pull --rebase --autostash`; then copy `agent-memory` into the working repo's
  `.opencode/agent-memory/`, newer file winning.
- **every turn end** — copy `.opencode/agent-memory/` back into `agent-memory`, then, if the
  checkout is dirty, commit; then push whatever is ahead of the remote, an earlier turn's failed
  push included, with one `pull --rebase` retry on a reject.

A store that arrives without them gets a `.gitignore` for the session-lived dirs (`audit/`,
`lead-gate/`, `tmp/`) and a `.gitattributes` marking `inbox.md`, `refusals.jsonl` and each
`TODOS.md` `merge=kru-lines` — a line merge (`scripts/kru-merge-lines.sh`) the hook registers in
the checkout on every run, so two sessions appending lines both land and a line one side deleted
(a sweep's drain, a todo's closeout) stays deleted. Every failure prints one line and the session
continues; `KRU_NO_STORE_SYNC=1` turns it off.

Keep the repo **private**: anything that can push to it can append inbox lines, and
`/kru/roster learn` is the gate between those and a seat prompt.

## Reporting it

`kru-store.sh where` prints one line when the store is somewhere a reader would not assume — a
non-default home, a synced store repo — and prints nothing when both roots sit at their defaults.
The skills that write to the store carry the step that runs it.
