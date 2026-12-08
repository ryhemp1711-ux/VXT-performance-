(function(root){
'use strict';
// Independent person detector. Coordinates are normalized to the original image.
function createDetector(){
 let modelPromise;
 return {async detect(canvas){
 if(!modelPromise)modelPromise=(async()=>{
 const {FilesetResolver,ObjectDetector}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
 const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
 return ObjectDetector.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float32/1/efficientdet_lite0.tflite',delegate:'CPU'},runningMode:'IMAGE',categoryAllowlist:['person'],scoreThreshold:.35,maxResults:30});
 })().catch(e=>{modelPromise=null;throw e;});
 const model=await modelPromise;
 const w=canvas.width,h=canvas.height;
 return model.detect(canvas).detections.flatMap(d=>{
 const b=d.boundingBox,x=Math.max(0,b.originX/w),y=Math.max(0,b.originY/h),r=Math.min(1,(b.originX+b.width)/w),bottom=Math.min(1,(b.originY+b.height)/h);
 return r>x&&bottom>y?[{x,y,width:r-x,height:bottom-y,score:d.categories[0].score}]:[];
 });
 }};
}
function center(b){return [b.x+b.width/2,b.y+b.height/2];}
function iou(a,b){const area=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));return area/(a.width*a.height+b.width*b.height-area);}
function createTracker({maxGap=.6,ambiguity=.12}={}){
 let tracks=[],nextId=1,lastTime=-Infinity;
 return {update(detections,time){
 if(!Number.isFinite(time)||time<=lastTime)throw Error('Tracking timestamps must increase.');
 lastTime=time;
 tracks=tracks.filter(t=>time-t.time<=maxGap);
 const boxes=detections.filter(b=>[b.x,b.y,b.width,b.height,b.score].every(Number.isFinite)&&b.width>0&&b.height>0&&b.x>=0&&b.y>=0&&b.x+b.width<=1.000001&&b.y+b.height<=1.000001);
 const pairs=[];
 for(const t of tracks){const dt=time-t.time,p={...t.box,x:t.box.x+t.vx*dt,y:t.box.y+t.vy*dt};
 for(let j=0;j<boxes.length;j++){const b=boxes[j],a=center(p),c=center(b),distance=Math.hypot(a[0]-c[0],a[1]-c[1])/Math.max(.025,p.height,b.height),scale=Math.abs(Math.log(b.height/p.height));
 if(distance<=1.2&&scale<=.8)pairs.push({t,j,cost:distance+.4*(1-iou(p,b))+.3*scale});
 }}
 pairs.sort((a,b)=>a.cost-b.cost);
 const used=new Set(),matched=new Set(),uncertain=new Set();
 for(const p of pairs){if(used.has(p.j)||matched.has(p.t.id))continue;
 if(pairs.some(q=>q!==p&&(q.t.id===p.t.id||q.j===p.j)&&Math.abs(q.cost-p.cost)<ambiguity)){uncertain.add(p.j);continue;}
 if(uncertain.has(p.j))continue;
 const b=boxes[p.j],a=center(p.t.box),c=center(b),dt=time-p.t.time;
 p.t.vx=.5*p.t.vx+.5*(c[0]-a[0])/dt;p.t.vy=.5*p.t.vy+.5*(c[1]-a[1])/dt;p.t.box=b;p.t.time=time;used.add(p.j);matched.add(p.t.id);
 }
 for(let j=0;j<boxes.length;j++)if(!used.has(j)&&!uncertain.has(j)&&!pairs.some(p=>p.j===j)){const t={id:nextId++,box:boxes[j],time,vx:0,vy:0};tracks.push(t);matched.add(t.id);}
 return tracks.map(t=>({id:t.id,box:{...t.box},status:matched.has(t.id)?'observed':'lost',lastSeen:t.time}));
 }};
}
function crop(box,width,height,padding=1.5){
 const size=Math.min(Math.max(width,height),Math.max(box.width*width,box.height*height)*padding),w=Math.min(width,size),h=Math.min(height,size),[cx,cy]=center(box);
 return {x:Math.max(0,Math.min(width-w,cx*width-w/2))/width,y:Math.max(0,Math.min(height-h,cy*height-h/2))/height,width:w/width,height:h/height};
}
const api={createDetector,createTracker,crop};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VXTDetectionV2=api;
})(globalThis);
