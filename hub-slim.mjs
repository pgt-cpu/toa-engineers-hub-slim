#!/usr/bin/env node
// TOA Hub: make a SMALLER copy of your project that Vercel can build.
//   node hub-slim.mjs            preview only: shows sizes, changes nothing
//   node hub-slim.mjs --go       builds the small copy in a new folder next to your project
//   --max-mb 20                  single files bigger than this are left out (default 20)
//   --budget-mb 1500             keep only this much in total: timetables first, then past questions,
//                                then study materials, smallest files first. The rest is left out.
//   --out "C:\path\toa-slim"     where to build it (default: toa-slim next to this folder)
// Your current project is never changed.
import fs from "node:fs";import path from "node:path";
const A=process.argv.slice(2),GO=A.includes("--go");
const arg=(n,d)=>{const i=A.indexOf(n);return i>=0&&A[i+1]?A[i+1]:d};
const MAX=+arg("--max-mb",20),BUDGET=+arg("--budget-mb",0),MB=1048576;
const SRC=process.cwd(),OUT=path.resolve(arg("--out",path.join(SRC,"..","toa-slim")));
const die=m=>{console.error("\nStopped: "+m+"\n");process.exit(1)};
if(!fs.existsSync(path.join(SRC,"resources.json"))||!fs.existsSync(path.join(SRC,"files")))die("run this from your project folder (it must contain resources.json and the files folder).");
if(!(MAX>=1))die("--max-mb must be a number, for example 20.");
if(OUT.startsWith(SRC+path.sep))die("the output folder must be outside your project folder.");
const SKIP_ROOT=/^(\.git|node_modules|hub-report|\.vercel|resources\.backup-.*\.json)$/i;
function walk(d,cb){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p,cb);else if(e.isFile())cb(p)}}
const rel=p=>path.relative(SRC,p).split(path.sep).join("/");
let keep=[],big=[],keepB=0,bigB=0;const cand=[];
walk(path.join(SRC,"files"),p=>{const sz=fs.statSync(p).size;if(sz>MAX*MB){big.push({p,sz,why:"bigger than "+MAX+" MB"});bigB+=sz}else cand.push({p,sz})});
let rootB=0,rootN=0;for(const e of fs.readdirSync(SRC,{withFileTypes:true})){if(SKIP_ROOT.test(e.name)||e.name==="files")continue;walk2(path.join(SRC,e.name))}
function walk2(p){const st=fs.statSync(p);if(st.isDirectory()){for(const e of fs.readdirSync(p))walk2(path.join(p,e))}else{rootB+=st.size;rootN++}}
const data=JSON.parse(fs.readFileSync("resources.json","utf8").replace(/,\s*([\]}])/g,"$1"));data.resources=data.resources||[];data.notices=data.notices||[];
const bigSet=new Set(big.map(b=>rel(b.p)));
const dec=l=>{try{return decodeURIComponent(l)}catch(e){return l}};
const info={};data.resources.forEach(x=>{if(/^files\//.test(x.link||""))info[dec(x.link)]=x});
const rank=p=>{const x=info[rel(p)]||{};const t=String(x.type||"");if(/timetable/i.test(t))return 0;if(/past/i.test(t)||x.category==="Worked solutions"||x.ct==="Worked solutions")return 1;if(/study/i.test(t))return 2;if(!t)return 4;return 3};
const tally=[0,0,0,0,0];
if(BUDGET>0){cand.sort((a,b)=>rank(a.p)-rank(b.p)||a.sz-b.sz);let used=0;for(const f of cand){if(used+f.sz<=BUDGET*MB){keep.push(f);used+=f.sz;keepB+=f.sz;tally[rank(f.p)]++}else{big.push({p:f.p,sz:f.sz,why:"over the "+BUDGET+" MB budget"});bigB+=f.sz}}}
else{for(const f of cand){keep.push(f);keepB+=f.sz;tally[rank(f.p)]++}}
const bigSet2=new Set(big.map(b=>rel(b.p)));
const dropped=data.resources.filter(x=>bigSet2.has(dec(x.link||"")));
console.log("\nSmall files kept in the site: "+keep.length+" ("+(keepB/MB).toFixed(0)+" MB)");
if(BUDGET>0)console.log("   of these: timetables "+tally[0]+", past questions "+tally[1]+", study materials "+tally[2]+", other/unlisted "+(tally[3]+tally[4]));
console.log("Left out of the site (move to Google Drive or other storage later): "+big.length+" ("+(bigB/MB).toFixed(0)+" MB)");
console.log("Other project files (pages, scripts): "+rootN+" ("+(rootB/MB).toFixed(1)+" MB)");
console.log("Site links that would be removed until you add Drive links: "+dropped.length);
console.log("\nThe new project would be about "+((keepB+rootB)/MB).toFixed(0)+" MB.");
const total=(keepB+rootB)/MB;
if(total>1500)console.log("That is still large. Use a smaller budget, for example:  node hub-slim.mjs --budget-mb 1200");
else if(total>900)console.log("That is acceptable, but smaller is safer. You can try --max-mb 10.");
else console.log("That size is good.");
const q=c=>'"'+String(c==null?"":c).replace(/"/g,'""')+'"';
fs.mkdirSync("hub-report",{recursive:true});
const rows=big.sort((a,b)=>b.sz-a.sz).map(b=>{const r=rel(b.p),x=info[r]||{};return[r,(b.sz/MB).toFixed(1),x.programme||"",x.year||"",x.semester||"",x.course||"",x.type||"",x.title||path.basename(b.p),b.why,""].map(q).join(",")});
fs.writeFileSync("hub-report/big-files.csv","\ufeff"+["path,size_mb,programme,year,semester,course,type,title,reason,drive_link"].concat(rows).join("\r\n"));
console.log("\nList of the big files saved: hub-report\\big-files.csv");
if(!GO){console.log("\nPREVIEW ONLY. Nothing was copied. If the size is good, run the same command with --go added\n");process.exit(0)}
if(fs.existsSync(OUT)&&fs.readdirSync(OUT).length)die("the folder "+OUT+" already exists and is not empty. Delete it or use --out with another folder name.");
fs.mkdirSync(OUT,{recursive:true});
function copyTree(from,to){const st=fs.statSync(from);if(st.isDirectory()){fs.mkdirSync(to,{recursive:true});for(const e of fs.readdirSync(from))copyTree(path.join(from,e),path.join(to,e))}else fs.copyFileSync(from,to)}
for(const e of fs.readdirSync(SRC,{withFileTypes:true})){if(SKIP_ROOT.test(e.name)||e.name==="files"||e.name==="resources.json")continue;copyTree(path.join(SRC,e.name),path.join(OUT,e.name))}
let n=0;for(const f of keep){const to=path.join(OUT,path.relative(SRC,f.p));fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(f.p,to);n++;if(n%500===0)process.stdout.write("  copied "+n+" files...\r")}
const gone=new Set(dropped);const w=a=>a.map(x=>"    "+JSON.stringify(x)).join(",\n");
const left=data.resources.filter(x=>!gone.has(x));
fs.writeFileSync(path.join(OUT,"resources.json"),`{\n  "_help": ${JSON.stringify(data._help||"")},\n  "resources": [\n${w(left)}\n  ],\n  "notices": [\n${w(data.notices)}\n  ]\n}\n`);
fs.writeFileSync(path.join(OUT,".gitignore"),"node_modules\nhub-report\nresources.backup-*.json\n.vercel\n");
console.log("\nDone. The small copy is here:\n  "+OUT+"\nIt has "+n+" files. "+dropped.length+" site links were left out (they are in hub-report\\big-files.csv).\n");
