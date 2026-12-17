#!/usr/bin/env node
// Guards agent output contracts: `reason` must not return as a free-text self-justification field.
// Enforced by `apm run check`.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const DIR = ".apm/agents";
const files = readdirSync(DIR).filter((f) => f.endsWith(".agent.md"));
const errors = [];
const RATIONALE =
  /\b(?:one-line|1-line)\s+reason|\bevery\s+(?:major\s+)?decision\s+has\s+a\s+reason\b/i;

for (const file of files) {
  const lines = readFileSync(join(DIR, file), "utf8").split("\n");
  for (const [i, line] of lines.entries()) {
    const n = i + 1;
    if (/"reason"\s*:/.test(line))
      errors.push(`${file}:${n} free-text "reason" in output schema`);
    if (
      /"failure_reason"\s*:/.test(line) &&
      !/"failure_reason\?"\s*:/.test(line)
    ) {
      errors.push(`${file}:${n} "failure_reason" must be optional`);
    }
    if (RATIONALE.test(line))
      errors.push(`${file}:${n} rationale-forcing instruction`);
    if (line.includes("self-justification")) continue;
    if (
      /\breason\b/i.test(line) &&
      !/failure_reason|reasoning|"\S*reason/i.test(line)
    ) {
      errors.push(
        `${file}:${n} unqualified "reason" (use failure_reason or an enum)`,
      );
    }
  }
}

for (const file of files) {
  const text = readFileSync(join(DIR, file), "utf8");
  if (!text.includes("No self-justification:"))
    errors.push(`${file} missing self-justification guardrail`);
  if (
    !text.includes("failure_reason?") &&
    file !== "gem-orchestrator.agent.md"
  ) {
    errors.push(`${file} missing optional failure_reason field`);
  }
}

if (errors.length) {
  console.error(`output-contract: ${errors.length} problem(s)`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(`output-contract: ok (${files.length} agents)`);
