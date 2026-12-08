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
