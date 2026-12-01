const {test}=require("node:test"),assert=require("node:assert/strict");
const path=require("node:path"),os=require("node:os"),fs=require("node:fs");
const {spawnSync}=require("node:child_process");
const cwd=path.resolve(__dirname,"..");
function run(build, ...flags) {
 return spawnSync(process.execPath,["cli.cjs",build,"examples/vehicle.json",...flags],{cwd,encoding:"utf8"});
}
test("matrix JSON and failure exit code",()=>{
 const r=run("examples/vehicle.build","--json");assert.equal(r.status,1);
 assert.deepEqual(JSON.parse(r.stdout).map(x=>x.verdict),["PASS","FAIL","FAIL"]);
});
test("single qualified scenario succeeds, invalid CLI exits 2",()=>{
 assert.equal(run("examples/vehicle-repaired.build","--scenario","Cold start").status,0);
 for(const args of [["--scenario","bad"],["--jsonn"],["--scenario"]]) assert.equal(run("examples/vehicle.build",...args).status,2);
});
test("write-fix replays and refuses to overwrite an existing file",t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"bs-test-"));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const out=path.join(dir,"fix.build");
 const r=run("examples/vehicle.build","--scenario","Cold start","--write-fix",out);assert.equal(r.status,1);
 assert.equal(run(out,"--scenario","Cold start").status,0);
 assert.equal(run("examples/vehicle.build","--scenario","Cold start","--write-fix",out).status,2);
});
