#!/bin/bash
# the port transforms in scripts/port.mjs against an upstream-shaped tree and ROSTER.md.
# a temp copy of this tree keeps the real checkout and ROSTER.md untouched.
# run: bash scripts/port.test.sh
set -u
here=$(cd "$(dirname "$0")" && pwd)
repo=$(dirname "$here")
command -v node >/dev/null 2>&1 || { echo "port.test: node is required" >&2; exit 1; }

sandbox=$(cd "$(mktemp -d)" && pwd -P)
trap 'rm -rf "$sandbox"' EXIT
tar -C "$repo" --exclude=.git --exclude=node_modules -cf - . | tar -xf - -C "$sandbox"

cat > "$sandbox/ROSTER.md" <<'ROSTER'
# Roster

The lead loads `skills/seo-review`, another plugin's `skills/lead` or `skills/designer`, and `skills/typescript/`.

## Model tiers
Every seat names `claude-opus-5-6`, `claude-sonnet-5-6`, `effort:` and `experimental.cacheTtl`; the upstream harness picks the rest.

A second paragraph names `claude-haiku-5-5` and `inherit`.

## Reused, not owned
- **`eval-review`** (`skills/eval-review/`) — dropped skill row.
- **`claude-code-delegation`** (`skills/claude-code-delegation/`) — dropped
  skill row with a continuation.
- **`reflect`** (`skills/reflect/`) — kept row.
- **`update`** (`skills/update/`) — sweeps `claude.md` and `claude plugin validate`.
ROSTER

printf 'upstream guide\n' > "$sandbox/skill/kru-update/claude.md"
mkdir -p "$sandbox/skill/kru-typescript/references"
cat > "$sandbox/skill/kru-typescript/references/design-fixture.md" <<'FIXTURE'
**Claude Design** handles the draft. Claude Design's command exists. Claude Design panel is upstream.
A bundled opencode `design` skill (designer loads) and claude's bundled canvas surface, which opencode cannot reach.
FIXTURE

node "$sandbox/scripts/port.mjs" --quiet || { echo "FAIL: port.mjs exited non-zero"; exit 1; }

pass=0 fail=0
check() {
  local name=$1; shift
  if "$@"; then pass=$((pass + 1)); else fail=$((fail + 1)); printf 'FAIL: %s\n' "$name"; fi
}
# grep exits 2 on error; only a clean no-match (1) passes a negative check
not() {
  local rc
  "$@" >/dev/null 2>&1; rc=$?
  [ "$rc" -eq 1 ]
}

check "bare skill path gains skill/ prefix" grep -qF 'loads `skill/kru-seo-review`' "$sandbox/ROSTER.md"
check "every bare skill path gains skill/ prefix" grep -qF 'another plugin'\''s `skill/kru-lead` or `skill/kru-designer`' "$sandbox/ROSTER.md"
check "trailing-slash skill path stays skill/kru-<name>/" grep -qF '`skill/kru-typescript/`' "$sandbox/ROSTER.md"
check "Model tiers heading is kept" grep -qxF '## Model tiers' "$sandbox/ROSTER.md"
check "Model tiers keeps the fork's opening paragraph" grep -qF 'Every seat names its own model: the work decides the tier, not the session. The map is `scripts/port.mjs` → `ZEN` + `SEATS`, and **`MODELS.md`** carries the five tiers, what each costs and why each seat sits where it does. A seat absent from `SEATS` runs the `coding` tier, so a new builder needs no model decision. The lead is pinned like any other seat.' "$sandbox/ROSTER.md"
check "Model tiers keeps the fork's retier paragraph" grep -qF 'Retier in that one place, then `node scripts/port.mjs && node bin/kru-oc.mjs sync` — every seat'\''s frontmatter follows. A `model:` edited by hand in `agent/kru/<seat>.md` is overwritten by the next port.' "$sandbox/ROSTER.md"
check "Model tiers keeps the fork's temperature paragraph" grep -qF 'Temperature rides the same map: `0.1` on the review seats, the provider default everywhere else.' "$sandbox/ROSTER.md"
for token in 'claude-opus-5-6' 'claude-sonnet-5-6' 'claude-haiku-5-5' 'experimental.cacheTtl' 'effort:' 'inherit'; do
  check "Model tiers drops upstream's $token" not grep -qF "$token" "$sandbox/ROSTER.md"
done
check "update row keeps the fork's scope" grep -qF '`/kru/update [opencode|vendored|libs]`' "$sandbox/ROSTER.md"
check "update row drops upstream's claude command" not grep -qF 'claude plugin validate' "$sandbox/ROSTER.md"
check "update row drops upstream's claude guide" not grep -qF 'claude.md' "$sandbox/ROSTER.md"
check "DROP removes a dropped skill's row marker" not grep -qF '**`eval-review`**' "$sandbox/ROSTER.md"
check "DROP removes a dropped skill's row tail" not grep -qF 'dropped skill row.' "$sandbox/ROSTER.md"
check "DROP removes a dropped skill's wrapped row marker" not grep -qF '**`claude-code-delegation`**' "$sandbox/ROSTER.md"
check "DROP removes a dropped skill's wrapped row" not grep -qF 'skill row with a continuation.' "$sandbox/ROSTER.md"
check "DROP removes the upstream claude update guide" bash -c 'test ! -e "$1/skill/kru-update/claude.md"' _ "$sandbox"
check "DROP keeps a present skill's row" grep -qF '**`reflect`**' "$sandbox/ROSTER.md"
check "design canvas rewrites to the draft" grep -qF '**the design draft** handles the draft.' "$sandbox/skill/kru-typescript/references/design-fixture.md"
check "design canvas possessive rewrites to the draft" grep -qF 'the design draft'\''s command exists.' "$sandbox/skill/kru-typescript/references/design-fixture.md"
check "design canvas word rewrites to the design turn" grep -qF 'the design turn panel is upstream.' "$sandbox/skill/kru-typescript/references/design-fixture.md"
check "bundled design skill rewrites to the designer canvas" grep -qF 'designer'\''s canvas (`skill/kru-designer/SKILL.md`)' "$sandbox/skill/kru-typescript/references/design-fixture.md"
check "bundled canvas surface rewrites to the designer canvas" grep -qF 'and the designer'\''s canvas.' "$sandbox/skill/kru-typescript/references/design-fixture.md"
check "port is idempotent on the ported ROSTER" node "$sandbox/scripts/port.mjs" --check

# a Model tiers section at EOF has no following heading to stop the replacement
cat > "$sandbox/ROSTER.md" <<'ROSTER'
# Roster

## Reused, not owned
- **`reflect`** (`skills/reflect/`) — kept row.

## Model tiers
Every seat names `claude-opus-5-6`, `claude-sonnet-5-6`, `effort:` and `experimental.cacheTtl`.

A second paragraph names `claude-haiku-5-5` and `inherit`.
ROSTER
node "$sandbox/scripts/port.mjs" --quiet || { echo "FAIL: port.mjs exited non-zero on EOF layout"; exit 1; }
check "Model tiers is replaced when it ends the file" grep -qF '`scripts/port.mjs` → `ZEN` + `SEATS`' "$sandbox/ROSTER.md"
check "EOF keeps the fork's opening paragraph" grep -qF 'Every seat names its own model: the work decides the tier, not the session.' "$sandbox/ROSTER.md"
check "EOF keeps the fork's retier paragraph" grep -qF 'Retier in that one place, then `node scripts/port.mjs && node bin/kru-oc.mjs sync`' "$sandbox/ROSTER.md"
check "EOF keeps the fork's temperature paragraph" grep -qF 'Temperature rides the same map: `0.1` on the review seats, the provider default everywhere else.' "$sandbox/ROSTER.md"
for token in 'claude-opus-5-6' 'claude-sonnet-5-6' 'claude-haiku-5-5' 'experimental.cacheTtl' 'effort:' 'inherit'; do
  check "EOF Model tiers drops upstream's $token" not grep -qF "$token" "$sandbox/ROSTER.md"
done
check "port is idempotent on the EOF layout" node "$sandbox/scripts/port.mjs" --check

if [ "$fail" -gt 0 ]; then
  printf 'port.test: %d of %d checks failed\n' "$fail" "$((pass + fail))"
  exit 1
fi
printf 'port.test: %d checks passed\n' "$pass"
