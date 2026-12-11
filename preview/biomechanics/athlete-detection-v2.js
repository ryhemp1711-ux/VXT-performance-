(function(root){
'use strict';
// Independent person detector. Coordinates are normalized to the original image.
function createDetector({multiScale=true}={}){
 let modelPromise;
 return {async detect(canvas,{deep=multiScale}={}){
 if(!modelPromise)modelPromise=(async()=>{
 const {FilesetResolver,ObjectDetector}=await import('./vendor/mediapipe/vision_bundle.mjs');
 const files=await FilesetResolver.forVisionTasks('./vendor/mediapipe/wasm');
 return ObjectDetector.createFromOptions(files,{baseOptions:{modelAssetPath:'./vendor/mediapipe/efficientdet_lite0.tflite',delegate:'CPU'},runningMode:'IMAGE',categoryAllowlist:['person'],scoreThreshold:.35,maxResults:30});
 })().catch(e=>{modelPromise=null;throw Error('Local detector assets unavailable or initialization failed. Run npm run prepare:detector before serving VXT. '+e.message);});
 const model=await modelPromise;
 const w=canvas.width,h=canvas.height;
 const scan=(input,tile)=>model.detect(input).detections.flatMap(d=>{
 const b=d.boundingBox,x=Math.max(0,b.originX/input.width),y=Math.max(0,b.originY/input.height),r=Math.min(1,(b.originX+b.width)/input.width),bottom=Math.min(1,(b.originY+b.height)/input.height);
 return r>x&&bottom>y?[{x:tile.x+x*tile.width,y:tile.y+y*tile.height,width:(r-x)*tile.width,height:(bottom-y)*tile.height,score:d.categories[0].score,source:tile.width===1?'full':'tile',clipped:tile.width!==1&&(x<=.02||y<=.02||r>=.98||bottom>=.98)}]:[];
 });
 const candidates=scan(canvas,{x:0,y:0,width:1,height:1});
 if(deep){const tileCanvas=document.createElement('canvas');for(const tile of scanTiles(w,h)){tileCanvas.width=Math.round(tile.width*w);tileCanvas.height=Math.round(tile.height*h);if(!tileCanvas.width||!tileCanvas.height)continue;tileCanvas.getContext('2d').drawImage(canvas,tile.x*w,tile.y*h,tile.width*w,tile.height*h,0,0,tileCanvas.width,tileCanvas.height);candidates.push(...scan(tileCanvas,tile));}}
 const ctx=canvas.getContext('2d',{willReadFrequently:true});return suppress(candidates).map(b=>({...b,appearance:signature(ctx,w,h,b)}));
 }};
}
function scanTiles(w,h){const out=[];for(const scale of [.6,.35]){if(Math.min(w,h)*scale<96)continue;const n=Math.ceil((1-scale)/(scale*.7))+1;for(let i=0;i<n;i++)for(let j=0;j<n;j++)out.push({x:i*(1-scale)/(n-1),y:j*(1-scale)/(n-1),width:scale,height:scale});}return out;}
// Prefer complete observations to tile-edge fragments; never merge on containment alone.
function suppress(boxes){
 const rank=b=>b.source==='full'?2:b.clipped?0:1;
 const kept=[];
 for(const b of [...boxes].sort((a,b)=>rank(b)-rank(a)||b.score-a.score)){
  if(kept.some(k=>{
   if(iou(k,b)>.5)return true;
   if(b.source!=='tile'||!b.clipped||k.clipped)return false;
   const overlap=Math.max(0,Math.min(k.x+k.width,b.x+b.width)-Math.max(k.x,b.x))*Math.max(0,Math.min(k.y+k.height,b.y+b.height)-Math.max(k.y,b.y));
   const [kx,ky]=center(k),[bx,by]=center(b);
   return overlap/(b.width*b.height)>=.85&&b.width*b.height<=.75*k.width*k.height&&Math.abs(kx-bx)<=.35*k.width&&Math.abs(ky-by)<=.5*k.height;
  }))continue;
  kept.push(b);
 }
 return kept;
}
function signature(ctx,w,h,b){const x=Math.floor((b.x+b.width*.25)*w),y=Math.floor((b.y+b.height*.2)*h),rw=Math.min(w-x,Math.floor(b.width*w*.5)),rh=Math.min(h-y,Math.floor(b.height*h*.5));if(rw<4||rh<4)return null;const d=ctx.getImageData(x,y,rw,rh).data,hist=Array(64).fill(0);for(let i=0;i<d.length;i+=4)hist[(d[i]>>6)*16+(d[i+1]>>6)*4+(d[i+2]>>6)]++;return hist.map(v=>v/(d.length/4));}
function appearanceDistance(a,b){if(!a||!b||a.length!==64||b.length!==64)return null;return a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/2;}
function center(b){return [b.x+b.width/2,b.y+b.height/2];}
function iou(a,b){const area=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));return area/(a.width*a.height+b.width*b.height-area);}
function createTracker({maxGap=.6,ambiguity=.12}={}){
 let tracks=[],nextId=1,lastTime=-Infinity;
 return {update(detections,time,motion={x:0,y:0}){
 if(!Number.isFinite(time)||time<=lastTime)throw Error('Tracking timestamps must increase.');
 lastTime=time;
 if(Number.isFinite(motion.x)&&Number.isFinite(motion.y))for(const t of tracks){t.box={...t.box,x:t.box.x+motion.x,y:t.box.y+motion.y};}
 tracks=tracks.filter(t=>time-t.time<=maxGap);
 const boxes=detections.filter(b=>[b.x,b.y,b.width,b.height,b.score].every(Number.isFinite)&&b.width>0&&b.height>0&&b.x>=0&&b.y>=0&&b.x+b.width<=1.000001&&b.y+b.height<=1.000001);
 const pairs=[];
 for(const t of tracks){const dt=time-t.time,p={...t.box,x:t.box.x+t.vx*dt,y:t.box.y+t.vy*dt};
 for(let j=0;j<boxes.length;j++){const b=boxes[j],a=center(p),c=center(b),distance=Math.hypot(a[0]-c[0],a[1]-c[1])/Math.max(.025,p.height,b.height),scale=Math.abs(Math.log(b.height/p.height));
 const appearance=appearanceDistance(t.box.appearance,b.appearance);if(distance<=1.2&&scale<=.8&&(appearance===null||appearance<=.8))pairs.push({t,j,cost:distance+.4*(1-iou(p,b))+.3*scale+(appearance===null?0:1.2*appearance)});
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
// Estimate global translation from a downsampled grayscale image, excluding people.
// Reject weak or ambiguous matches rather than compensating on unreliable evidence.
function estimateMotion(previous,current,excluded=[]){
 if(!previous||previous.width!==current.width||previous.height!==current.height)return {x:0,y:0,reliable:false};
 const w=current.width,h=current.height,a=previous.data,b=current.data, scores=[];
 for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){
 let error=0,n=0,texture=0;
 for(let y=8;y<h-8;y+=3)for(let x=8;x<w-8;x+=3){
 if(excluded.some(q=>x/w>=q.x&&x/w<=q.x+q.width&&y/h>=q.y&&y/h<=q.y+q.height))continue;
 const i=y*w+x,j=(y+dy)*w+x+dx;error+=Math.abs(a[i]-b[j]);texture+=Math.abs(a[i]-a[i+1]);n++;
 }
 if(n>=30&&texture/n>3)scores.push({dx,dy,error:error/n});
 }
 scores.sort((a,b)=>a.error-b.error);const best=scores[0],second=scores[1];
 if(!best||!second||best.error>25||second.error-best.error<1)return {x:0,y:0,reliable:false};
 return {x:best.dx/w,y:best.dy/h,reliable:true};
}
function shouldDeepScan(index,observed,interval=5){return index%interval===0||!observed;}
function crop(box,width,height,padding=1.5){
 const size=Math.min(Math.max(width,height),Math.max(box.width*width,box.height*height)*padding),w=Math.min(width,size),h=Math.min(height,size),[cx,cy]=center(box);
 return {x:Math.max(0,Math.min(width-w,cx*width-w/2))/width,y:Math.max(0,Math.min(height-h,cy*height-h/2))/height,width:w/width,height:h/height};
}
const api={createDetector,createTracker,crop,scanTiles,suppress,appearanceDistance,estimateMotion,shouldDeepScan};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VXTDetectionV2=api;
})(globalThis);
