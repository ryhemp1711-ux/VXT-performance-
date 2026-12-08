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

}finally{await browser.close();}
