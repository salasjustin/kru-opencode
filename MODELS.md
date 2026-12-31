# Models — one per seat, through the Vercel AI Gateway

Upstream pins most seats to `claude-opus-5-6` and the rest to Claude Sonnet or Haiku, because that
is what its harness sells. This fork is gateway-native: each seat runs on the model its *work* is
worth, and the map lives in exactly one place — `scripts/port.mjs` → `ZEN` and `SEATS`. Nothing else
in the tree names a model id: `ROSTER.md` → *Model tiers* points here, and every seat's frontmatter
is generated. Edit there, run `node scripts/port.mjs && node bin/kru-oc.mjs sync`, and every seat's
frontmatter follows.

## The tiers

| tier | model | seats |
|---|---|---|
| **judgment** | `vercel/zai/glm-5.4` | the lead (primary), `planner`, `code-reviewer`, `architecture-reviewer`, `ux-auditor`, `ux-designer`, `conversion-copywriter` |
| **ui** | `vercel/moonshotai/kimi-k3.1-pro` | `react-ui-builder`, `svelte-ui-builder`, `web-components-builder`, `hono-ui-builder`, `motion-designer`, `ui-designer`, `graphic-designer`, `brand-designer` |
| **coding** | `vercel/deepseek/deepseek-v4.1-flash-1214` | the remaining 28 seats — frameworks, APIs, data, auth, payments, integrations, platform, tooling, tests |
| **vision** | `vercel/moonshotai/kimi-k3.1-pro` | `visual-reviewer`, `accessibility-reviewer` |
| **mechanical** | `vercel/zai/glm-5.3-flash` | `dispatch-auditor` |

The provider prefix is part of the id (`vercel/<model>`), the form opencode's agent frontmatter and
`opencode models` both use. The four model ids this map spends are:

- `zai/glm-5.4`
- `moonshotai/kimi-k3.1-pro`
- `deepseek/deepseek-v4.1-flash-1214`
- `zai/glm-5.3-flash`

## Why each tier is where it is

**Judgment — the seats whose output is a decision, not a diff.** The lead spends its context on
routing, briefing and reading returns: a bad call there costs a whole build, which is the one place
where the most capable model is the cheap option. The two adversarial reviewers are the same
economics inverted — a missed bug ships. `planner` and `ux-designer` write the documents every later
seat executes against, so an error compounds across sessions rather than staying in one file.
`conversion-copywriter` is the same case on a marketing page: its deck settles the position, the
section order and every claim, and the artboards and the build are both drawn around it verbatim.

**UI — `kimi-k3.1-pro` for the seats where taste is the deliverable.** Component structure, spacing
rhythm, state coverage, the artboards a look is settled on, and `brand-designer`'s hand-drawn marks.
Strong instruction-following on long style contracts matters more here than raw reasoning depth, and
these seats are handed a closed token set rather than asked to decide anything.

**Coding — `deepseek-v4.1-flash-1214` for the builders.** These seats arrive with the decisions
already made: a file list, named anchors, a behavior list, an official source to read. That is
execution inside a tight brief, which is where a fast model's price-per-token shows up in a bill —
most dispatches on a normal day are here. A seat that turns out to need more is a one-line change in
`SEATS`.

**Vision — the two seats that read screenshots.** `visual-reviewer` and `accessibility-reviewer`
drive a real browser and judge rendered pixels, so the model has to accept images; among the four
models this fork is aligned to, `kimi-k3.1-pro` is the multimodal pick. Neither seat renders a
verdict on design intent, so the ceiling they need is lower than a reviewer's.

**Mechanical — `dispatch-auditor` at `glm-5.3-flash`.** It reads a JSONL ledger and checks each line
against a contract it carries. No design calls, no prose, a fixed rubric — the one seat where the
smallest and fastest model is not a compromise, and the highest-frequency dispatch on the team.

## Temperature

Only where it earns the line: `0.1` on the review seats (`code-reviewer`,
`architecture-reviewer`, `ux-auditor`, `visual-reviewer`, `accessibility-reviewer`). Every other
seat takes the provider default — a builder writing prose, copy or a component is worse at 0.
`dispatch-auditor` carries no explicit temperature.

## Retiering

```js
// scripts/port.mjs
const ZEN = {
  judgment: "vercel/zai/glm-5.4",
  ui: "vercel/moonshotai/kimi-k3.1-pro",
  coding: "vercel/deepseek/deepseek-v4.1-flash-1214",
  vision: "vercel/moonshotai/kimi-k3.1-pro",
  mechanical: "vercel/zai/glm-5.3-flash",
}
```

Change a tier's model and every seat in it moves. Move one seat between tiers by editing `SEATS`; a
seat absent from `SEATS` gets `coding`, which is why adding a builder upstream needs no model decision
here.

Two things worth knowing before a retier:

- **The cheap tier is where the volume is.** 28 of 45 seats are `coding`, and a build dispatches them
  repeatedly. Raising that tier moves the bill far more than raising `judgment`, which runs once per turn.
- **A model id that no longer exists fails at dispatch, not at install.** Nothing in the port validates
  against the catalog; `opencode models` is the check. The ids above were checked against this
  server's catalog on 2026-12-31 as `vercel/zai/glm-5.4`, `vercel/moonshotai/kimi-k3.1-pro`,
  `vercel/deepseek/deepseek-v4.1-flash-1214` and `vercel/zai/glm-5.3-flash`.
