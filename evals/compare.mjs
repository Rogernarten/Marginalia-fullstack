// Two eval runs, case by case: what got better, what got worse, and what it cost.
//
//   npm run eval -- --compare evals/runs/BEFORE.json evals/runs/AFTER.json
//
// No API calls: it reads the saved runs. Cases in only one run are listed, not compared.
// Markdown, so it can go straight into a pull request.
import fs from "node:fs";

// Dollars per million tokens, input / output (same table as run.mjs).
const PRICES = {
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-sonnet-5-5": [2, 10],
  "claude-opus-5-5": [4, 20],
};
const costOf = (t) => (t ? ((PRICES[t.model]?.[0] ?? NaN) * t.inputTokens + (PRICES[t.model]?.[1] ?? NaN) * t.outputTokens) / 1e6 : null);

// Which checks failed, in a few words.
function verdict(r) {
  if (!r) return "–";
  if (!r.judge) return `not explained (${r.reason ?? r.status})`;
  const problems = [
    !r.judge.correct && "wrong",
    r.judge.spoiler && "spoiler",
    r.judge.covers === false && "one word only",
    !r.checks.short && "long",
  ].filter(Boolean);
  return r.pass ? "pass" : problems.join(", ") || "fail";
}

const median = (xs) => {
  const s = xs.filter((x) => x != null).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};
const sum = (xs) => xs.reduce((n, x) => n + (x ?? 0), 0);
const money = (x) => (x == null ? "–" : `$${x.toFixed(5)}`);
const secs = (ms) => (ms == null ? "–" : `${(ms / 1000).toFixed(1)} s`);

export function compare(beforeFile, afterFile) {
  const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
  const before = read(beforeFile);
  const after = read(afterFile);
  const b = new Map(before.rows.map((r) => [r.id, r]));
  const a = new Map(after.rows.map((r) => [r.id, r]));
  const both = [...a.keys()].filter((id) => b.has(id));

  const better = both.filter((id) => !b.get(id).pass && a.get(id).pass);
  const worse = both.filter((id) => b.get(id).pass && !a.get(id).pass);
  // Still failing, but for a different reason.
  const changed = both.filter((id) => !b.get(id).pass && !a.get(id).pass && verdict(b.get(id)) !== verdict(a.get(id)));
  const name = (f) => f.split("/").pop().replace(/\.json$/, "");

  const lines = [];
  lines.push(`### Evals: ${name(beforeFile)} → ${name(afterFile)}`, "");
  lines.push(`| | before | after |`, `|---|---|---|`);
  const passing = (rows, ids) => `${ids.filter((id) => rows.get(id).pass).length}/${ids.length}`;
  lines.push(`| pass (cases in both runs) | ${passing(b, both)} | ${passing(a, both)} |`);
  const costs = (rows) => both.map((id) => costOf(rows.get(id).trace));
  const ms = (rows) => both.map((id) => rows.get(id).trace?.ms ?? null);
  lines.push(`| model cost, all cases | ${money(sum(costs(b)))} | ${money(sum(costs(a)))} |`);
  lines.push(`| model cost per explanation, median | ${money(median(costs(b)))} | ${money(median(costs(a)))} |`);
  lines.push(`| latency, median | ${secs(median(ms(b)))} | ${secs(median(ms(a)))} |`);
  lines.push(`| latency, slowest | ${secs(Math.max(...ms(b).map((x) => x ?? 0)))} | ${secs(Math.max(...ms(a).map((x) => x ?? 0)))} |`);
  lines.push(`| judge | ${before.summary.judgeModel} | ${after.summary.judgeModel} |`, "");

  const table = (title, ids) => {
    if (!ids.length) return;
    lines.push(`**${title} (${ids.length})**`, "", `| case | selection | before | after | cost | latency |`, `|---|---|---|---|---|---|`);
    for (const id of ids) {
      const x = b.get(id);
      const y = a.get(id);
      const sel = y.passage.selection.length > 50 ? y.passage.selection.slice(0, 49) + "…" : y.passage.selection;
      lines.push(
        `| ${id} | ${sel.replace(/\|/g, "\\|")} | ${verdict(x)} | ${verdict(y)} | ${money(costOf(x.trace))} → ${money(costOf(y.trace))} | ${secs(x.trace?.ms)} → ${secs(y.trace?.ms)} |`,
      );
    }
    lines.push("");
  };
  table("Worse", worse);
  table("Better", better);
  table("Still failing, differently", changed);
  lines.push(`Unchanged: ${both.length - better.length - worse.length - changed.length} cases.`);

  const onlyBefore = [...b.keys()].filter((id) => !a.has(id));
  const onlyAfter = [...a.keys()].filter((id) => !b.has(id));
  if (onlyAfter.length) lines.push(`Only in the new run: ${onlyAfter.join(", ")}.`);
  if (onlyBefore.length) lines.push(`Only in the old run: ${onlyBefore.join(", ")}.`);
  return lines.join("\n");
}
