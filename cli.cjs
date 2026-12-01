#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const {analyze,suggest,validate} = require("./src/engine.js");
const help = 'node cli.cjs BUILD CONTRACT [--scenario NAME] [--json] [--write-fix NEW.build]\nDefault: all scenarios. Exit 0 pass, 1 modeled failure, 2 invalid or incomplete.';
function main(args) {
  if (args.includes("--help")) { console.log(help); return 0; }
  if (args.length < 2) throw Error(help);
  const [buildfile,config,...opts] = args;
  let scenario, output, json = false;
  for (let i=0;i<opts.length;i++) {
    const flag = opts[i];
    if (flag === "--json") json = true;
    else if (flag === "--scenario" || flag === "--write-fix") {
      const value = opts[++i];
      if (!value || value.startsWith("--")) throw Error("Missing value for "+flag);
      if (flag === "--scenario") scenario = value; else output = value;
    } else throw Error("Unknown option: "+flag);
  }
  const source = fs.readFileSync(buildfile,"utf8");
  const contract = JSON.parse(fs.readFileSync(config,"utf8").replace(/^\uFEFF/,""));
  validate(contract);
  const runs = (scenario ? [scenario] : Object.keys(contract.scenarios)).map(s=>analyze(source,contract,s));
  if (output) {
    if (!scenario) throw Error("--write-fix requires --scenario");
    const patch = suggest(source,contract,scenario);
    if (!patch) throw Error("No wait passes the selected scenario.");
    fs.writeFileSync(output,patch.source,{flag:"wx"});
    console.error("Wrote replay-verified candidate to "+output+". Exit status describes the original.");
  }
  if (json) console.log(JSON.stringify(runs,null,2));
  else for (const r of runs) {
    console.log(r.scenario+" | "+r.verdict+" | "+r.elapsedMs+" ms / "+r.budgetMs+" ms modeled");
    for (const f of r.findings) console.log("  L"+f.line+" "+f.code+"  "+f.explanation);
  }
  return runs.some(r=>!r.complete) ? 2 : runs.some(r=>r.verdict==="FAIL") ? 1 : 0;
}
try { process.exitCode = main(process.argv.slice(2)); }
catch (e) { console.error(e.message); process.exitCode = 2; }
