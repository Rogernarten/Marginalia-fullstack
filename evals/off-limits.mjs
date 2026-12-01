// Checks the rule that keeps the model off Wikipedia articles that tell the story
// (lib/explain/spoilers.ts), on saved articles, so it runs in a second, offline and free:
// `npm run eval:off-limits`. Exits 1 if any article lands on the wrong side.
//
// evals/off-limits-pages.json has every article the model looked up in the eval runs (two of
// them, "Longbourn" and "Pride and Prejudice", leaked the plot), plus risky ones (characters,
// adaptations, retellings) and close-but-fine ones (Chatsworth House, Gretna Green, Fordyce's
// Sermons). The model asks for one of these in only one or two of the 85 eval cases a run, so
// the evals alone could easily miss the check breaking.

import fs from "node:fs";
import { offLimits } from "../lib/explain/spoilers.ts";

const { pages } = JSON.parse(fs.readFileSync(new URL("./off-limits-pages.json", import.meta.url), "utf8"));
const wrong = [];
for (const p of pages) {
  const why = offLimits(p);
  const got = why ? "blocked" : "allowed";
  if (got !== p.expect) wrong.push(p);
  const mark = got === p.expect ? "  " : "✗ ";
  console.log(`${mark}${got.padEnd(8)} ${p.title}${p.asked !== p.title ? ` (asked: ${p.asked})` : ""}${why ? `: ${why}` : ""}`);
}
const blocked = pages.filter((p) => p.expect === "blocked").length;
console.log(`\n${pages.length - wrong.length}/${pages.length} right: ${blocked} should be blocked, ${pages.length - blocked} allowed.`);
if (wrong.length) {
  console.log(`Wrong side: ${wrong.map((p) => `${p.title} (should be ${p.expect})`).join(", ")}`);
  process.exit(1);
}
