#!/usr/bin/env node
// Does every Retell endpoint and field Autotakt uses still exist, and is any of
// it deprecated? Answered against Retell's own published API spec, not their
// emails.
//
// WHY: Retell emails deprecation notices to every account, worded so you
// cannot tell whether they apply to you, and most of them do not (the
// 2026-11-23 one was about the Retell connectors Claude Code runs, which
// update themselves). This check turns "read every email" into "act when this
// fails". It runs weekly in GitHub Actions (.github/workflows/retell-api-check.yml)
// and by hand: `npm run check:retell`.
//
// It FAILS (exit 1) on:
//   - an endpoint the code calls that the spec no longer lists (removed or renamed)
//   - an endpoint the code calls that the spec marks deprecated
//   - a deprecated request/response FIELD the code names that is not in
//     KNOWN_DEPRECATED_FIELDS below (a NEW deprecation that touches us)
//   - the spec itself failing to load or parse (the check must not go quiet)
// It WARNS (exit 0) on the known deprecated fields, so they stay visible
// without making every week red.
//
// Zero dependencies on purpose: the workflow runs it without `npm ci`.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SPEC_URL = process.env.RETELL_SPEC_URL || "https://docs.retellai.com/openapi.yaml";
const ROOT = new URL("..", import.meta.url).pathname;
const SCAN_DIRS = ["convex", "scripts"];

// A field check is a grep for the field's NAME, which cannot tell WHICH object
// it sits in: `model` is deprecated on a per-call override and current on the
// LLM itself. So deprecations inside parts of the API Autotakt never sends or
// reads are ignored by schema, each with its reason. If Autotakt starts using
// one of these, take it out of this list.
const UNUSED_SCHEMAS = {
  RetellLlmOverride: "per-call LLM overrides; Autotakt sends none (it pins a version instead)",
  ConversationFlowOverride: "per-call flow overrides; Autotakt sends none",
  ConversationFlow: "conversation-flow agents; Autotakt builds single/multi-prompt LLM agents",
  NodeBase: "conversation-flow nodes; same",
  CohortFilter: "Retell's QA cohorts; not used",
  QaViewFilter: "Retell's QA views; not used",
};

// Deprecated fields in schemas Autotakt DOES use, whose name is too generic for
// a grep to settle. Each needs a reason; add one only after checking the code.
const KNOWN_DEPRECATED_FIELDS = {
  // Multi-prompt LLM states, deprecated by 2026-11-24. Autotakt only READS them
  // (agentRetell.ts shows a multi-prompt agent's states on the agent page,
  // `llm.states ?? []`) and never writes them, so their removal shows an
  // empty list rather than breaking anything.
  states: "read-only on the agent page and tolerant of absence; never written",
};

const VERBS = "get|list|create|update|delete|publish|stop|register|add|search|remove|import|batch|end";

// --- the spec -------------------------------------------------------------

async function loadSpec() {
  const res = await fetch(SPEC_URL);
  if (!res.ok) throw new Error(`spec fetch ${SPEC_URL} -> HTTP ${res.status}`);
  return res.text();
}

// A line-based read of the YAML: Retell's spec is machine-generated with
// two-space indents, paths at indent 2, operations at 4. Enough to get path
// names, deprecated operations and deprecated property names without a parser.
function parseSpec(text) {
  const lines = text.split("\n");
  const indent = (l) => l.search(/\S/);
  const paths = new Map(); // normalized path -> { raw, deprecated: [methods] }
  const deprecatedFields = new Map(); // field -> Set(schema)
  let section = null;
  let currentPath = null;
  let currentOp = null;
  let currentSchema = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim()) continue;
    const ind = indent(l);
    if (ind === 0) {
      section = l.trim().replace(/:$/, "");
      continue;
    }
    if (section === "paths") {
      if (ind === 2 && /^ {2}\//.test(l)) {
        const raw = l.trim().replace(/:$/, "");
        currentPath = normalize(raw);
        paths.set(currentPath, { raw, deprecated: [] });
        currentOp = null;
      } else if (ind === 4 && /^ {4}(get|post|put|patch|delete):/.test(l)) {
        currentOp = l.trim().replace(/:$/, "");
      } else if (ind === 6 && /^ {6}deprecated: true/.test(l) && currentPath && currentOp) {
        paths.get(currentPath).deprecated.push(currentOp);
      }
    }
    if (ind === 4 && section === "components") currentSchema = l.trim().replace(/:$/, "");
    if (/^\s+deprecated: true\s*$/.test(l) && !(section === "paths" && ind === 6)) {
      // The property this flag belongs to: the nearest line above that is
      // indented less than the flag.
      let j = i - 1;
      while (j > 0 && (indent(lines[j]) >= ind || !lines[j].trim())) j--;
      const field = lines[j].trim().replace(/:$/, "").replace(/^['"]|['"]$/g, "");
      if (!deprecatedFields.has(field)) deprecatedFields.set(field, new Set());
      deprecatedFields.get(field).add(currentSchema ?? section);
    }
  }
  return { paths, deprecatedFields };
}

// The endpoint is everything before the first parameter: "/v2/get-call/{id}"
// -> "v2/get-call", "/delete-knowledge-base-source/{kb}/source/{id}" ->
// "delete-knowledge-base-source", which is what the code's token reads as.
function normalize(p) {
  const out = [];
  for (const seg of p.replace(/^\//, "").split("/")) {
    if (!seg || seg.startsWith("{")) break;
    out.push(seg);
  }
  return out.join("/");
}

// --- the code -------------------------------------------------------------

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "_generated" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|mjs|js)$/.test(name) && !/\.test\./.test(name) && !/check-retell-api/.test(name)) out.push(p);
  }
  return out;
}

// Comments describe endpoints Autotakt used to call ("the old GET /list-agents");
// only code counts. Strips // comments (not the // in https://) and block lines.
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((l) => (/^\s*\/\//.test(l) ? "" : l.replace(/(^|[^:\\])\/\/.*$/, "$1")))
    .join("\n");
}

function scanCode(specPaths) {
  const files = walk(join(ROOT, SCAN_DIRS[0])).concat(walk(join(ROOT, SCAN_DIRS[1])));
  // Autotakt passes bare paths to one call() helper, so a file counts when it
  // names Retell at all, not only when it holds the full URL.
  const retellFiles = files.filter((f) => /retellai\.com|retell/i.test(readFileSync(f, "utf8")));
  const endpoints = new Map(); // normalized -> Set(file)
  const code = new Map(); // file -> stripped source
  const tokenRe = new RegExp(`(retellai\\.com\\/|\\}\\/|[\`"'])((?:v\\d\\/)?(?:${VERBS})-[a-z0-9-]+)([\\/?\`"'])?`, "g");
  for (const f of retellFiles) {
    const src = stripComments(readFileSync(f, "utf8"));
    code.set(f, src);
    for (const m of src.matchAll(tokenRe)) {
      const [, before, token, after] = m;
      const urlish = before !== '"' && before !== "'" && before !== "`";
      // A bare string literal counts when it is a path with more after it
      // ("get-agent/" + id) or one the spec knows. A closed literal the spec
      // does not know is an error code ("batch-not-found"), not an endpoint.
      const counts = urlish || after === "/" || after === "?" || specPaths.has(token);
      if (!counts) continue;
      if (!endpoints.has(token)) endpoints.set(token, new Set());
      endpoints.get(token).add(relative(ROOT, f));
    }
  }
  return { endpoints, code };
}

// --- the models -----------------------------------------------------------

// Retell's spec lists every model id it accepts (LLMModel, S2SModel). A model
// on Autotakt's picker that drops off that list makes every publish on it
// fail, and the spec never marks it deprecated first: on 2026-12-06
// claude-4.5-sonnet and gpt-4.1-nano had gone without a flag.
function specEnum(text, name) {
  const lines = text.split("\n");
  const start = lines.indexOf(`    ${name}:`);
  if (start < 0) return null;
  const out = [];
  for (let i = start + 1; i < lines.length && (lines[i].startsWith("      ") || !lines[i].trim()); i++) {
    const m = lines[i].match(/^\s+- ([\w.-]+)$/);
    if (m) out.push(m[1]);
  }
  return out;
}

function modelProblems(text) {
  const text_ = specEnum(text, "LLMModel");
  const s2s = specEnum(text, "S2SModel");
  if (!text_?.length || !s2s?.length) return ["Retell spec has no LLMModel / S2SModel list; its format changed. Fix specEnum."];
  const src = readFileSync(join(ROOT, "convex/lib/voiceModels.ts"), "utf8");
  const out = [];
  for (const m of src.matchAll(/\{ id: "([^"]+)"[^}]*\}/g)) {
    const realtime = /realtime: true/.test(m[0]);
    if (!(realtime ? s2s : text_).includes(m[1])) {
      out.push(`Model ${m[1]} on the voice model picker is not a ${realtime ? "S2SModel" : "LLMModel"} in Retell's spec any more. Take it off convex/lib/voiceModels.ts (and move any agent on it).`);
    }
  }
  return out;
}

// --- the verdict ----------------------------------------------------------

const specText = await loadSpec();
const { paths, deprecatedFields } = parseSpec(specText);
if (paths.size < 50) {
  console.error(`::error::Retell spec parsed to ${paths.size} paths; its format probably changed. Fix the parser.`);
  process.exit(1);
}
const { endpoints, code } = scanCode(paths);

const problems = [...modelProblems(specText)];
const warnings = [];

for (const [ep, files] of [...endpoints].sort()) {
  const where = [...files].join(", ");
  const spec = paths.get(ep);
  if (!spec) problems.push(`Endpoint /${ep} is not in Retell's API spec any more (removed or renamed). Used in: ${where}`);
  else if (spec.deprecated.length) problems.push(`Endpoint ${spec.raw} (${spec.deprecated.join("/")}) is marked deprecated. Used in: ${where}`);
}

for (const [field, allSchemas] of [...deprecatedFields].sort()) {
  const schemas = [...allSchemas].filter((s) => !UNUSED_SCHEMAS[s]);
  if (!schemas.length) continue;
  const re = new RegExp(`\\b${field.replace(/[^a-z0-9_]/gi, "")}\\b`);
  const users = [...code].filter(([, src]) => re.test(src)).map(([f]) => relative(ROOT, f));
  if (!users.length) continue;
  const line = `Field \`${field}\` (deprecated in ${schemas.join(", ")}) appears in: ${users.join(", ")}`;
  if (KNOWN_DEPRECATED_FIELDS[field]) warnings.push(`${line}\n    known: ${KNOWN_DEPRECATED_FIELDS[field]}`);
  else problems.push(`${line}\n    NEW: decide whether to migrate, then fix it or list it in KNOWN_DEPRECATED_FIELDS`);
}

console.log(`Retell spec: ${paths.size} endpoints. Autotakt calls ${endpoints.size}: ${[...endpoints.keys()].sort().join(", ")}`);
for (const w of warnings) console.log(`warn: ${w}`);
if (problems.length) {
  for (const p of problems) console.error(`::error::${p}`);
  console.error(`\n${problems.length} Retell API problem(s). This one is actionable.`);
  process.exit(1);
}
console.log("OK: every Retell endpoint Autotakt calls is live and none is deprecated; every picker model is accepted.");
