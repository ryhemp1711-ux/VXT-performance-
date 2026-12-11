const test=require('node:test'),assert=require('node:assert/strict');
test('benchmark scores misses, false positives and target identity changes',async()=>{
 const {score}=await import('../scripts/detection-benchmark.mjs');
 const b={x:.1,y:.2,width:.2,height:.4},other={x:.7,y:.2,width:.2,height:.4};
 const labels={targetId:'a',frames:[0,1,2].map(time=>({time,people:[{...b,id:'a'}]}))};
 const report={status:'complete',frames:[{time:0,detections:[b,other],tracks:[{id:1,box:b,status:'observed'}],target:1,ms:10},{time:1,detections:[],tracks:[{id:1,box:b,status:'lost'}],target:1,ms:20},{time:2,detections:[b],tracks:[{id:2,box:b,status:'observed'}],target:1,ms:30}]};
 const s=score(report,labels);assert.equal(s.tp,2);assert.equal(s.fp,1);assert.equal(s.fn,1);assert.equal(s.precision,2/3);assert.equal(s.recall,2/3);assert.equal(s.continuity,1/3);assert.equal(s.identitySwitches,1);assert.equal(s.p95Ms,30);
 assert.throws(()=>score({...report,status:'canceled'},labels),/Incomplete/);
});

test('benchmark rejects cherry-picked, repeated and malformed annotations',async()=>{
 const {score}=await import('../scripts/detection-benchmark.mjs');
 const b={x:.1,y:.2,width:.2,height:.4,id:'a'};
 const frames=[0,1].map(time=>({time,people:[b]}));
 const report={status:'complete',frames:[0,1].map(time=>({time,detections:[b],tracks:[],ms:10}))};
 assert.throws(()=>score(report,{frames:frames.slice(0,1)}),/cover every/);
 assert.throws(()=>score(report,{frames:[frames[0],frames[0]]}),/Duplicate annotation/);
 assert.throws(()=>score(report,{frames:[frames[0],{time:1,people:[{...b,width:2}]}]}),/Invalid frame/);
 assert.throws(()=>score(report,{frames:[frames[0],{time:1,people:[b,b]}]}),/duplicate annotation identity/);
});

test('benchmark matches both people when greedy overlap would miss one',async()=>{
 const {score}=await import('../scripts/detection-benchmark.mjs');
 const b=x=>({x,y:.2,width:.3,height:.4});
 const people=[{...b(.2),id:'a'},{...b(.32),id:'b'}];
 const detections=[b(.24),b(.12)];
 const result=score({status:'complete',frames:[{time:0,detections,tracks:[],ms:10}]},{frames:[{time:0,people}]});
 assert.equal(result.tp,2);assert.equal(result.fp,0);assert.equal(result.fn,0);
});
