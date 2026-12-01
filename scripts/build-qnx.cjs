/* Run in an activated, licensed SDP 8 environment, from any directory. */
"use strict";
const fs = require("node:fs"), path = require("node:path");
const {spawnSync} = require("node:child_process");
const {createHash} = require("node:crypto");
const root = path.resolve(__dirname,".."), stage = path.join(root,"stage");
function run(command,args,log) {
  const r=spawnSync(command,args,{cwd:root,encoding:"utf8",maxBuffer:32*1024*1024});
  if (r.error) throw r.error;
  if (log) fs.writeFileSync(path.join(stage,log),(r.stdout||"")+(r.stderr||""));
  if (r.status !== 0) throw Error(command+" failed: "+(r.stderr||r.stdout||r.signal));
  return ((r.stdout||"")+(r.stderr||"")).replaceAll("\r\n","\n").trim();
}
try {
  if (!process.env.QNX_HOST || !process.env.QNX_TARGET) throw Error("Activate QNX SDP 8.0 with qnxsdp-env.bat (Windows) or source qnxsdp-env.sh (Linux).");
  fs.mkdirSync(stage,{recursive:true});
  const compiler = run("qcc",["-Vgcc_ntox86_64","--version"]);
  const artifacts = [];
  function record(file, details) {
    const bytes = fs.readFileSync(path.join(stage,file));
    artifacts.push({file,bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex"),...details});
  }
  for (const [src,exe] of [["vehiclebus","bs-vehiclebus"],["cabin-prep","bs-cabin-prep"],["frame-reader","bs-frame-reader"]]) {
    run("qcc",["-Vgcc_ntox86_64","-std=gnu11","-O2","-Wall","-Wextra","qnx/"+src+".c","-o","stage/"+exe]);
    const elf = run("ntox86_64-readelf",["-h","-l","-d","stage/"+exe]);
    const interpreter = elf.match(/Requesting program interpreter: ([^\]]+)/)?.[1];
    if (interpreter !== "/usr/lib/ldqnx-64.so.2") throw Error("Unexpected QNX interpreter in "+exe);
    record(exe,{interpreter,needed:[...elf.matchAll(/Shared library: \[([^\]]+)\]/g)].map(m=>m[1])});
  }
  for (const name of ["vehicle","vehicle-repaired"]) {
    run("mkifs",["-v","examples/"+name+".build","stage/"+name+".ifs"],name+"-mkifs.txt");
    const listing = run("dumpifs",["stage/"+name+".ifs"],name+"-dumpifs.txt");
    for (const probe of artifacts.filter(a=>a.needed)) {
      for (const entry of [probe.file,...probe.needed]) {
        if (!listing.split("\n").some(line=>line.trimEnd().endsWith(" proc/boot/"+entry))) {
          throw Error(name+" is missing "+entry);
        }
      }
    }
    record(name+".ifs",{inventory:name+"-dumpifs.txt"});
  }
  fs.writeFileSync(path.join(stage,"native-build.json"), JSON.stringify({target:"QNX SDP 8.0 x86_64",compiler,artifacts},null,2)+"\n");
  console.log("Built x86_64 target probes and both IFS images. stage/ contains vendor tool logs; keep SDK binaries out of the public repo.");
} catch(e) { console.error(e.message); process.exitCode=2; }
