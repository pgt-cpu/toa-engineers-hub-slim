#!/usr/bin/env node
// TOA Hub: remove junk that is NOT course material from the site (auto-save files, Arduino build files, student-number folders...).
//   node hub-clean.mjs              preview only: lists what would be removed (saves hub-report\junk-files.csv)
//   node hub-clean.mjs --apply      removes those files from the project, fixes resources.json and pushes to GitHub
//   --tiny-images                   ALSO remove small pictures (under 20 KB), e.g. face-photo datasets
//   --no-push                       with --apply: do not push
// Run it in your NEW project folder (toa-slim). Your originals on your laptop / OneDrive are never touched.
import fs from "node:fs";import path from "node:path";import {execFileSync} from "node:child_process";
const A=process.argv.slice(2),APPLY=A.includes("--apply"),TINY=A.includes("--tiny-images"),NOPUSH=A.includes("--no-push");
const die=m=>{console.error("\nStopped: "+m+"\n");process.exit(1)};
if(!fs.existsSync("resources.json")||!fs.existsSync("files"))die("run this in your project folder (it must contain resources.json and the files folder).");
const IMG=/\.(jpe?g|png|gif|webp|bmp)$/i;
function reason(rel,size){const segs=rel.split("/").slice(1),dirs=segs.slice(0,-1),f=segs[segs.length-1]||"",low=f.toLowerCase();
 if(dirs.some(d=>/^\.?ipynb[_-]?checkpoints$/i.test(d))||/-checkpoint(\.[a-z0-9]+)?$/i.test(f))return"notebook auto-save (checkpoint)";
 if(dirs.some(d=>/^__pycache__$/i.test(d))||/\.pyc$/i.test(low))return"Python cache";
 if(dirs.some(d=>/^arduino[._-][a-z0-9]+[._-][a-z0-9]+$/i.test(d))||/\.(eep|elf|hex|map)$/i.test(low))return"Arduino build files";
 if(/^(\.ds_store|thumbs\.db|desktop\.ini)$/i.test(low)||/^~\$/.test(f)||/\.(tmp|bak|crdownload|part)$/i.test(low))return"temporary or system file";
 if(dirs.some(d=>/^\d{5,}$/.test(d)))return"folder named only with a number (student project)";
 if(dirs.some(d=>/^(node_modules|\.git|\.vscode|\.idea)$/i.test(d)))return"software project folder";
 if(TINY&&IMG.test(low)&&size<20*1024)return"tiny picture (under 20 KB)";
 return""}
const junk=[];(function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.isFile()){const rel=p.split(path.sep).join("/"),sz=fs.statSync(p).size,r=reason(rel,sz);if(r)junk.push({rel,sz,r})}}})("files");
const by={};junk.forEach(j=>(by[j.r]=by[j.r]||[]).push(j));
const MB=1048576,q=c=>'"'+String(c).replace(/"/g,'""')+'"';
console.log("\nJunk files found: "+junk.length+" ("+(junk.reduce((a,j)=>a+j.sz,0)/MB).toFixed(1)+" MB)\n");
Object.entries(by).sort((a,b)=>b[1].length-a[1].length).forEach(([r,l])=>{console.log("  "+String(l.length).padStart(6)+"  "+r);l.slice(0,3).forEach(j=>console.log("            e.g. "+j.rel.slice(0,90)))});
if(!TINY)console.log("\n(Small pictures such as face-photo folders are not included. Add --tiny-images to include them.)");
fs.mkdirSync("hub-report",{recursive:true});
fs.writeFileSync("hub-report/junk-files.csv","\ufeff"+["path,size_kb,reason"].concat(junk.map(j=>[q(j.rel),(j.sz/1024).toFixed(0),q(j.r)].join(","))).join("\r\n"));
console.log("\nFull list saved: hub-report\\junk-files.csv");
if(!APPLY){console.log("\nPREVIEW ONLY. Nothing was removed. If the list looks right, run:  node hub-clean.mjs"+(TINY?" --tiny-images":"")+" --apply\n");process.exit(0)}
if(!junk.length){console.log("\nNothing to remove.\n");process.exit(0)}
const data=JSON.parse(fs.readFileSync("resources.json","utf8").replace(/,\s*([\]}])/g,"$1"));data.resources=data.resources||[];data.notices=data.notices||[];
const dec=l=>{try{return decodeURIComponent(l)}catch(e){return l}};const gone=new Set(junk.map(j=>j.rel));
const before=data.resources.length;data.resources=data.resources.filter(x=>!gone.has(dec(x.link||"")));
fs.copyFileSync("resources.json","resources.backup-"+new Date().toISOString().slice(0,10)+".json");
junk.forEach(j=>{try{fs.unlinkSync(j.rel)}catch(e){}});
function prune2(d){let n=0;for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())prune2(p)}if(d!=="files"&&fs.readdirSync(d).length===0)fs.rmdirSync(d)}prune2("files");
const w=a=>a.map(x=>"    "+JSON.stringify(x)).join(",\n");
fs.writeFileSync("resources.json",`{\n  "_help": ${JSON.stringify(data._help||"")},\n  "resources": [\n${w(data.resources)}\n  ],\n  "notices": [\n${w(data.notices)}\n  ]\n}\n`);
console.log("\nRemoved "+junk.length+" files and "+(before-data.resources.length)+" site entries. A backup of resources.json was saved.");
if(!NOPUSH){try{execFileSync("git",["add","-A","files","resources.json"],{stdio:"inherit"});execFileSync("git",["commit","-m","Remove junk files ("+junk.length+")"],{stdio:"inherit"});execFileSync("git",["push"],{stdio:"inherit"});console.log("\nPushed. The site updates in a minute or two.\n")}catch(e){die("could not push. Run  git push  yourself.")}}
