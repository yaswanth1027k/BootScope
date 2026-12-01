/* Check an independently retrieved copy of QNX's published minimal example. */
const fs = require("node:fs");
const {parse,analyze} = require("../src/engine");
if (!process.argv[2]) {
  console.error("Save the QNX 8.0 Minimal configuration example, then pass its path."); process.exit(2);
}
const source = fs.readFileSync(process.argv[2],"utf8");
const commands = parse(source).commands.map(({line,name,background})=>({line,name,background}));
const contract={version:1,budgetMs:500,services:{
  "devc-ser8250":{foregroundMs:"persistent",needs:[],provides:{"/dev/ser1":120}},
  sh:{foregroundMs:"persistent",needs:["/dev/ser1"],provides:{}}
},scenarios:{"Reference fixture":{}}};
const replay=analyze(source,contract,"Reference fixture");
const expected=["display_msg","devc-ser8250","reopen","sh"];
const matches=JSON.stringify(commands.map(c=>c.name))===JSON.stringify(expected) && replay.verdict==="PASS" && replay.elapsedMs===200;
console.log(JSON.stringify({matches,commands,modeledMs:replay.elapsedMs,verdict:replay.verdict},null,2));
process.exitCode=matches?0:1;
