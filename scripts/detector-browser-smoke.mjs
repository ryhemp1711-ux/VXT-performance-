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
}finally{await browser.close();}
