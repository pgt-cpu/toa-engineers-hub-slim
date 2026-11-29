#!/usr/bin/env node
// TOA Hub space check. Run from your project folder:  node hub-space.mjs
// It only READS. It deletes and changes nothing. Reports go to the hub-report folder.
import fs from "node:fs";import path from "node:path";import crypto from "node:crypto";
const ROOT="files",MB=1048576,mb=n=>(n/MB).toFixed(1)+" MB";
if(!fs.existsSync(ROOT)){console.error('Run this from your project folder (the one that has the "files" folder).');process.exit(1)}
const all=[];(function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.isFile())all.push({p,size:fs.statSync(p).size})}})(ROOT);
const total=all.reduce((a,f)=>a+f.size,0);
console.log("\nFiles in the files folder: "+all.length+"\nTotal size: "+mb(total)+"\n");
// size by top-level folder
const top={};all.forEach(f=>{const k=f.p.split(path.sep)[1]||"(loose files)";top[k]=(top[k]||0)+f.size});
console.log("Biggest folders:");Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,15).forEach(([k,v])=>console.log("  "+mb(v).padStart(12)+"  "+k));
// duplicates by content (same size first, then hash)
const bySize={};all.forEach(f=>(bySize[f.size]=bySize[f.size]||[]).push(f));
const groups=[];let wasted=0;
for(const s in bySize){const g=bySize[s];if(g.length<2||+s===0)continue;const byHash={};
 for(const f of g){const h=crypto.createHash("sha1").update(fs.readFileSync(f.p)).digest("hex");(byHash[h]=byHash[h]||[]).push(f)}
 for(const h in byHash)if(byHash[h].length>1){groups.push(byHash[h]);wasted+=(byHash[h].length-1)*+s}}
console.log("\nDuplicate copies (identical content): "+groups.reduce((a,g)=>a+g.length-1,0)+" extra files, wasting "+mb(wasted));
fs.mkdirSync("hub-report",{recursive:true});
const q=c=>'"'+String(c).replace(/"/g,'""')+'"';
fs.writeFileSync("hub-report/duplicates.csv","\ufeff"+["group,size_mb,file"].concat(groups.flatMap((g,i)=>g.map(f=>[i+1,(f.size/MB).toFixed(1),q(f.p)].join(",")))).join("\r\n"));
fs.writeFileSync("hub-report/biggest-files.csv","\ufeff"+["size_mb,file"].concat(all.sort((a,b)=>b.size-a.size).slice(0,200).map(f=>[(f.size/MB).toFixed(1),q(f.p)].join(","))).join("\r\n"));
console.log("\nTop 10 biggest files:");all.slice(0,10).forEach(f=>console.log("  "+mb(f.size).padStart(10)+"  "+f.p));
console.log("\nSaved hub-report\\duplicates.csv and hub-report\\biggest-files.csv\nNothing was changed.\n");
