const test=require('node:test');
const assert=require('node:assert/strict');
const {createTracker,crop}=require('../preview/biomechanics/athlete-detection-v2.js');
const b=(x,y,w=.1,h=.2)=>({x,y,width:w,height:h,score:.9});
test('tracks motion in both axes and changing scale',()=>{
 for(const [dx,dy] of [[.02,0],[-.02,0],[0,.02],[0,-.02]]){
 const t=createTracker(),id=t.update([b(.4,.4)],0)[0].id;
 const result=t.update([b(.4+dx,.4+dy,.11,.22)],.1);
 assert.equal(result[0].id,id);assert.equal(result[0].status,'observed');
 }
});
test('maintains distinct IDs and marks missing observations',()=>{
 const t=createTracker(),a=t.update([b(.1,.2),b(.7,.2)],0);
 const r=t.update([b(.72,.2)],.1);
 assert.equal(r.find(x=>x.id===a[0].id).status,'lost');
 assert.equal(r.find(x=>x.id===a[1].id).status,'observed');
 assert.equal(t.update([],1).length,0);
});
test('ambiguous overlap is not reported as a confident observation',()=>{
 const t=createTracker();t.update([b(.3,.3),b(.4,.3)],0);
 assert.ok(t.update([b(.35,.3)],.1).every(x=>x.status==='lost'));
});
test('crop contains the detected box at image edges across orientations',()=>{
 for(const [w,h] of [[1920,1080],[1080,1920],[640,640]])for(const box of [b(0,0),b(.9,.8),b(.1,.1,.8,.7)]){
 const c=crop(box,w,h);assert.ok(c.x>=0&&c.y>=0&&c.x+c.width<=1.000001&&c.y+c.height<=1.000001);
 assert.ok(c.x<=box.x+1e-8&&c.y<=box.y+1e-8&&c.x+c.width>=box.x+box.width-1e-8&&c.y+c.height>=box.y+box.height-1e-8);
 }
});
test('rejects non-increasing timestamps',()=>{const t=createTracker();t.update([],1);assert.throws(()=>t.update([],1));});

const {scanTiles,suppress,appearanceDistance}=require('../preview/biomechanics/athlete-detection-v2.js');
test('tiles cover entire image in portrait and landscape',()=>{
 for(const [w,h] of [[1920,1080],[1080,1920]]){
 const tiles=scanTiles(w,h);
 for(let x=0;x<=10;x++)for(let y=0;y<=10;y++)assert.ok(tiles.some(t=>x/10>=t.x-1e-8&&x/10<=t.x+t.width+1e-8&&y/10>=t.y-1e-8&&y/10<=t.y+t.height+1e-8));
 }
});
test('duplicate detections retain higher confidence',()=>{assert.deepEqual(suppress([b(.1,.1),{...b(.1,.1),score:.95},b(.7,.7)]).map(x=>x.score),[.95,.9]);});
test('appearance distinguishes otherwise ambiguous matches',()=>{
 const a=Array(64).fill(0),z=Array(64).fill(0);a[0]=1;z[63]=1;
 assert.equal(appearanceDistance(a,z),1);assert.equal(appearanceDistance(a,a),0);
 const t=createTracker();const first=t.update([{...b(.3,.3),appearance:a},{...b(.4,.3),appearance:z}],0);
 const next=t.update([{...b(.35,.3),appearance:z}],.1);
 assert.equal(next.find(x=>x.id===first[1].id).status,'observed');
 assert.equal(next.find(x=>x.id===first[0].id).status,'lost');
});

const {estimateMotion,shouldDeepScan}=require('../preview/biomechanics/athlete-detection-v2.js');
test('camera translation preserves track identity',()=>{
 const t=createTracker(),id=t.update([b(.1,.2)],0)[0].id;
 const r=t.update([b(.4,.2)],.1,{x:.3,y:0});assert.equal(r[0].id,id);assert.equal(r[0].status,'observed');
});
test('motion estimation recovers synthetic translation and rejects blank frames',()=>{
 const width=64,height=48,data=Float32Array.from({length:width*height},(_,i)=>(i*73+Math.floor(i/width)*19+i*i*13)%251);
 const shifted=new Float32Array(data.length);for(let y=0;y<height-2;y++)for(let x=0;x<width-3;x++)shifted[(y+2)*width+x+3]=data[y*width+x];
 const m=estimateMotion({width,height,data},{width,height,data:shifted});assert.equal(m.reliable,true);assert.equal(m.x,3/width);assert.equal(m.y,2/height);
 const blank={width,height,data:new Float32Array(data.length)};assert.equal(estimateMotion(blank,blank).reliable,false);
});
test('deep scan schedule includes first frame and lost targets',()=>{assert.equal(shouldDeepScan(0,true),true);assert.equal(shouldDeepScan(1,true),false);assert.equal(shouldDeepScan(5,true),true);assert.equal(shouldDeepScan(1,false),true);});

test('clipped tile fragments do not duplicate a full-frame person',()=>{
 const full={...b(.3,.2,.2,.5),source:'full',score:.8};
 const fragments=[{...b(.32,.21,.16,.19),source:'tile',clipped:true,score:.95},{...b(.34,.48,.12,.2),source:'tile',clipped:true,score:.91}];
 assert.deepEqual(suppress([full,...fragments]),[full]);
});
test('separate full-frame people survive overlapping tile fragments',()=>{
 const a={...b(.2,.2,.2,.5),source:'full'},z={...b(.34,.2,.2,.5),source:'full'};
 const fragment={...b(.21,.22,.13,.18),source:'tile',clipped:true,score:.99};
 assert.deepEqual(suppress([a,z,fragment]),[a,z]);
});
test('unmatched distant tile detection is retained',()=>{
 const distant={...b(.8,.2,.03,.08),source:'tile',clipped:false};
 assert.deepEqual(suppress([distant]),[distant]);
});
