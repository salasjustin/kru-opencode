// the mechanized half of the lead contract, as an opencode v2 plugin. most gates
// are upstream's shell scripts run through an adapter — the logic stays where
// upstream edits it, and this file only translates opencode's hook shape into
// the hook json those scripts read on stdin.
//
// two gates have no script left to call: upstream's lead gate and brainstorm
// guard read the session transcript, which opencode does not expose to a hook,
// so the session state they inferred is tracked here instead. the read-only
// bash test both share stays upstream's (hooks/readonly-bash.sh). those two are
// the pieces to hand-mirror when upstream changes require-lead.sh or
// brainstorm-guard.sh (PORTING.md).

import { execFile, execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { homedir } from "node:os"

// <config>/plugin/kru.ts → <config>, which is what the ported prompts spell as
// {KRU_HOME} and what the shell hooks take as their root
const KRU_HOME = dirname(dirname(fileURLToPath(import.meta.url)))
const HOOKS = join(KRU_HOME, "kru", "hooks")
// the store's cross-project root, resolved the way scripts/kru-store.sh does.
// the env var is upstream's name for the store, not this fork's {KRU_HOME}
// placeholder
const STORE = process.env.KRU_HOME || join(homedir(), ".kru")
const LEDGER_DIR = join(STORE, "audit")
// OpenBot runs its bots over ACP with its own instruction files; the lead gate and
// setup nudges are for a human session on the default agent, not for them.
const OPENBOT_SESSION = Boolean(process.env.OPENBOT_AGENT_PROCESS)

const LEAD_MARKER = "You are the engineering lead."
const GATE_MESSAGE =
  "kru: refused — load the lead contract first. Switch to the `kru` agent (tab), or call the skill tool with name `kru-lead`, then take this action again with the same arguments. Every tool stays available, and read-only commands run ungated."
const BRAINSTORM_MESSAGE =
  "kru: /kru/brainstorm writes nothing until the user says go — reads stay open. Keep grilling; the brief is written on their go."
const WRITE_TOOLS = new Set(["edit", "write", "patch", "multiedit", "apply_patch"])
// what upstream counts as the user's go: a turn that opens with it
const GO = /^\s*(go|brief it)([^a-z0-9]|$)/i

type HookResult = { blocked?: string; stdout?: string }
const DISPATCH_TOOLS = new Set(["subagent", "task"])
const seatOf = (args: Json): string => String(args.agent ?? args.subagent_type ?? args.subagentType ?? "")
type Json = Record<string, any>

// every verb has to read, or the gate stands — and anything the test cannot
// run counts as a write, because a miss is a silent ungated build
function readOnlyBash(command: string): boolean {
  if (!command) return false
  try {
    execFileSync("bash", ["-c", '. "$1" && kru_readonly_bash "$2"', "_", join(HOOKS, "readonly-bash.sh"), command], {
      stdio: "ignore",
      timeout: 5_000,
    })
    return true
  } catch {
    return false
  }
}

// the scripts expect a hook payload on stdin and answer the way a
// protocol answers: exit 2 with a reason on stderr is a refusal, stdout is json
// (or context) to hand back.
function runHook(script: string, payload: unknown, cwd: string, args: string[] = [KRU_HOME]): HookResult {
  const path = join(HOOKS, script)
  if (!existsSync(path)) return {}
  try {
    const stdout = execFileSync("bash", [path, ...args], {
      input: JSON.stringify(payload),
      encoding: "utf8",
      timeout: 10_000,
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
    })
    return { stdout: stdout.trim() || undefined }
  } catch (err: any) {
    if (err?.status === 2) return { blocked: String(err.stderr ?? "").trim() || "kru: refused" }
    return {} // fail open: a gate that misfires costs more than one that lets through
  }
}

// store-sync clones and pushes, so it never holds a tool call up
function runHookAsync(script: string, payload: unknown, cwd: string, args: string[]): Promise<string> {
  const path = join(HOOKS, script)
  if (!existsSync(path)) return Promise.resolve("")
  return new Promise((resolve) => {
    const child = execFile("bash", [path, ...args], { cwd, timeout: 60_000, encoding: "utf8" }, (_err, stdout) =>
      resolve(String(stdout ?? "").trim()),
    )
    child.stdin?.end(JSON.stringify(payload))
  })
}

const json = (s?: string): any => {
  if (!s) return undefined
  try {
    return JSON.parse(s)
  } catch {
    return undefined
  }
}

const ledgerPath = (sessionID: string) => join(LEDGER_DIR, `${sessionID}.jsonl`)

function ledgerCount(sessionID: string): number {
  const path = ledgerPath(sessionID)
  if (!existsSync(path)) return 0
  try {
    return readFileSync(path, "utf8").split("\n").filter(Boolean).length
  } catch {
    return 0
  }
}

const systemText = (system: unknown[]): string =>
  (system ?? [])
    .map((p: any) => (typeof p === "string" ? p : String(p?.text ?? "")))
    .join("\n")

const promptText = (prompt: any): string =>
  typeof prompt?.text === "string"
    ? prompt.text
    : Array.isArray(prompt?.parts)
      ? prompt.parts
          .filter((p: any) => p?.type === "text")
          .map((p: any) => String(p.text ?? ""))
          .join("\n")
      : ""

function appendToResult(result: any, suffix: string): void {
  if (!result || typeof result !== "object") return
  if (typeof result.output === "string") {
    result.output = result.output + suffix
    return
  }
  if (typeof result.content === "string") {
    result.content = result.content + suffix
    return
  }
  if (Array.isArray(result.content)) {
    result.content.push({ type: "text", text: suffix })
    return
  }
  result.output = suffix
}

export default {
  id: "kru",
  async setup(ctx: any) {
    const directory: string = ctx?.location?.directory ?? process.cwd()
    // session state, not durable: a session either carries the contract or it does
    // not, and the answer dies with the session
    const lead = new Set<string>()
    const gated = new Set<string>()
    const brainstorming = new Set<string>()
    const synced = new Set<string>()
    // a seat whose return already went back once without the pass line
    const unstated = new Set<string>()
    // a dispatched seat runs in a child session; every gate here is the lead's,
    // and the hooks see a subagent under its parent's session id
    const children = new Map<string, boolean>()

    const markLead = (sessionID?: string) => {
      if (sessionID) lead.add(sessionID)
    }

    async function isChild(sessionID: string, agent?: string): Promise<boolean> {
      if (agent && (agent.includes("/") || agent === "explore" || agent === "plan")) return true
      if (children.has(sessionID)) return children.get(sessionID)!
      let child = true // fail open: an unknown session is never gated
      try {
        const res: any = await ctx.session.get({ sessionID })
        child = Boolean(res?.parentID ?? res?.data?.parentID)
      } catch {}
      children.set(sessionID, child)
      return child
    }

    const log = (message: string) => {
      try {
        console.error(`[kru] ${message}`)
      } catch {}
    }

    // a repo that never ran /kru/setup gets the reminder once per session's context
    let setupNudge: string | undefined | null = null
    const nudge = () => {
      if (setupNudge === null)
        setupNudge = json(runHook("setup-nudge.sh", { cwd: directory }, directory).stdout)?.hookSpecificOutput?.additionalContext
      return setupNudge
    }

    // upstream's SessionStart reminder to load the entry contract before the first
    // tool call, which makes the lead gate below rarely needed. opencode exposes no
    // SessionStart output channel, so it rides the system prompt once per session.
    let leadFirst: string | undefined | null = null
    const firstNudge = () => {
      if (leadFirst === null)
        leadFirst = json(runHook("lead-first.sh", { cwd: directory }, directory).stdout)?.hookSpecificOutput?.additionalContext
      return leadFirst
    }

    const storeSync = async (mode: "start" | "stop", sessionID: string) => {
      const out = await runHookAsync("store-sync.sh", { session_id: sessionID, cwd: directory }, directory, [mode, KRU_HOME])
      for (const line of out.split("\n")) {
        const msg = json(line)?.systemMessage
        if (msg) log(msg)
      }
    }

    // the kru primary agent carries the contract as its system prompt; anything
    // else has to load the skill. this is also where the audit nudge lands,
    // since opencode has no blocking stop hook to refuse the turn's end.
    await ctx.session.hook("context", async (event: any) => {
      const joined = systemText(event.system)
      if (joined.includes(LEAD_MARKER)) markLead(event.sessionID)
      if (!event.sessionID || (await isChild(event.sessionID, event.agent))) return
      if (!synced.has(event.sessionID)) {
        synced.add(event.sessionID)
        await storeSync("start", event.sessionID)
      }
      if (!OPENBOT_SESSION) {
        const first = firstNudge()
        if (first) event.system.push({ type: "text", text: first })
        const setup = nudge()
        if (setup) event.system.push({ type: "text", text: setup })
      }
      const n = ledgerCount(event.sessionID)
      if (!n || process.env.KRU_NO_AUDIT) return
      event.system.push({
        type: "text",
        text: [
          `kru dispatch audit pending: ${n} team-seat dispatch(es) this session, logged at ${ledgerPath(event.sessionID)}.`,
          `Before this turn ends, dispatch the \`kru/dispatch-auditor\` subagent once with the prompt:`,
          `"Audit the dispatch ledger at ${ledgerPath(event.sessionID)}. Lead contract (for exact wording only): ${join(KRU_HOME, "agent", "kru.md")}, Step 3."`,
          `It files its own learnings and deletes the ledger. Relay its one-line return only when it names something the user must act on.`,
        ].join(" "),
      })
    })

    // /kru/brainstorm locks writes until the user's go; /kru/brief is a go
    await ctx.session.hook("prompt", async (event: any) => {
      const text = promptText(event.prompt)
      const skills = Array.isArray(event.prompt?.skills) ? event.prompt.skills : []
      if (/^\s*\/kru\/brainstorm\b/.test(text) || skills.some((s: any) => String(s).includes("brainstorm")))
        brainstorming.add(event.sessionID)
      if (brainstorming.has(event.sessionID) && GO.test(text)) brainstorming.delete(event.sessionID)
    })

    await ctx.tool.hook("execute.before", async (event: any) => {
      const tool = String(event.tool ?? "")
      const args = (event.input && typeof event.input === "object" ? event.input : {}) as Json

      // the load itself is a skill call — gating it would close the only door out
      if (tool === "skill") {
        if (typeof args.name === "string" && args.name === "kru-lead") markLead(event.sessionID)
        return
      }

      if (DISPATCH_TOOLS.has(tool)) {
        const seat = seatOf(args)
        if (seat.startsWith("kru/")) {
          const { blocked, stdout } = runHook(
            "check-handoff.sh",
            {
              tool_name: "Task",
              tool_input: { subagent_type: seat, prompt: args.prompt ?? "", description: args.description ?? "" },
              session_id: event.sessionID,
              cwd: directory,
            },
            directory,
          )
          if (blocked) throw new Error(blocked)
          // the gate supplies what a brief lacks (the learnings channel, a report
          // path) by rewriting the prompt rather than refusing over it
          const prompt = json(stdout)?.hookSpecificOutput?.updatedInput?.prompt
          if (typeof prompt === "string") event.input.prompt = prompt
        }
      }

      const writes = WRITE_TOOLS.has(tool) || tool === "bash"
      const reads = () => tool === "bash" && readOnlyBash(String(args.command ?? ""))

      if (brainstorming.has(event.sessionID) && writes && !reads()) throw new Error(BRAINSTORM_MESSAGE)

      // --- the lead gate -----------------------------------------------------
      if (OPENBOT_SESSION) return
      if (process.env.KRU_NO_LEAD_GATE) return
      if (existsSync(join(STORE, "lead-gate", "off"))) return
      if (!event.sessionID || lead.has(event.sessionID)) return
      if (["todowrite", "todoread", "question", "read", "grep", "glob", "list", "webfetch", "websearch"].includes(tool)) return
      if (reads()) return
      if (gated.has(event.sessionID)) return // fires once per session
      if (await isChild(event.sessionID, event.agent)) return

      gated.add(event.sessionID)
      throw new Error(GATE_MESSAGE)
    })

    await ctx.tool.hook("execute.after", async (event: any) => {
      const tool = String(event.tool ?? "")
      if (!DISPATCH_TOOLS.has(tool)) return
      const args = (event.input && typeof event.input === "object" ? event.input : {}) as Json
      const seat = seatOf(args)
      if (!seat.startsWith("kru/")) return
      const base = { session_id: event.sessionID, cwd: directory }
      runHook(
        "log-dispatch.sh",
        {
          ...base,
          tool_name: "Task",
          tool_input: { subagent_type: seat, prompt: args.prompt ?? "", description: args.description ?? "" },
        },
        directory,
      )
      const result = event.result ?? {}
      const outputText =
        typeof result.output === "string"
          ? result.output
          : typeof result.content === "string"
            ? result.content
            : Array.isArray(result.content)
              ? result.content
                  .filter((p: any) => p?.type === "text")
                  .map((p: any) => String(p.text ?? ""))
                  .join("\n")
              : ""
      // upstream checks the return at subagentstop and keeps the seat running
      // once to state its pass. opencode's execute.after hook inspects the
      // tool call's returned payload and cannot hold the seat open, so the ask
      // goes to the lead on the result, and a second miss from the same seat
      // is what reaches the ledger.
      const ret = { ...base, agent_type: seat, last_assistant_message: outputText }
      const key = `${event.sessionID}:${seat}`
      const missing = json(runHook("log-return.sh", { ...ret, stop_hook_active: false }, directory).stdout)?.decision === "block"
      if (!missing) {
        unstated.delete(key)
        return
      }
      if (unstated.has(key)) {
        runHook("log-return.sh", { ...ret, stop_hook_active: true }, directory)
        unstated.delete(key)
        return
      }
      unstated.add(key)
      if (event.status === "completed") {
        const resumeHint =
          tool === "task"
            ? "a `task` call with the seat's returned `task_id`"
            : "a `subagent` call with the seat's returned `sessionID`"
        appendToResult(
          event.result,
          `\n\nkru: ${seat} carries \`## The return pass\` and this return states no \`Return pass:\` line — the slice arrives unread as a whole. Ask that seat for the pass (${resumeHint}) before routing on this return.`,
        )
      }
    })

    const controller = new AbortController()
    void (async () => {
      try {
        for await (const event of ctx.event.subscribe({ signal: controller.signal })) {
          const type = String((event as any)?.type ?? "")
          const data = (event as any)?.data ?? (event as any)?.properties ?? {}
          if (type === "session.created") {
            const childID = data.id ?? data.sessionID
            if (childID && data.parentID) children.set(String(childID), true)
            continue
          }
          if (type !== "session.idle" && type !== "session.execution.succeeded" && type !== "session.execution.failed") continue
          const sessionID = data.sessionID ?? (event as any)?.sessionID
          if (!sessionID || (await isChild(String(sessionID)))) continue
          await storeSync("stop", String(sessionID))
          const n = ledgerCount(String(sessionID))
          if (n && !process.env.KRU_NO_AUDIT) log(`dispatch audit pending: ${n} dispatch(es)`)
        }
      } catch {}
    })()
    return () => controller.abort()
  },
}
