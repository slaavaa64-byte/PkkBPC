
"use strict";
const fs = require("fs");
const vm = require("vm");
const assert = require("assert");

// ---------- DOM stub ----------
const html = fs.readFileSync("tma.html", "utf8");
const scriptMatch = html.match(/<script[^>]*>([\s\S]*?)<\/script>/);
if (!scriptMatch) throw new Error("no <script>");
const pageJs = scriptMatch[1];

function decodeEntities(s){ return s.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&").replace(/&#8211;/g,"\u2013").replace(/&nbsp;/g," "); }
function stripTags(s){ return decodeEntities(s.replace(/<[^>]*>/g," ")).replace(/\s+/g," ").trim(); }

class El {
  constructor(tag){ this.tagName=tag; this.attrs={}; this.children=[]; this.checked=false; this._v=""; this.textContent=""; this.style={}; this._cls=""; this.options=[]; this.selectedIndex=-1; this.type="";
    const self=this;
    Object.defineProperty(this,"value",{ get:()=>self._v, set:(v)=>{ self._v=String(v);
      if(self.options.length){ const i=self.options.findIndex(o=>o.value===self._v); self.selectedIndex=i; } } }); }
  get className(){ return this._cls; }
  set className(v){ this._cls=v; }
  get classList(){
    const self=this; return {
      toggle(c,on){ const has=self._cls.split(/\s+/).includes(c); const want=(on===undefined)?!has:on;
        const set=new Set(self._cls.split(/\s+/).filter(Boolean));
        if(want)set.add(c); else set.delete(c); self._cls=[...set].join(" "); return want; },
      add(c){ const s=new Set(self._cls.split(/\s+/).filter(Boolean)); s.add(c); self._cls=[...s].join(" "); },
      contains(c){ return self._cls.split(/\s+/).includes(c); }
    };
  }
  get innerText(){ return stripTags(this.innerHTML||""); }
  setAttribute(k,v){ this.attrs[k]=String(v); }
  getAttribute(k){ return (k in this.attrs)?this.attrs[k]:null; }
  appendChild(c){ this.children.push(c); return c; }
  remove(){}
  addEventListener(){}
  click(){ downloads.push({filename:this.download, content:lastBlobText}); }
}
const downloads=[]; let lastBlobText="";

const elements=new Map();
function reg(id,el){ elements.set(id,el); return el; }

// checkboxes
for (const m of html.matchAll(/<input[^>]*>/g)){
  const tag=m[0];
  if(!/type="checkbox"/.test(tag)) continue;
  const id=(tag.match(/id="([^"]+)"/)||[])[1];
  const grp=(tag.match(/data-group="(\w)"/)||[])[1];
  if(!id) continue;
  const e=new El("input"); e.type="checkbox"; reg(id,e); if(grp) e.setAttribute("data-group",grp);
}
// selects
const selectIds=new Set();
for (const m of html.matchAll(/<select[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)){
  const id=m[1]; selectIds.add(id);
  const e=new El("select"); e.type="select-one"; reg(id,e);
  for (const om of m[2].matchAll(/<option[^>]*value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/g)) e.options.push({value:om[1],text:stripTags(om[2])});
}
// generic ids (spans, divs, result, antiwrap, cnt*, syncc*)
for (const m of html.matchAll(/<(?:span|div|p|b|ul|li|h2|h3)\b[^>]*id="([^"]+)"/g)){
  if(!elements.has(m[1])) reg(m[1], new El("span"));
}
const antiwrap = elements.get("antiwrap");
// labels in document order, and link select.previousElementSibling to the nearest preceding label
const labels=[]; const labelEls=[]; // labels without ids must still be visible to querySelectorAll
for (const lm of html.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/g)){
  const attrs=lm[1], body=lm[2];
  const fid=(attrs.match(/for="([^"]+)"/)||[])[1];
  const e=new El("label"); e.textContent=stripTags(body); if(fid)e.setAttribute("for",fid);
  labels.push({e,fid}); labelEls.push(e);
  const mId=(attrs.match(/id="([^"]+)"/)||[])[1]; if(mId) reg(mId,e);
}
// previousElementSibling for selects: label whose for===select id, else last label before select in doc order
for (const sid of ["adamts","anti"]){
  const sel=elements.get(sid); if(!sel) continue;
  const lab=labels.find(x=>x.fid===sid) || labels[0];
  if(lab) sel.previousElementSibling=lab.e;
}
// sync/cnt targets must exist
for (const s of ["1","2","3","4","5","6","7","8","9"]){ if(!elements.has("syncc"+s)) reg("syncc"+s, new El("span")); }
for (const g of ["A","B","C","D","E","F"]){ if(!elements.has("cnt"+g)) reg("cnt"+g, new El("span")); }
const resultEl = elements.get("result") || reg("result", new El("div"));
resultEl.style.display="none";

const matchesFor=(el, sel)=>{
  const s=sel.trim();
  let m;
  if(m=s.match(/^main input\[type=checkbox\]\[data-group="(\w)"\]$/)){
    return el.tagName==="input" && el.type==="checkbox" && el.getAttribute("data-group")===m[1];
  }
  if(s==='main input[type=checkbox]') return el.tagName==="input" && el.type==="checkbox";
  if(s==='main label[for]') return el.tagName==="label" && el.getAttribute("for")!==null;
  return false;
};
const doc={
  readyState:"complete", title:"TMA \u043f\u0440\u0438 \u0431\u0435\u0440\u0435\u043c\u0435\u043d\u043d\u043e\u0441\u0442\u0438",
  _htmlAttr:{},
  get documentElement(){ const self=this; return { setAttribute:(k,v)=>{self._htmlAttr[k]=v;}, getAttribute:(k)=>(k in self._htmlAttr)?self._htmlAttr[k]:null }; },
  get body(){ return { appendChild:()=>{} }; },
  getElementById:(id)=>elements.get(id)||null,
  querySelectorAll:(sel)=>{ const out=[]; const pool=[...elements.values(),...labelEls]; for(const el of pool) if(matchesFor(el,sel)) out.push(el); return out; },
  querySelector:(sel)=> sel===".theme-btn" ? (elements.get("themeBtn")||null) : null,
  createElement:(t)=> new El(t),
};
const storage=new Map();
const sandbox={
  document:doc, window:{ addEventListener:()=>{}, matchMedia:()=>({matches:false}) },
  localStorage:{ getItem:(k)=>storage.has(k)?storage.get(k):null, setItem:(k,v)=>storage.set(k,String(v)) },
  Blob: class { constructor(parts){ lastBlobText=parts.join(""); this.parts=parts; } },
  URL:{ createObjectURL:()=> "blob:mock" },
};
sandbox.globalThis=sandbox;
vm.createContext(sandbox);
vm.runInContext(pageJs, sandbox, {filename:"page.js"});

// ---------- helpers ----------
const byId=(id)=>{ const e=elements.get(id); if(!e) throw new Error("no element #"+id); return e; };
const set=(id,v=true)=>{ byId(id).checked=v; };
const calc=sandbox.calc, labSyncAll=sandbox.labSyncAll, resetForm=sandbox.resetForm, saveResult=sandbox.saveResult;
function verdict(){ return resultEl.innerHTML; }

let pass=0, fail=0; const failed=[];
function T(name, fn){ try{ fn(); console.log("PASS  "+name); pass++; }catch(e){ console.log("FAIL  "+name+" :: "+e.message); fail++; failed.push(name);} }

// ---------- structural checks ----------
const step2lab=sandbox.STEP2LAB;
T("S1: STEP2LAB ids exist in DOM", ()=>{ for(const s of Object.keys(step2lab)) for(const x of step2lab[s]) byId(x); });
T("S2: syncc1..9 exist", ()=>{ for(let i=1;i<=9;i++) byId("syncc"+i); });
T("S3: every for= points to an id", ()=>{ for(const l of labels){ if(l.fid && !elements.has(l.fid)) throw new Error("label for="+l.fid); } });
T("S4: result element present", ()=>{ byId("result"); });

// ---------- functional ----------
T("T1: empty form -> criteria not confirmed", ()=>{
  resetForm(); calc();
  assert(verdict().includes("Критерии ТМА не подтверждены"));
  assert(verdict().includes("шизоциты"));
});
T("T2: TMA confirmed, no diagnoses -> continue workup", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch"].forEach(x=>set(x)); calc();
  assert(verdict().includes("Критерии ТМА подтверждены"));
  assert(verdict().includes("Продолжайте обследование"));
});
T("T3: excl only -> aHUS verdict, contour not closed", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","excl"].forEach(x=>set(x)); calc();
  assert(verdict().includes("aHUS (комплемент-опосредованный)"));
  assert(verdict().includes("часть лабораторных контуров ещё не закрыта"));
});
T("T3b: excl + closed lab contours -> green closed line", ()=>{
  Object.values(step2lab).flat().forEach(x=>set(x)); labSyncAll(); calc();
  assert(verdict().includes("Лабораторный контур закрыт"));
});
T("T4: sepsis -> missing blood cultures warning", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","sep"].forEach(x=>set(x)); calc();
  assert(verdict().includes("посевы крови и мочи"));
});
T("T4b: DIC without coag panel -> warning", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","dic"].forEach(x=>set(x)); calc();
  assert(verdict().includes("коагулограмма"));
});
T("T5: sync marks update (step1 on, others off)", ()=>{
  resetForm(); labSyncAll();
  assert(byId("syncc1").className.includes("syncmark"));
  set("lab_b_sflt"); labSyncAll();
  assert(byId("syncc1").className.includes(" on"), byId("syncc1").className);
  for(let i=2;i<=9;i++) assert(!byId("syncc"+i).className.includes(" on"));
});
T("T6: counters A/B", ()=>{
  resetForm(); labSyncAll();
  assert.strictEqual(byId("cntA").textContent,"0 из 11");
  assert.strictEqual(byId("cntB").textContent,"0 из 4");
  doc.querySelectorAll('main input[type=checkbox][data-group="A"]').forEach(b=>b.checked=true);
  step2lab[4].forEach(x=>set(x)); labSyncAll(); calc();
  assert.strictEqual(byId("cntA").textContent,"11 из 11");
  assert(byId("cntA").className.includes("done"));
});
T("T7: TTP therapy without severe deficit -> warning, no crash", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","ttpex"].forEach(x=>set(x)); calc();
  assert(verdict().includes("Терапия ТТП отмечена, но тяжёлый дефицит не подтверждён"));
});
T("T8: adamts=sev -> subtypes by antibodies", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch"].forEach(x=>set(x));
  byId("adamts").value="sev";
  byId("anti").value="pos"; calc(); assert(verdict().includes("ТТП приобретённая"));
  byId("anti").value="neg"; calc(); assert(verdict().includes("Апшоу"));
  byId("anti").value="na"; calc(); assert(verdict().includes("тип не уточнён"));
});
T("T9: adamts=mid -> 20-40% message", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch"].forEach(x=>set(x));
  byId("adamts").value="mid"; calc();
  assert(verdict().includes("20–40%"));
});
T("T10: resetForm clears everything", ()=>{
  ["pl","excl","ttpex"].forEach(x=>set(x)); byId("adamts").value="sev"; resultEl.style.display="block";
  resetForm();
  for(const el of elements.values()) if(el.type==="checkbox") assert(!el.checked);
  assert.strictEqual(byId("adamts").value,"");
  assert.strictEqual(byId("anti").value,"na");
  assert.strictEqual(resultEl.style.display,"none");
});
T("T10b: noimpr + full group F -> conflict", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","noimpr","lab_f_plt","lab_f_hem","lab_f_cr"].forEach(x=>set(x)); calc();
  assert(verdict().includes("конфликт отметок"));
});
T("T10c: noimpr without group F -> reminder", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","noimpr"].forEach(x=>set(x)); calc();
  assert(verdict().includes("не заполнена"));
});
T("T11: saveResult -> txt with verdict", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","bp"].forEach(x=>set(x)); calc();
  lastBlobText=""; downloads.length=0; saveResult();
  assert.strictEqual(downloads.length,1);
  const d=downloads[0];
  assert(/^\d{4}-\d{2}-\d{2}-tma\.txt$/.test(d.filename), d.filename);
  assert(d.content.includes("Калькулятор:"));
  assert(d.content.includes("Вердикт:"));

  assert(d.content.includes("PE/E и HELLP"));

});
T("T12: pexcrit+pllow -> start PE now", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","pexcrit","pllow"].forEach(x=>set(x)); calc();
  assert(verdict().includes("Начать ПЭ сейчас"));
});
T("T13: PE/HELLP detection", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","bp"].forEach(x=>set(x)); calc();
  assert(verdict().includes("PE/E и HELLP"));
});
T("T14: excl + alternative dx -> aHUS blocked", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","excl","bp"].forEach(x=>set(x)); calc();
  assert(verdict().includes("aHUS нельзя поставить"));
});
T("T15: aHUS therapy without excl -> warning", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","ahusstart"].forEach(x=>set(x)); calc();
  assert(verdict().includes("Терапия aHUS отмечена, но диагноз не подтверждён"));
});
T("T16: theme persists to localStorage", ()=>{
  sandbox.setTheme("dark");
  assert.strictEqual(doc._htmlAttr["data-theme"],"dark");
  assert.strictEqual(storage.get("theme"),"dark");
});
T("T17: antiSwitch toggles antiwrap", ()=>{
  byId("adamts").value="sev"; sandbox.antiSwitch();
  assert(!antiwrap._cls.includes("hidden"));
  byId("adamts").value="na"; sandbox.antiSwitch();
  assert(antiwrap._cls.includes("hidden"));
});
T("T18: platelet transfusion warning", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","pltx"].forEach(x=>set(x)); calc();
  assert(verdict().includes("Тромбоцитарные трансфузии"));
});
T("T19: PPH+anuria -> cortical necrosis first", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","pph","anuria"].forEach(x=>set(x)); calc();
  assert(verdict().includes("кортикальный некроз"));
});
T("T20: pexstarted -> first 4-5 sessions", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","pexstarted"].forEach(x=>set(x)); calc();
  assert(verdict().includes("ПЭ уже начат"));
});
T("T21: sFlt-1/PlGF low -> counterargument", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","sfltlo"].forEach(x=>set(x)); calc();
  assert(verdict().includes("sFlt-1/PlGF &lt; 85"));
});
T("T22: cpanel without full group D -> warning", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","cpanel","lab_d_f"].forEach(x=>set(x)); calc();
  assert(verdict().includes("группа D закрыта не полностью"));
});
T("T23: scrtn adds measured note", ()=>{
  resetForm(); ["pl","hb","ldh","hap","coombs","sch","scrtn"].forEach(x=>set(x)); calc();
  assert(verdict().includes("Креатинин и тропонин измерены"));
});

console.log("\n=== RESULT: "+pass+" PASS / "+fail+" FAIL ===");
if(failed.length) console.log("failed: "+failed.join(", "));
