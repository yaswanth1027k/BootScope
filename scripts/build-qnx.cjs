/* Run in an activated, licensed SDP 8 environment, from any directory. */
"use strict";
const fs = require("node:fs"), path = require("node:path");
const {spawnSync} = require("node:child_process");
const root = path.resolve(__dirname,".."), stage = path.join(root,"stage");
function run(command,args,log) {
  const r=spawnSync(command,args,{cwd:root,encoding:"utf8",maxBuffer:32*1024*1024});
  if (r.error) throw r.error;
  if (log) fs.writeFileSync(path.join(stage,log),(r.stdout||"")+(r.stderr||""));
  if (r.status !== 0) throw Error(command+" failed: "+(r.stderr||r.stdout||r.signal));
}
try {
  if (!process.env.QNX_HOST || !process.env.QNX_TARGET) throw Error("Activate QNX SDP 8.0 with qnxsdp-env.bat (Windows) or source qnxsdp-env.sh (Linux).");
  fs.mkdirSync(stage,{recursive:true});
  for (const [src,exe] of [["vehiclebus","bs-vehiclebus"],["cabin-prep","bs-cabin-prep"],["frame-reader","bs-frame-reader"]]) {
    run("qcc",["-Vgcc_ntox86_64","-std=gnu11","-O2","-Wall","-Wextra","qnx/"+src+".c","-o","stage/"+exe]);
  }
  for (const name of ["vehicle","vehicle-repaired"]) {
    run("mkifs",["-v","examples/"+name+".build","stage/"+name+".ifs"],name+"-mkifs.txt");
    run("dumpifs",["stage/"+name+".ifs"],name+"-dumpifs.txt");
  }
  console.log("Built x86_64 target probes and both IFS images. stage/ contains vendor tool logs; keep SDK binaries out of the public repo.");
} catch(e) { console.error(e.message); process.exitCode=2; }
