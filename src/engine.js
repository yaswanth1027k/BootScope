/* BootScope's dependency model is shared by the offline workbench and CI. */
"use strict";
const BootScope = (() => {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const record = o => o !== null && typeof o === "object" && !Array.isArray(o);
  const milliseconds = v => Number.isSafeInteger(v) && v >= 0 && v <= 86400000;
  const pathname = v => typeof v === "string" && /^\/[\w./+-]+$/.test(v);
  function validate(contract) {
    if (!record(contract) || contract.version !== 1 || !record(contract.services) ||
        !record(contract.scenarios) || !Object.keys(contract.scenarios).length ||
        !milliseconds(contract.budgetMs)) throw Error("Expected a version 1 contract with services, scenarios and a budgetMs between 0 and 86400000.");
    const owners = new Map();
    for (const [name, s] of Object.entries(contract.services)) {
      if (!/^[\w.+-]+$/.test(name) || !record(s) || !(milliseconds(s.foregroundMs) || s.foregroundMs === "persistent") ||
          !Array.isArray(s.needs) || !s.needs.every(pathname) || !record(s.provides)) throw Error("Invalid service contract for " + name);
      if (s.args !== undefined && (!Array.isArray(s.args) || !s.args.every(v=>typeof v === "string"))) throw Error("Invalid argument contract for "+name);
      for (const [path, ms] of Object.entries(s.provides)) {
        if (!pathname(path) || !milliseconds(ms) || owners.has(path)) throw Error("Invalid or duplicate provider for " + path);
        owners.set(path, name);
      }
    }
    for (const [name, changes] of Object.entries(contract.scenarios)) {
      if (!name || !record(changes)) throw Error("Invalid scenario");
      for (const [path, ms] of Object.entries(changes)) {
        if (!owners.has(path) || !(ms === null || milliseconds(ms))) throw Error("Invalid scenario override for " + path);
      }
    }
    if (contract.initialPaths !== undefined && (!Array.isArray(contract.initialPaths) ||
        !contract.initialPaths.every(pathname))) throw Error("initialPaths must be an array of literal paths.");
    return owners;
  }

  // Tokenize a single mkifs script line, retaining quoted whitespace and quoted '&'.
  function tokens(line) {
    const words = [];
    let word = "", active = false, quote = "", quoted = false;
    const finish = () => {
      if (active) words.push({text:word, literal:quoted});
      word = ""; active = false; quoted = false;
    };
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quote) {
        if (c === quote) quote = "";
        else word += c;
      } else if (c === '"' || c === "'") { quote = c; quoted = true; active = true; }
      else if (c === "#" && !active) break;
      else if (/\s/.test(c)) finish();
      else { active = true; word += c; }
    }
    if (quote) throw Error("Unclosed quotation mark");
    finish();
    return words;
  }
  function parse(source) {
    if (typeof source !== "string" || source.length > 4000000) throw Error("Buildfile must be text under 4 million characters.");
    const commands = [], issues = [];
    let block = "", scriptCount = 0, persistentExternal = false, topScript = false;
    const issue = (line, explanation) => issues.push({code:"COVERAGE", level:"unknown", line, at:null, explanation});
    for (const [index, raw] of source.replace(/^\uFEFF/, "").split(/\r?\n/).entries()) {
      const line = index + 1, stripped = raw.trim();
      if (!stripped || stripped.startsWith("#")) continue;
      if (!block) {
        const opener = stripped.replace(/\s+#.*$/, "");
        let rest = opener, attrs = "";
        while (rest.startsWith("[")) {
          const end = rest.indexOf("]");
          if (end < 0) break;
          attrs += " " + rest.slice(1,end) + " "; rest = rest.slice(end+1).trimStart();
        }
        const setScript = /(?:^|\s)\+script(?:\s|$)/.test(attrs);
        const clearScript = /(?:^|\s)-script(?:\s|$)/.test(attrs);
        if (/(?:^|\s)\+include(?:\s|$)/.test(attrs)) {
          issue(line,"Expand included buildfiles in mkifs order before replay."); continue;
        }
        if (!rest && attrs) { if (setScript || clearScript) topScript = setScript; continue; }
        if (/\btype\s*=\s*include\b/.test(attrs) || /^\s*(?:#?include|\.include)\s/.test(rest)) {
          issue(line, "An included buildfile needs expansion before analysis."); continue;
        }
        if (/=\s*\{\s*$/.test(rest)) {
          block = setScript || (topScript && !clearScript) ? "script" : "other";
          if (block === "script") { scriptCount++; persistentExternal = false; }
        } else if (setScript || (topScript && !clearScript)) issue(line,"External or single-line script needs expansion into an inline block.");
        continue;
      }
      if (/^}\s*(?:#.*)?$/.test(stripped)) { block = ""; continue; }
      if (block !== "script") continue;
      let body = stripped, mods = [];
      while (body.startsWith("[")) {
        const end = body.indexOf("]");
        if (end < 0) { issue(line,"Unclosed script modifier."); body = ""; break; }
        mods.push(...body.slice(1,end).trim().split(/\s+/)); body = body.slice(end+1).trimStart();
      }
      if (mods.some(m=>!/^[-+](?:session|external)$/.test(m))) issue(line,"Timing effects of this script modifier are outside the model.");
      let external = persistentExternal;
      for (const mod of mods) {
        if (mod === "+external") external = true;
        if (mod === "-external") external = false;
      }
      if (!body || body.startsWith("#")) { persistentExternal = external; continue; }
      let words;
      try { words = tokens(body); } catch(e) { issue(line,e.message); continue; }
      while (words.length && /^[A-Za-z_]\w*=/.test(words[0].text)) words.shift();
      if (!words.length) continue;
      const background = words.at(-1).text === "&" && !words.at(-1).literal;
      if (background) words.pop();
      if (!words.length) { issue(line,"Missing command."); continue; }
      const [executable,...args] = words.map(w=>w.text);
      const name = executable.split("/").at(-1);
      if (body.includes("\\") || /[$\x60]/.test(body) || words.some(w=>!w.literal && w.text === "&")) {
        issue(line,"Expansion, escaping or compound command requires manual review.");
      }
      commands.push({line, name, executable, args, background, external, body:raw.trim()});
    }
    if (block) issue(source.split("\n").length,"Unclosed inline block.");
    if (!scriptCount) issue(1,"No inline [+script] boot section found.");
    return {commands, issues};
  }

  function analyze(source, contract, scenario) {
    const owners = validate(contract);
    if (!own(contract.scenarios, scenario)) throw Error("Unknown scenario: " + scenario);
    const {commands, issues} = parse(source), findings = issues.slice(), events = [];
    const available = new Map((contract.initialPaths || []).map(p=>[p,0]));
    const launched = new Set(), changes = contract.scenarios[scenario];
    let time = 0, stalled = false;
    function add(code, level, cmd, explanation, path = null) {
      findings.push({code,level,line:cmd.line,at:time,path,explanation});
    }
    for (const cmd of commands) {
      const {line, name, args, executable, background, external} = cmd;
      const start = time, internal = !external && name === executable;
      let detail = "", kind = "service";
      if (internal && (name === "waitfor" || name === "reopen")) {
        const path = args[0] || (name === "reopen" ? "/dev/console" : "");
        const duration = args[1] ?? "5.0";
        if (background || !pathname(path) || !/^\d+(?:\.\d)?$/.test(duration) || args.length > 2 || !milliseconds(Math.round(Number(duration)*1000))) {
          add("COVERAGE","unknown",cmd,"Unsupported wait arguments or background wait."); continue;
        }
        const limit = Math.round(Number(duration)*1000);
        const ready = available.get(path) ?? Infinity;
        if (!owners.has(path) && !available.has(path)) {
          add("COVERAGE","unknown",cmd,"Readiness is unspecified for " + path + ". Replay assumes it is absent.",path);
        }
        // Idealized 100 ms polling grid measured from this wait, capped by its budget.
        const elapsed = Math.ceil(Math.max(0,ready-time)/100)*100;
        time += Math.min(elapsed,limit);
        if (elapsed > limit) {
          add("WAIT_TIMEOUT","error",cmd,"Wait expired after " + limit + " ms for " + path + ".",path);
          detail = "Timeout · " + path;
        } else detail = "Path ready · " + path;
        kind = "wait";
      } else if (internal && name === "display_msg") { kind = "marker"; detail = args.join(" "); }
      else if (internal && name === "procmgr_symlink") {
        add("COVERAGE","unknown",cmd,"Symlink aliases require manual path resolution."); detail = "Unmodeled alias";
      } else if (!own(contract.services,name)) {
        add("COVERAGE","unknown",cmd,"Supply a service contract for " + executable + ". Its effects are omitted.");
        detail = "Unknown service";
      } else {
        const spec = contract.services[name];
        if (spec.args && (spec.args.length !== args.length || spec.args.some((v,i)=>v !== args[i]))) {
          add("COVERAGE","unknown",cmd,"Launch arguments differ from the timing contract for "+name+".");
        }
        if (launched.has(name) && Object.keys(spec.provides).length) add("COVERAGE","unknown",cmd,"Repeated provider instances require distinct contracts.");
        launched.add(name);
        const missing = spec.needs.filter(path => (available.get(path) ?? Infinity) > time);
        for (const path of missing) {
          if (!owners.has(path) && !available.has(path)) add("COVERAGE","unknown",cmd,"Declare a provider or initial availability for "+path+".",path);
          const ready = available.get(path);
          const why = Number.isFinite(ready) ? "ready at " + ready + " ms" : "no ready path scheduled";
          add("EARLY_USE","error",cmd,name + " needs " + path + " at " + time + " ms (" + why + ").",path);
        }
        if (!missing.length) {
          for (const [path, base] of Object.entries(spec.provides)) {
            const delay = own(changes,path) ? changes[path] : base;
            const at = delay === null ? Infinity : time + delay;
            available.set(path, Math.min(available.get(path) ?? Infinity,at));
          }
          if (!background && spec.foregroundMs === "persistent") {
            add("FOREGROUND_BLOCK","error",cmd,name + " stays in the foreground. Later commands are unreachable.");
            stalled = true;
          } else if (!background) time += spec.foregroundMs;
        }
        detail = missing.length ? "Dependency unavailable" : background ? "Background launch" : stalled ? "Script blocked" : "Foreground work";
      }
      events.push({line, name, start, end:time, kind, detail, background});
      if (stalled) break;
    }
    if (time > contract.budgetMs) findings.push({code:"OVER_BUDGET",level:"error",line:events.at(-1)?.line ?? 1,at:time,
      explanation:"Script reached " + time + " ms against a " + contract.budgetMs + " ms modeled budget."});
    const partial = findings.some(f=>f.level === "unknown");
    const verdict = partial ? "INCOMPLETE" : findings.length ? "FAIL" : "PASS";
    return {formatVersion:1, basis:"contract-model",scenario,verdict,complete:!partial,stalled,elapsedMs:time,budgetMs:contract.budgetMs,
      resources:[...available].map(([path,at])=>({path,at:Number.isFinite(at)?at:null})),findings,events};
  }

  // Insert only a literal wait immediately before the first finite, late dependency.
  // Publish a candidate only if replay removes that error and introduces no new errors.
  function suggest(source, contract, scenario) {
    const before = analyze(source,contract,scenario);
    if (!before.complete || before.stalled) return null;
    const miss = before.findings.find(f=>f.code === "EARLY_USE");
    if (!miss) return null;
    const ready = before.resources.find(r=>r.path === miss.path)?.at;
    const priorProvider = before.events.some(e=>e.line < miss.line && own(contract.services,e.name) && own(contract.services[e.name].provides,miss.path));
    if (!priorProvider || ready == null || ready <= miss.at) return null;
    const ticks = Math.ceil((ready-miss.at)/100);
    const wait = "waitfor " + miss.path + " " + (ticks/10).toFixed(1);
    const lines = source.split(/\r?\n/);
    lines.splice(miss.line-1,0,(lines[miss.line-1].match(/^\s*/)[0])+wait);
    const patched = lines.join(source.includes("\r\n") ? "\r\n" : "\n");
    const after = analyze(patched,contract,scenario);
    if (after.verdict !== "PASS") return null;
    return {source:patched,line:miss.line,wait,before,after};
  }
  return {parse,validate,analyze,suggest};
})();
if (typeof module !== "undefined" && module.exports) module.exports = BootScope;
