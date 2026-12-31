# Models — one per seat, through the Vercel AI Gateway

Upstream pins its seats to Claude models because that is what its harness sells. This fork is
gateway-native: each seat runs on the model its *work* is worth, and the map lives in exactly one
place — `scripts/port.mjs` → `ZEN` and `SEATS`. Nothing else in the tree names a model id:
`ROSTER.md` → *Model tiers* points here, and every seat's frontmatter is generated. Edit there, run
`node scripts/port.mjs && node bin/kru-oc.mjs sync`, and every seat's frontmatter follows.

The tiers were re-derived on 2026-12-31 from published benchmarks and Token Pass prices: pick the
best capability per dollar first, then spend the premium model only where the volume is small and
its lead is real.

## The tiers

| tier | model | seats |
|---|---|---|
| **judgment** | `vercel/moonshotai/kimi-k3.1-pro` | the lead (primary), `planner`, `code-reviewer`, `architecture-reviewer`, `ux-auditor`, `ux-designer`, `conversion-copywriter` |
| **ui** | `vercel/deepseek/deepseek-v4.1-flash-1214` | `react-ui-builder`, `svelte-ui-builder`, `web-components-builder`, `hono-ui-builder`, `motion-designer`, `ui-designer`, `graphic-designer`, `brand-designer` |
| **coding** | `vercel/deepseek/deepseek-v4.1-flash-1214` | the remaining 28 seats — frameworks, APIs, data, auth, payments, integrations, platform, tooling, tests |
| **vision** | `vercel/moonshotai/kimi-k3.1-pro` | `visual-reviewer`, `accessibility-reviewer` |
| **mechanical** | `vercel/deepseek/deepseek-v4.1-flash-1214` | `dispatch-auditor` |

37 of 45 subagents (ui + coding + mechanical) run on `deepseek/deepseek-v4.1-flash-1214`; 8
(judgment + vision) run on `moonshotai/kimi-k3.1-pro`, plus the `kru` lead on Kimi.
`zai/glm-5.4` and `zai/glm-5.3-flash` are still on the gateway and one line away in `ZEN`/`SEATS`,
but no tier uses them (see *Why not GLM*).

## Prices and value (Token Pass, per 1M tokens)

| Model | Input | Cached input | Output | Blended 3:1 | AA Index | AA pts / blended $ |
|---|---|---|---|---|---|---|
| **Kimi K3.1 Pro** | $2.00 | $0.20 | $10.00 | $4.00 | **43** | 10.8 |
| **GLM-5.4** | $1.20 | $0.22 | $4.00 | $1.90 | 37.2 | 19.6 |
| **GLM-5.3-Flash** | $0.15 | $0.03 | $0.50 | $0.2375 | 25.9 | 109.1 |
| **DeepSeek V4.1 Flash 1214** | $0.15 | **$0.003** | $0.60 | **$0.2625** | 40 | **152.4** |

DeepSeek is 13x cheaper than Kimi on input, 17x on output and 66x on cached input, for 93% of
Kimi's AA Intelligence Index and the top score of the four on the web/coding/agent boards below.
On independent per-task cost Vals reports $0.68 per Terminal-Bench 4.1 task for DeepSeek against
$4.57 for Kimi, $4.86 for GLM-5.4 and $1.22 for GLM-5.3-Flash — DeepSeek returns ~2.2x the benchmark
points per dollar of the next best (66 vs 31 pts/$ on GLM-5.3-Flash). BenchLeader's agentic coding
session is $0.023 on DeepSeek against $0.102 on GLM-5.4.

## Bench evidence (checked 2026-12-31)

Mixed independent and vendor runs; compare within a row, not across harnesses.

| Benchmark | Kimi K3.1 Pro | DeepSeek V4.1 Flash 1214 | GLM-5.4 | GLM-5.3-Flash |
|---|---|---|---|---|
| AA Intelligence Index v5.1 (max) | **43** | 39.6–40 | 37.2 | 25.9 |
| Terminal-Bench 4.1 — Vals, mini-SWE-agent | **64.1%** (#6/50) | 44.95% | 39.9% | 37.4% |
| Terminal-Bench 4.1 — AA (max) | **69.2%** | 55.6% | 46.5% | 32.8% |
| Terminal-Bench 4.1 — vendor (max) | 68.2% | **61.1%** | 44.2% (TB 4.0 board) | — |
| Terminal-Bench 4.1 — cost / test (Vals) | $4.57 | **$0.68** | $4.86 | $1.22 |
| LMArena WebDev (max) | 1682 | **1696** | 1693 | 1612 |
| Vibe Code Bench v1.1.1 — Vals, OpenHands | 71.5% | **72.9%** | 64.1% | — |
| AutomationBench-AA v1.5 | 73.3% | **75.8%** | 57.6% | 48.8% (v1.0.6) |
| MMMU-Pro (max, no tools) | **84.1%** (AA 83.9) | ~80.6% (est.) | 79.4% | — |

Sources: Artificial Analysis model pages/leaderboards (intelligence index, Terminal-Bench 4.1,
AutomationBench, MMMU-Pro); Vals AI leaderboards (`vals.ai/benchmarks/terminal-bench-4-1`,
`vals.ai/models/kimi_kimi-k3.1-pro`, `.../deepseek_deepseek-v4.1-flash-1214`,
`.../zai_glm-5.4`, `.../zai_glm-5.3-flash`); LMArena WebDev leaderboard (Dec 23, 2026 snapshot);
Hugging Face model cards for DeepSeek-V4.1-Flash-1214 and Kimi-K3.1-Pro; Token Pass price table
supplied 2026-12-31. Where a vendor table and an independent run disagree on the same name (e.g.
Terminal-Bench 4.1), both rows are kept rather than averaged.

## Why each tier is where it is

**Judgment — Kimi K3.1 Pro for the 6 seats that decide, plus the lead.** It leads the four on the
AA Intelligence Index (43), Terminal-Bench 4.1 on both Vals (64.1%) and Artificial Analysis
(69.2%), AutomationBench-AA (73.3%) and MMMU-Pro (84.1%). A judgment call that is wrong costs a
whole build, and these seats run once per turn — 7 of the ~45 Kru agents — so the premium is the
smallest slice of the bill and buys the largest lead (19–24 pts on Terminal-Bench over DeepSeek,
10% on the index). The trade is speed: Kimi streams ~39–36 tok/s at max effort against DeepSeek's
~225 tok/s.

**UI and coding — DeepSeek V4.1 Flash 1214 wins the boards that match the builders and the bill.**
It tops the four on LMArena WebDev (1696), Vibe Code Bench (72.9% vs Kimi 71.5%, GLM-5.4 64.1%),
LiveBench coding (67.3%) and AutomationBench-AA (75.8%), and is at or near the top on FrontierCode
(28.4 vs GLM 28.2, Kimi 25.5). On Terminal-Bench its vendor score is 61.1% (Vals 44.95%, AA 55.6%)
against Kimi's 68.2/64.1/69.2 — the one board where Kimi is clearly ahead — but DeepSeek is 13–17x
cheaper on tokens and 66x on cached input, which is what multi-turn agents burn. 36 of 45 seats are
builders dispatched repeatedly: the value tier carries the volume.

**Vision — Kimi K3.1 Pro for the 2 seats that read screenshots.** `visual-reviewer` and
`accessibility-reviewer` judge rendered pixels; Kimi leads the four on MMMU-Pro (83.9 AA / 84.1
vendor) and CharXiv (89.0 no tools / 93.4 with tools). Only two low-volume seats, so the premium
is bounded.

**Mechanical — `dispatch-auditor` at DeepSeek V4.1 Flash 1214.** Earlier I had GLM-5.3-Flash here
for speed. On Token Pass it is not cheaper in any way that matters ($0.15/$0.50 vs DeepSeek's
$0.15/$0.60; cached input $0.03 vs **$0.003** — 10x worse where a repeated ledger rubric lives), and it
scores 25.9 against DeepSeek's 40 on the AA index. DeepSeek is the better bang per buck even for a
fixed-rubric ledger reader.

### Why not GLM

GLM-5.4 has no tier: it trails Kimi and DeepSeek on the agentic/coding boards that match these
seats (AA index 37.2 vs 43/40; Terminal-Bench 39.9–46.5 vs 64–69/45–61; Vibe Code 64.1 vs 72.9;
LMArena WebDev 1693 vs 1696), and on Token Pass it costs 8x DeepSeek on input and 6.7x on output.
Its wins are knowledge-heavy (AA-Omniscience 17 vs DeepSeek ~1, GPQA Diamond 90.5, GDP.pdf 42.8%)
and hard-math (CritPt 52.0), at $9.25 per AA intelligence task against DeepSeek's $1.17. If a seat
ever needs deep static knowledge rather than agentic execution, move it to `vercel/zai/glm-5.4`
in `SEATS`. GLM-5.3-Flash is also out: at the same token price as DeepSeek it gives up 14 AA index
points and a 10x cache rate.

## Temperature

Only where it earns the line: `0.1` on the review seats (`code-reviewer`,
`architecture-reviewer`, `ux-auditor`, `visual-reviewer`, `accessibility-reviewer`). Every other
seat takes the provider default — a builder writing prose, copy or a component is worse at 0.
`dispatch-auditor` carries no explicit temperature.

## Retiering

```js
// scripts/port.mjs
const ZEN = {
  judgment: "vercel/moonshotai/kimi-k3.1-pro",
  ui: "vercel/deepseek/deepseek-v4.1-flash-1214",
  coding: "vercel/deepseek/deepseek-v4.1-flash-1214",
  vision: "vercel/moonshotai/kimi-k3.1-pro",
  mechanical: "vercel/deepseek/deepseek-v4.1-flash-1214",
}
```

Change a tier's model and every seat in it moves. Move one seat between tiers by editing `SEATS`; a
seat absent from `SEATS` gets `coding`, which is why adding a builder upstream needs no model decision
here.

Two things worth knowing before a retier:

- **The cheap tier is where the volume is.** 37 of 45 seats are DeepSeek, and a build dispatches them
  repeatedly. A change to `coding` or `ui` moves the bill far more than `judgment`, which runs once
  per turn.
- **A model id that no longer exists fails at dispatch, not at install.** Nothing in the port validates
  against the catalog; `opencode models` is the check. The ids above were checked against this
  server's catalog on 2026-12-31 as `vercel/moonshotai/kimi-k3.1-pro` and
  `vercel/deepseek/deepseek-v4.1-flash-1214`.
