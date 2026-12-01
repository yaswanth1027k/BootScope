"use strict";
const $ = id => document.getElementById(id);
const el = (name, text, cls) => {
  const node = document.createElement(name);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
let source = Demo.source, contract = structuredClone(Demo.contract), selected = "Cold start";
let original = null, report, candidate, filename = "vehicle.build", pendingName = filename;
function showEditor(show) {
  $("editor").hidden = !show; $("results").hidden = show;
  $("viewRun").setAttribute("aria-pressed", String(!show));
  $("viewSource").setAttribute("aria-pressed", String(show));
}
function openLine(line) {
  $("source").value = source; $("contract").value = JSON.stringify(contract,null,2); pendingName = filename;
  showEditor(true); const box = $("source"), lines = source.split("\n");
  const offset = lines.slice(0,line-1).reduce((n,s)=>n+s.length+1,0);
  box.focus(); box.setSelectionRange(offset,offset+(lines[line-1] || "").length);
  box.scrollTop = Math.max(0,(line-4)*21);
}
function lineButton(line) {
  const b = el("button","L"+line,"linebtn"); b.title = "Open buildfile at line "+line;
  b.onclick = () => openLine(line); return b;
}
function drawTimeline() {
  const root = $("timeline"); root.replaceChildren();
  const last = Math.max(1,report.budgetMs,report.elapsedMs,...report.resources.map(r=>r.at||0));
  const max = Math.max(100,Math.ceil(last/100)*100);
  const left = v => Math.max(0,Math.min(100,100*v/max))+"%";
  function row(label) {
    const wrapper = el("div",undefined,"trackrow"), rail = el("div",undefined,"rail");
    const tag = el("span",label,"tracklabel"); tag.title = label;
    wrapper.append(tag,rail); root.append(wrapper); return rail;
  }
  for (const e of report.events.filter(e=>e.kind !== "marker")) {
    const r = row(e.name), bar = el("span",undefined,"bar "+(e.kind === "wait" ? "wait" : ""));
    bar.style.left = left(e.start); bar.style.width = left(e.end-e.start);
    bar.title = e.name+" · "+e.start+"–"+e.end+" ms"; r.append(bar);
  }
  for (const res of report.resources) {
    const r = row(res.path);
    if (res.at === null) r.append(el("span","Absent","missing"));
    else {
      const pin = el("span",undefined,"pin"); pin.style.left = left(res.at); pin.title = "Ready at "+res.at+" ms"; r.append(pin);
    }
  }
  const wrap = el("div",undefined,"trackrow"), ticks = el("div",undefined,"ticks");
  for (let i=0;i<=4;i++) ticks.append(el("span",String(Math.round(i*max/4))));
  wrap.append(el("span"),ticks); root.append(wrap);
}
function metric(id,number) { $(id).replaceChildren(document.createTextNode(String(number)),el("em","ms")); }
function render() {
  report = BootScope.analyze(source,contract,selected);
  candidate = BootScope.suggest(source,contract,selected);
  $("errorbox").hidden = true;
  $("scenarioList").replaceChildren();
  for (const name of Object.keys(contract.scenarios)) {
    const b = el("button",name); b.setAttribute("aria-pressed",String(name===selected));
    b.onclick = () => { selected = name; render(); }; $("scenarioList").append(b);
  }
  $("filename").textContent = filename;
  $("summary").textContent = filename === "vehicle.build" ? "Vehicle telemetry gateway" : "Timing analysis for "+filename;
  $("variant").textContent = original === null ? "Original buildfile" : "Wait preview · working copy";
  $("verdict").textContent = {PASS:"Pass",FAIL:"Fail",INCOMPLETE:"Incomplete"}[report.verdict];
  $("verdict").className = "status-"+report.verdict.toLowerCase();
  metric("elapsed",report.elapsedMs); metric("budget",report.budgetMs);
  $("count").textContent = report.findings.length;
  drawTimeline();
  $("findings").replaceChildren();
  if (!report.findings.length) {
    $("findings").append(el("p","All modeled dependencies are ready at first use. The script stays within its budget.","passnote"));
    if (original !== null) $("findings").append(el("p","Preview includes a bounded wait immediately before the reader.","hint"));
  }
  for (const f of report.findings) {
    const box=el("div",undefined,"finding"), code=el("b",f.code);
    box.append(code,lineButton(f.line),el("p",f.explanation)); $("findings").append(box);
  }
  $("repair").hidden = !candidate; $("undo").hidden = original === null;
  $("rows").replaceChildren(); $("eventCount").textContent = report.events.length+" EVENTS";
  for (const e of report.events) {
    const tr = el("tr"), line = el("td"); line.append(lineButton(e.line));
    tr.append(line,el("td",e.name),el("td",e.start+" ms"),el("td",e.end+" ms"),el("td",e.detail));
    $("rows").append(tr);
  }
  $("source").value = source; $("contract").value = JSON.stringify(contract,null,2); pendingName = filename;
}
function showError(e) { $("errorbox").hidden = false; $("errorbox").textContent = e.message; }
$("repair").onclick = () => {
  if (!candidate) return;
  original ??= source; source = candidate.source; render();
};
$("undo").onclick = () => { if (original !== null) { source = original; original = null; render(); } };
$("viewSource").onclick = () => showEditor(true);
$("viewRun").onclick = () => showEditor(false);
$("analyze").onclick = () => {
  try {
    const next = JSON.parse($("contract").value); BootScope.validate(next);
    const nextScenario = Object.hasOwn(next.scenarios,selected) ? selected : Object.keys(next.scenarios)[0];
    BootScope.analyze($("source").value,next,nextScenario);
    selected = nextScenario; source = $("source").value; contract = next; filename = pendingName;
    original = null; render(); showEditor(false);
  } catch (e) { showError(e); }
};
for (const [input,box] of [["buildFile","source"],["contractFile","contract"]]) {
  $(input).onchange = async () => {
    try {
      const f = $(input).files[0]; if (!f) return;
      if (f.size > 4000000) throw Error("Use a file smaller than 4 MB.");
      $(box).value = await f.text();
      if (input === "buildFile") pendingName = f.name;
    } catch (e) { showError(e); }
  };
}
$("export").onclick = () => {
  const bundle = {filename,source,contract,report};
  const url = URL.createObjectURL(new Blob([JSON.stringify(bundle,null,2)],{type:"application/json"}));
  const a = el("a"); a.href = url; a.download = "bootscope-replay.json"; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
};
render();
