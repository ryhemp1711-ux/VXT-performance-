// Node 22+. Build-time network access only; runtime assets are same-origin.
import {mkdir,writeFile,readFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../preview/biomechanics/vendor/mediapipe/',import.meta.url));
const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/';
const assets={
 'vision_bundle.mjs':base+'vision_bundle.mjs',
 'wasm/vision_wasm_internal.js':base+'wasm/vision_wasm_internal.js',
 'wasm/vision_wasm_internal.wasm':base+'wasm/vision_wasm_internal.wasm',
 'wasm/vision_wasm_nosimd_internal.js':base+'wasm/vision_wasm_nosimd_internal.js',
 'wasm/vision_wasm_nosimd_internal.wasm':base+'wasm/vision_wasm_nosimd_internal.wasm',
 'efficientdet_lite0.tflite':'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float32/1/efficientdet_lite0.tflite'
};
const hash=b=>createHash('sha256').update(b).digest('hex');
const validate=(name,b)=>{if(b.length<1000)throw Error('Asset too small: '+name);if(name.endsWith('.wasm')&&b.subarray(0,4).toString('hex')!=='0061736d')throw Error('Invalid WASM: '+name);if(name.endsWith('.tflite')&&b.subarray(4,8).toString()!=='TFL3')throw Error('Invalid TFLite model');if(name.endsWith('.js')||name.endsWith('.mjs')){if(/^\s*</.test(b.toString('utf8',0,100)))throw Error('Unexpected HTML: '+name);}};
if(process.argv.includes('--verify')){
 const manifest=JSON.parse(await readFile(path.join(root,'manifest.json'),'utf8'));
 for(const [name,url] of Object.entries(assets)){const b=await readFile(path.join(root,name));validate(name,b);if(manifest.assets[name]?.sha256!==hash(b)||manifest.assets[name]?.url!==url)throw Error('Asset mismatch: '+name);}
 console.log('All local detector assets verified.');
}else{
 const manifest={runtime:'0.10.21',model:'efficientdet_lite0/float32/1',assets:{}};
 for(const [name,url] of Object.entries(assets)){
 const response=await fetch(url,{signal:AbortSignal.timeout(120000)});if(!response.ok)throw Error(name+': HTTP '+response.status);
 const b=Buffer.from(await response.arrayBuffer());validate(name,b);const dest=path.join(root,name);await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest+'.tmp',b);await rename(dest+'.tmp',dest);manifest.assets[name]={url,bytes:b.length,sha256:hash(b)};console.log(name,b.length);
 }
 await writeFile(path.join(root,'manifest.json.tmp'),JSON.stringify(manifest,null,2));await rename(path.join(root,'manifest.json.tmp'),path.join(root,'manifest.json'));
}
