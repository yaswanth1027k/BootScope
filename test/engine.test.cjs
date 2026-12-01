const {test} = require("node:test"), assert = require("node:assert/strict");
const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const {parse,analyze,suggest,validate}=require("../src/engine.js");
const root=path.resolve(__dirname,"..");
const read=f=>fs.readFileSync(path.join(root,f),"utf8");
const source=read("examples/vehicle.build"), contract=JSON.parse(read("examples/vehicle.json"));
const fixed=read("examples/vehicle-repaired.build");
const replay=(s,mode="Cold start",c=contract)=>analyze(s,c,mode);
test("cold first-use is traced to the exact original line",()=>{
 const r=replay(source); assert.equal(r.verdict,"FAIL"); assert.equal(r.findings[0].line,10);
 assert.equal(r.findings[0].at,300);assert.equal(r.resources[0].at,850);
});
test("warm bus completes while the cabin work runs",()=>assert.equal(replay(source,"Warm start").verdict,"PASS"));
test("changed launch arguments require a fresh service contract",()=>assert.equal(replay(fixed.replace("850 &","1800 &")).verdict,"INCOMPLETE"));
test("suggestion is the full checked-in repaired buildfile",()=>{
 const p=suggest(source,contract,"Cold start");assert.equal(p.source,fixed);assert.equal(p.after.elapsedMs,900);
 assert.equal(p.after.verdict,"PASS");
});
test("wait has zero cost when path is already ready",()=>assert.equal(replay(fixed,"Warm start").elapsedMs,300));
test("unavailable bus survives as a counterexample",()=>{
 const r=replay(fixed,"Bus offline");assert.equal(r.elapsedMs,900);
 assert.deepEqual(r.findings.map(x=>x.code),["WAIT_TIMEOUT","EARLY_USE"]);
 assert.equal(suggest(source,contract,"Bus offline"),null);
});
test("budget failure prevents a repair recommendation",()=>{
 const c={...contract,budgetMs:899};assert.equal(replay(fixed,"Cold start",c).findings[0].code,"OVER_BUDGET");
 assert.equal(suggest(source,c,"Cold start"),null);
});
test("a persistent foreground provider prevents later actions",()=>{
 const r=replay(source.replace("850 &","850"));assert.equal(r.stalled,true);assert.equal(r.events.length,2);
});
test("short waits expire and replay continues with exact source provenance",()=>{
 const r=replay(fixed.replace("0.6","0.4"));assert.deepEqual(r.findings.map(f=>f.line),[10,11]);assert.equal(r.elapsedMs,700);
});
test("quoted arguments, trailing comments, standalone attributes and multiple scripts",()=>{
 const src='[+script]\na={\n[+session] display_msg "a # b" # annotation\n}\nb={\ndisplay_msg "&"\n}';
 const {commands,issues}=parse(src);assert.equal(commands.length,2);assert.deepEqual(issues,[]);assert.equal(commands[0].args[0],"a # b");assert.equal(commands[1].background,false);
});
test("includes and external scripts cannot earn a full pass",()=>{
 for(const head of ["[+include] extra.build","[+include]\nextra.build\n[-include]","[+script] file=other.script"]) assert.equal(replay(head+"\n"+fixed).verdict,"INCOMPLETE");
});
test("absolute service paths resolve by executable basename",()=>assert.equal(replay(fixed.replace("bs-cabin-prep 300","/proc/boot/bs-cabin-prep 300")).verdict,"PASS"));
test("external waitfor cannot silently acquire internal semantics",()=>{
 const r=replay(fixed.replace("    waitfor","    [+external] waitfor"));assert.equal(r.verdict,"INCOMPLETE");
});
test("unknown paths, commands and malformed waits are incomplete",()=>{
 for(const s of [fixed.replace("waitfor /dev/bs-vehiclebus","waitfor /dev/unknown"),fixed.replace("0.6","wrong"),fixed.replace("bs-cabin-prep 300","unknown_daemon"),fixed.replace("    waitfor","    [cpu=2] waitfor"),fixed.replace("0.6","0.6 &")]) assert.equal(replay(s).verdict,"INCOMPLETE");
});
test("initial paths and default five-second internal wait",()=>{
 const small={version:1,budgetMs:100,services:{},scenarios:{default:{}},initialPaths:["/dev/console"]};
 const r=analyze("[+script] a={\nreopen\n} ",small,"default");assert.equal(r.elapsedMs,0);assert.equal(r.verdict,"PASS");
});
test("invalid contracts and bad sources have no green verdict",()=>{
 for (const c of [{}, {...contract,scenarios:{bad:{"/unknown":10}}},{...contract,budgetMs:-1},
  {...contract,services:{...contract.services,other:contract.services["bs-vehiclebus"]}}]) assert.throws(()=>validate(c));
 for(const s of ["", "[+script] x = {\ndisplay_msg \"unclosed\n}","[+script] x = {\ndisplay_msg ok"]) assert.equal(replay(s).verdict,"INCOMPLETE");
 assert.throws(()=>analyze(fixed,contract,"absent"));
});
test("vendor-style mixed records only produce actual startup commands",()=>{
 const mixed='[virtual=x86_64,bios] boot = {\nstartup-x86\nprocnto-smp-instr\n}\n'+fixed+'\n[type=link] /tmp=/dev/shmem';
 assert.equal(parse(mixed).commands.length,6);
});
test("source repair preserves CRLF",()=>assert.ok(suggest(source.replaceAll("\n","\r\n"),contract,"Cold start").source.includes("0.6\r\n")));
test("browser fixture equals the files that go to mkifs and CI",()=>{
 const demo=vm.runInNewContext(read("web/demo.js")+"\nJSON.stringify(Demo)");
 assert.equal(JSON.parse(demo).source,source);assert.deepEqual(JSON.parse(demo).contract,contract);
});
