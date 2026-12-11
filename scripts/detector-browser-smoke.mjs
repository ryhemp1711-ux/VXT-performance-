import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 const blocked=[];
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin==='http://127.0.0.1:8000'||['blob:','data:'].includes(u.protocol))return route.continue();blocked.push(u.href);return route.abort();});
 await page.goto('http://127.0.0.1:8000/preview/biomechanics/detection-validation.html');
 const result=await page.evaluate(async()=>{
  const c=document.createElement('canvas');c.width=640;c.height=480;
  const ctx=c.getContext('2d');ctx.fillStyle='#ddd';ctx.fillRect(0,0,640,480);
  const detector=window.VXTDetectionV2.createDetector();const start=performance.now();
  const first=await detector.detect(c,{deep:false});const coldMs=performance.now()-start;
  const t=performance.now();const second=await detector.detect(c,{deep:true});
  return {coldMs,deepMs:performance.now()-t,first,second};
 });
 assert.ok(Array.isArray(result.first)&&Array.isArray(result.second));
 assert.equal(blocked.length,0,'Unexpected external requests: '+blocked.join(', '));
 assert.equal(result.first.length+result.second.length,0,'Blank image should contain no people');
 console.log(JSON.stringify(result));
 const positive=await page.evaluate(async()=>{
  const image=new Image();image.src='./vendor/validation/astronaut.png';await image.decode();
  const c=document.createElement('canvas');c.width=768;c.height=640;const ctx=c.getContext('2d');
  const detector=window.VXTDetectionV2.createDetector(),tracker=window.VXTDetectionV2.createTracker();
  const frames=[];
  for(let i=0;i<3;i++){ctx.fillStyle='#ddd';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,64+i*24,64,512,512);
   const start=performance.now(),detections=await detector.detect(c,{deep:false});const ms=performance.now()-start;
   const tracks=tracker.update(detections,i*.2);frames.push({detections,tracks,ms});}
  return frames;
 });
 assert.equal(blocked.length,0,'Unexpected external requests: '+blocked.join(', '));
 console.log('Positive fixture results: '+JSON.stringify(positive));
 const ids=positive.map(f=>{const candidates=f.tracks.filter(t=>t.status==='observed');assert.equal(candidates.length,1,'Expected exactly one observed person');return candidates[0].id;});
 assert.ok(ids.every(id=>id===ids[0]),'Identity changed during controlled translation');

 const multiple=await page.evaluate(async()=>{
  const image=new Image();image.src='./vendor/validation/astronaut.png';await image.decode();
  const c=document.createElement('canvas');c.width=1024;c.height=640;const ctx=c.getContext('2d');
  const detector=window.VXTDetectionV2.createDetector(),tracker=window.VXTDetectionV2.createTracker();
  const frames=[];
  for(let i=0;i<4;i++){
   ctx.fillStyle='#ddd';ctx.fillRect(0,0,c.width,c.height);
   ctx.drawImage(image,32+i*16,96,400,400);
   ctx.save();ctx.translate(992-i*16,96);ctx.scale(-1,1);ctx.drawImage(image,0,0,400,400);ctx.restore();
   const start=performance.now(),detections=await detector.detect(c,{deep:false});
   const tracks=tracker.update(detections,i*.2);frames.push({detections,tracks,ms:performance.now()-start});
  }
  return frames;
 });
 console.log('Multiple fixture results: '+JSON.stringify(multiple));
 assert.equal(blocked.length,0,'Unexpected external requests: '+blocked.join(', '));
 let initial;
 for(const frame of multiple){
  const observed=frame.tracks.filter(t=>t.status==='observed').sort((a,b)=>a.box.x-b.box.x);
  assert.equal(frame.detections.length,2,'Expected two person detections');
  assert.equal(observed.length,2,'Expected two observed tracks');
  assert.ok(observed[0].box.x+observed[0].box.width/2<.5&&observed[1].box.x+observed[1].box.width/2>.5,'Expected a person on each side');
  const ids=observed.map(t=>t.id);assert.notEqual(ids[0],ids[1]);
  if(!initial)initial=ids;else assert.deepEqual(ids,initial,'Identity changed during separated motion');
 }
 const occlusion=await page.evaluate(async()=>{
  const image=new Image();image.src='./vendor/validation/astronaut.png';await image.decode();
  const c=document.createElement('canvas');c.width=1024;c.height=640;const ctx=c.getContext('2d');
  const detector=window.VXTDetectionV2.createDetector(),tracker=window.VXTDetectionV2.createTracker();
  const frames=[];
  for(let i=0;i<5;i++){
   ctx.fillStyle='#ddd';ctx.fillRect(0,0,c.width,c.height);
   if(i!==2)ctx.drawImage(image,32+i*12,96,400,400);
   ctx.save();ctx.translate(992-i*12,96);ctx.scale(-1,1);ctx.drawImage(image,0,0,400,400);ctx.restore();
   const start=performance.now(),detections=await detector.detect(c,{deep:false});
   const tracks=tracker.update(detections,i*.2);frames.push({detections,tracks,ms:performance.now()-start});
  }
  return frames;
 });
 console.log('Occlusion fixture results: '+JSON.stringify(occlusion));
 const initialTracks=occlusion[0].tracks.filter(t=>t.status==='observed').sort((a,b)=>a.box.x-b.box.x);
 assert.equal(initialTracks.length,2);
 const [targetId,otherId]=initialTracks.map(t=>t.id);
 for(let i=0;i<occlusion.length;i++){
  const f=occlusion[i],visible=f.tracks.filter(t=>t.status==='observed');
  assert.equal(f.detections.length,i===2?1:2);
  assert.equal(visible.length,i===2?1:2);
  const other=visible.find(t=>t.id===otherId);
  assert.ok(other&&other.box.x+other.box.width/2>.5,'Distractor identity must remain on right');
  const target=f.tracks.find(t=>t.id===targetId);
  assert.ok(target,'Target identity must be retained during short loss');
  assert.equal(target.status,i===2?'lost':'observed');
  if(i!==2)assert.ok(target.box.x+target.box.width/2<.5,'Reacquired target must be on left');
 }
 assert.equal(blocked.length,0,'Unexpected external requests: '+blocked.join(', '));
 const crossing=await page.evaluate(async()=>{
  const image=new Image();image.src='./vendor/validation/astronaut.png';await image.decode();
  const c=document.createElement('canvas');c.width=1024;c.height=768;const ctx=c.getContext('2d');
  const detector=window.VXTDetectionV2.createDetector(),tracker=window.VXTDetectionV2.createTracker();
  const frames=[];
  for(let i=0;i<9;i++){
   ctx.fillStyle='#ddd';ctx.fillRect(0,0,c.width,c.height);
   ctx.drawImage(image,48+i*64,24,320,320);
   ctx.save();ctx.translate(976-i*64,416);ctx.scale(-1,1);ctx.drawImage(image,0,0,320,320);ctx.restore();
   const start=performance.now(),detections=await detector.detect(c,{deep:false});
   const tracks=tracker.update(detections,i*.2);frames.push({detections,tracks,ms:performance.now()-start});
  }
  return frames;
 });
 console.log('Crossing fixture results: '+JSON.stringify(crossing));
 let crossingIds;const centers=[];
 for(const f of crossing){
  const observed=f.tracks.filter(t=>t.status==='observed').sort((a,b)=>a.box.y-b.box.y);
  assert.equal(f.detections.length,2,'Expected two people during projected crossing');
  assert.equal(observed.length,2,'Expected two observed tracks');
  assert.ok(observed[0].box.y+observed[0].box.height/2<.5&&observed[1].box.y+observed[1].box.height/2>.5,'Expected separate vertical lanes');
  const ids=observed.map(t=>t.id);
  if(!crossingIds)crossingIds=ids;else assert.deepEqual(ids,crossingIds,'Identity changed during projected crossing');
  centers.push(observed.map(t=>t.box.x+t.box.width/2));
 }
 assert.ok(centers[0][0]<centers[0][1]&&centers.at(-1)[0]>centers.at(-1)[1],'People must exchange horizontal order');
 assert.equal(blocked.length,0,'Unexpected external requests: '+blocked.join(', '));
 const robustness=await page.evaluate(async()=>{
 const image=new Image();image.src='./vendor/validation/astronaut.png';await image.decode();
 const c=document.createElement('canvas');c.width=1280;c.height=720;const ctx=c.getContext('2d');
 const detector=window.VXTDetectionV2.createDetector();const results=[];
 for(const size of [320,160,96,64]){
  ctx.fillStyle='#ddd';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,720,240,size,size);
  for(const deep of [false,true]){const start=performance.now(),detections=await detector.detect(c,{deep});results.push({size,deep,ms:performance.now()-start,detections});}
 }
 const tracker=window.VXTDetectionV2.createTracker();const camera=[];
 for(let i=0;i<4;i++){
  const size=320+i*16;ctx.fillStyle='#ddd';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,320+i*32,160,size,size);
  const start=performance.now(),detections=await detector.detect(c,{deep:false});const tracks=tracker.update(detections,i*.2,{x:i?32/1280:0,y:0});camera.push({detections,tracks,ms:performance.now()-start});
 }
 return {results,camera};
 });
 console.log('Robustness fixture results: '+JSON.stringify(robustness));
 assert.equal(blocked.length,0,'Unexpected external requests');
 const cameraIds=robustness.camera.map(f=>{const observed=f.tracks.filter(t=>t.status==='observed');assert.equal(observed.length,1);return observed[0].id;});
 assert.ok(cameraIds.every(id=>id===cameraIds[0]),'Identity changed during translation and scale change');
 for(const size of [320,160,96,64]){
 const f=robustness.results.find(r=>r.size===size&&r.deep);
 assert.equal(f.detections.length,1,'Expected one person at fixture size '+size);
 const b=f.detections[0];assert.ok(b.x+b.width/2>=720/1280&&b.x+b.width/2<=(720+size)/1280&&b.y+b.height/2>=240/720&&b.y+b.height/2<=(240+size)/720,'Detection outside fixture');
 }
}finally{await browser.close();}
