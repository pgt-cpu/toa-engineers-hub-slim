#!/usr/bin/env node
// TOA Hub: upload a big folder in safe ROUNDS.   Usage:
//   node hub-rounds.mjs "C:\path\to\AEROSPACE"                (preview, uploads nothing)
//   node hub-rounds.mjs "C:\path\to\AEROSPACE" --go           (really upload)
//   Optional: --round-mb 700   (size of each round, default 700)
// Each round uses hub-sync.mjs, which sends timetables first, then past questions,
// then everything else from smallest to largest. Files already uploaded are skipped,
// so you can stop (Ctrl+C) and run the same command again at any time.
import fs from "node:fs";import path from "node:path";import readline from "node:readline";
import {spawnSync} from "node:child_process";
const A=process.argv.slice(2),src=A.find(a=>!a.startsWith("--")&&!/^\d+$/.test(a)),GO=A.includes("--go");
const ri=A.indexOf("--round-mb"),ROUND=ri>=0?+A[ri+1]:700;
const die=m=>{console.error("\nStopped: "+m+"\n");process.exit(1)};
if(!src||!fs.existsSync(src))die('give the folder, e.g.  node hub-rounds.mjs "C:\\Users\\me\\Resources\\AEROSPACE" --go');
if(!fs.existsSync("hub-sync.mjs"))die("run this from your project folder (the one with hub-sync.mjs).");
if(!(ROUND>=50))die("--round-mb must be a number of at least 50.");
const MB=1048576;
function folderMb(d){let t=0;if(!fs.existsSync(d))return 0;(function w(x){for(const e of fs.readdirSync(x,{withFileTypes:true})){const p=path.join(x,e.name);if(e.isDirectory())w(p);else if(e.isFile())t+=fs.statSync(p).size}})(d);return t/MB}
const ask=q=>new Promise(r=>{const i=readline.createInterface({input:process.stdin,output:process.stdout});i.question(q,a=>{i.close();r(a)})});
function round(extra){
 const budget=Math.ceil(folderMb("files")+ROUND);
 const args=["hub-sync.mjs",src,"--budget-mb",String(budget),...extra];
 const r=spawnSync("node",args,{encoding:"utf8",maxBuffer:256*1024*1024});
 const out=(r.stdout||"")+(r.stderr||"");process.stdout.write(out);
 const g=re=>{const m=re.exec(out);return m?+m[1]:0};
 return {ok:r.status===0,ready:g(/Ready to add: (\d+) files/),over:g(/Over the size budget: (\d+)/)}}
console.log("\nFiles folder today: "+folderMb("files").toFixed(0)+" MB.  Round size: "+ROUND+" MB.");
if(folderMb("files")>5000)console.log("\nWARNING: your files folder is already above 5 GB. GitHub recommends staying under about 1 GB per project. Run  node hub-space.mjs  first and clean duplicates, or this may fail.\n");
if(!GO){console.log("\nPREVIEW ONLY (nothing is uploaded). Add --go to upload.\n");const r=round(["--dry-run"]);
 console.log("\nThis round would add "+r.ready+" files. "+(r.over?r.over+" more would wait for later rounds.":"Nothing is left over.")+"\n");process.exit(0)}
let n=0;
while(true){n++;console.log("\n=========== ROUND "+n+" ===========");
 const r=round([]);
 if(!r.ok)die("a round failed. Check your internet and GitHub sign-in, then run the same command again. It continues where it stopped.");
 if(!r.ready&&!r.over){console.log("\nAll done. Nothing left to upload.");break}
 if(!r.ready&&r.over)die("files are waiting but none fit. Try a bigger --round-mb, for example --round-mb 1200.");
 if(!r.over){console.log("\nAll done. Everything is uploaded. The site updates in a minute or two.");break}
 console.log("\nRound "+n+" uploaded "+r.ready+" files. "+r.over+" files are waiting.");
 console.log("Wait about 2 minutes, then open your site and Vercel to check the update went through.");
 const a=await ask("Press Enter for the next round, or type S then Enter to stop here: ");
 if(/^s/i.test(a.trim())){console.log("Stopped. Run the same command later to continue.");break}}
