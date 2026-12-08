import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export function iou(a,b){const w=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x));const h=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));return w*h/(a.width*a.height+b.width*b.height-w*h)||0;}
export function score(report,labels){
 let tp=0,fp=0,fn=0,identitySwitches=0,targetFrames=0,targetMatches=0;const last=new Map(),latencies=[];
 if(report.status!=='complete')throw Error('Incomplete validation report');
 if(!labels.frames.length)throw Error('Independent annotations required');
 for(const f of labels.frames){
 const matches=report.frames.filter(r=>Math.abs(r.time-f.time)<.001);if(matches.length!==1)throw Error('Missing or duplicate report frame '+f.time);
 const r=matches[0],pred=r.detections,truth=f.people;
 if(!Array.isArray(pred)||!Array.isArray(truth))throw Error('Invalid frame');
 const pairs=[];for(let i=0;i<truth.length;i++)for(let j=0;j<pred.length;j++){const overlap=iou(truth[i],pred[j]);if(overlap>=.5)pairs.push({i,j,overlap});}
 pairs.sort((a,b)=>b.overlap-a.overlap);const usedT=new Set(),usedP=new Set();
 for(const p of pairs){if(usedT.has(p.i)||usedP.has(p.j))continue;usedT.add(p.i);usedP.add(p.j);}
 tp+=usedT.size;fp+=pred.length-usedP.size;fn+=truth.length-usedT.size;
 for(const t of truth){if(t.id!==labels.targetId)continue;targetFrames++;const candidates=(r.tracks||[]).filter(x=>x.status==='observed'&&iou(t,x.box||x)>=.5).sort((a,b)=>iou(t,b.box||b)-iou(t,a.box||a));if(candidates.length){const id=candidates[0].id;if(id==null)throw Error('Track ID missing');if(last.has(t.id)&&last.get(t.id)!==id)identitySwitches++;last.set(t.id,id);if(id===r.target)targetMatches++;}}
 if(Number.isFinite(r.ms))latencies.push(r.ms);
 }
 latencies.sort((a,b)=>a-b);const percentile=p=>latencies.length?latencies[Math.ceil(p*latencies.length)-1]:null;
 return {tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,targetFrames,targetMatches,continuity:targetFrames?targetMatches/targetFrames:null,identitySwitches,p50Ms:percentile(.5),p95Ms:percentile(.95)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [report,labels]=await Promise.all(process.argv.slice(2,4).map(async p=>JSON.parse(await readFile(p,'utf8'))));console.log(JSON.stringify(score(report,labels),null,2));}
