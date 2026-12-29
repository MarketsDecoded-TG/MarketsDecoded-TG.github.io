"use strict";
const $=id=>document.getElementById(id);
const label={h2h:"Moneyline",spreads:"Spread",totals:"Total"};
const money=n=>n.toLocaleString("en-US",{style:"currency",currency:"USD"});
const percent=n=>(100*n).toFixed(2)+"%";
const american=d=>d>=2?"+"+Math.round((d-1)*100):String(-Math.round(100/(d-1)));
let raw=[],quotes=[],arbs=[],selected=0,mode="demo";
function flatten(data) {
  return data.flatMap(f=>(f.bookmakers||[]).flatMap(b=>(b.markets||[]).flatMap(m=>(m.outcomes||[]).filter(o=>typeof o.price==="number"&&Number.isFinite(o.price)&&o.price>1).map(o=>({...o,event:f.away_team+" vs. "+f.home_team,sport:f.sport_key||"",book:b.title||b.key,bookKey:b.key,market:m.key,period:m.period||"",updated:m.last_update||null})))));
}
function scan(data){
  const results=[];
  for(const f of data){
    const groups=new Map(), hasDraw=(f.bookmakers||[]).some(b=>(b.markets||[]).some(m=>m.key==="h2h"&&!m.period&&(m.outcomes||[]).some(o=>o.name==="Draw")));
    for(const b of f.bookmakers||[]) for(const m of b.markets||[]){
      if(!label[m.key]||m.period||(m.key==="h2h"&&hasDraw)) continue;
      for(const o of m.outcomes||[]){
        if(!Number.isFinite(o.price)||o.price<=1)continue;
        const expected=m.key==="totals"?["Over","Under"]:[f.away_team,f.home_team];
        if(!expected.includes(o.name))continue;
        let line="";
        if(m.key!=="h2h"){
          if(!Number.isFinite(o.point)||Math.abs(o.point%1)!==0.5)continue;
          line=m.key==="spreads"&&o.name===f.home_team?-o.point:o.point;
        }
        const key=m.key+":"+line;
        const g=groups.get(key)||{market:m.key,line,expected,sides:new Map()};
        const prev=g.sides.get(o.name);
        if(!prev||prev.price<o.price)g.sides.set(o.name,{...o,book:b.title||b.key,bookKey:b.key});
        groups.set(key,g);
      }
    }
    for(const g of groups.values()){
      const legs=g.expected.map(name=>g.sides.get(name));
      if(legs.some(x=>!x)||legs[0].bookKey===legs[1].bookKey)continue;
      const sum=legs.reduce((n,o)=>n+1/o.price,0);
      if(sum<1-1e-9)results.push({event:f.away_team+" vs. "+f.home_team,market:g.market,line:g.line,legs,sum,roi:1/sum-1});
    }
  }
  return results.sort((a,b)=>b.roi-a.roi);
}
function node(tag,text,cls){const e=document.createElement(tag);e.textContent=text??"";if(cls)e.className=cls;return e}
function marketName(o){return (label[o.market]||o.market)+(o.period?" / "+o.period:"")}
function formatTime(s){if(!s)return"—";const d=new Date(s);return Number.isNaN(d.getTime())?"Unknown":d.toLocaleString()}
function validData(data){return Array.isArray(data)&&data.every(f=>f&&typeof f.home_team==="string"&&typeof f.away_team==="string"&&Array.isArray(f.bookmakers)&&f.bookmakers.every(b=>b&&Array.isArray(b.markets)&&b.markets.every(m=>m&&Array.isArray(m.outcomes)&&m.outcomes.every(o=>o&&typeof o.name==="string"))))}
function load(data,source){
  if(!validData(data))throw new Error("Expected an OddsLink fixture array with bookmakers, markets and outcomes.");
  raw=data;quotes=flatten(data);arbs=scan(data);selected=0;mode=source;
  $("mode").textContent=source==="live"?"LIVE SNAPSHOT":source==="import"?"IMPORTED DATA":"DEMO DATA";
  $("mode").classList.toggle("live",source==="live");
  $("events").textContent=data.length;$("books").textContent=new Set(data.flatMap(f=>f.bookmakers.map(b=>b.key||b.title))).size;
  $("quotes").textContent=quotes.length;$("opportunities").textContent=arbs.length;
  $("json").textContent=JSON.stringify(raw,null,2);renderOdds();renderArbs();
}
function filteredQuotes(){const q=$("search").value.toLowerCase().trim(),m=$("market").value;return quotes.filter(o=>(!m||o.market===m)&&(!q||[o.event,o.book,o.name].some(s=>String(s).toLowerCase().includes(q))))}
function renderOdds(){
  const rows=filteredQuotes(),body=$("odds-body");body.replaceChildren();
  for(const o of rows.slice(0,1000)){const tr=node("tr");[o.event,o.book,marketName(o),o.name,o.point??"—",o.price.toFixed(2),american(o.price),formatTime(o.updated)].forEach((v,i)=>tr.append(node("td",String(v),i>=4?"number":"")));body.append(tr)}
  $("row-count").textContent=rows.length.toLocaleString()+" matching quotes"+(rows.length>1000?" (first 1,000 displayed; CSV exports all)":"");
}
function selection(o){return o.name+(o.point===undefined?"":" "+o.point)}
function renderArbs(){
  const body=$("arb-body");body.replaceChildren();
  arbs.forEach((a,i)=>{
    const tr=node("tr");tr.dataset.index=i;tr.tabIndex=0;tr.classList.toggle("active",i===selected);
    const e=node("td",a.event);e.append(node("small",label[a.market]+(a.line!==""?" • "+a.line:"")));tr.append(e);
    const b=node("td");for(const leg of a.legs)b.append(node("div",selection(leg)+" · "+leg.book+" · "+american(leg.price)));tr.append(b,node("td","+"+percent(a.roi),"positive number"));
    const choose=()=>{selected=i;renderArbs()};tr.addEventListener("click",choose);tr.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();choose()}});body.append(tr)
  });$("arb-empty").textContent=arbs.length?arbs.length+" candidate(s) from this snapshot.":"No eligible candidates in this snapshot.";renderCalc();
}
function renderCalc(){
  const body=$("calc-body");body.replaceChildren();const a=arbs[selected];if(!a){body.append(node("p","Select a candidate to simulate."));return}
  const v=Number($("stake").value),stake=Number.isFinite(v)?Math.max(0,v):0;
  body.append(node("h3",a.event));
  for(const l of a.legs){const row=node("div",null,"allocation"),detail=node("div",selection(l));detail.append(node("small",l.book+" · "+l.price.toFixed(2)));row.append(detail,node("strong",money(stake/l.price/a.sum)));body.append(row)}
  const profit=node("div",null,"profit");profit.append(node("span","Theoretical gross profit"),node("strong","+"+money(stake*a.roi)));
  const payout=node("div");payout.append(node("span","Equal gross payout"),node("b",money(stake/a.sum)));profit.append(payout);body.append(profit,node("p","Before fees, quote changes, limits, rounding and settlement differences."));
}
function status(message,error=false){$("status").textContent=message;$("status").classList.toggle("error",error)}
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const link=document.createElement("a");link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const csvCell=v=>'"'+String(v??"").replace(/"/g,'""').replace(/^[=+\-@\t\r]/,x=>"'"+x)+'"';
function exportCsv(){const header=["event","sport","bookmaker","market","period","outcome","point","decimal_price","american_price","last_update"];const rows=filteredQuotes().map(o=>[o.event,o.sport,o.book,o.market,o.period,o.name,o.point,o.price,american(o.price),o.updated]);download("odds_data.csv",[header,...rows].map(r=>r.map(csvCell).join(",")).join("\n"),"text/csv")}
async function fetchOdds(){
  if(location.protocol==="file:"){status("Live mode requires the local server. Run python3 server.py in this project folder.",true);return}
  $("fetch").disabled=true;status("Requesting OddsLink data…");
  try{
    const r=await fetch("/api/odds",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sport:$("sport").value}),cache:"no-store"});
    const result=await r.json();if(!r.ok)throw new Error(result.error||"Request failed");load(result.data,"live");status("Retrieved "+raw.length+" fixtures at "+new Date().toLocaleTimeString()+".");
  }catch(e){status(e.message||"Unable to retrieve odds.",true)}finally{$("fetch").disabled=false}
}
$("fetch").addEventListener("click",fetchOdds);
$("demo").addEventListener("click",()=>{load(window.DEMO_ODDS,"demo");status("Demo data loaded. No live request made.")});
$("upload").addEventListener("change",async e=>{try{if(e.target.files[0]){load(JSON.parse(await e.target.files[0].text()),"import");status("Imported "+raw.length+" fixtures.")}}catch(err){status(err.message,true)}finally{e.target.value=""}});
$("search").addEventListener("input",renderOdds);$("market").addEventListener("change",renderOdds);$("stake").addEventListener("input",renderCalc);
$("csv").addEventListener("click",exportCsv);$("download").addEventListener("click",()=>download("odds_data.json",JSON.stringify(raw,null,2),"application/json"));
document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("selected",t===tab));document.querySelectorAll(".view").forEach(v=>v.hidden=v.id!==tab.dataset.view+"-view")}));
if(location.protocol!=="file:"&&["127.0.0.1","localhost"].includes(location.hostname))$("connection-note").textContent="API key is entered in the local server terminal, not the page.";
load(window.DEMO_ODDS,"demo");
