import {readFile,writeFile,mkdir} from 'node:fs/promises';
const {entries}=JSON.parse(await readFile(new URL('../public/workout-cool/catalog.json',import.meta.url),'utf8'));
const urls=new Map();
for(const e of entries)if(e.reference?.url?.startsWith('https://')){const list=urls.get(e.reference.url)??[];list.push(e.slug);urls.set(e.reference.url,list);}
const list=[...urls.entries()];const results=[];const deadline=Date.now()+120000;
async function probe(url,ids){
 if(Date.now()>deadline)return {url,ids,status:'unverified',reason:'audit time budget'};
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'follow'});
  const type=response.headers.get('content-type')??'';
  if(!response.ok){await response.body?.cancel();return {url,ids,status:'failed',reason:'HTTP '+response.status};}
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(!type.startsWith('image/')||bytes.length<500||bytes[0]!==255||bytes[1]!==216)return {url,ids,status:'failed',reason:'not a JPEG reference image'};
  // hqdefault should not resolve to the tiny default unavailable thumbnail.
  let width=0,height=0;for(let i=2;i+8<bytes.length;){if(bytes[i]!==255){i++;continue;}const marker=bytes[i+1];if(marker===0xd9||marker===0xda)break;if(marker===0xff){i++;continue;}const size=bytes[i+2]*256+bytes[i+3];if([0xc0,0xc1,0xc2,0xc3].includes(marker)){height=bytes[i+5]*256+bytes[i+6];width=bytes[i+7]*256+bytes[i+8];break;}if(size<2)break;i+=2+size;}
  if(width<240||height<160)return {url,ids,status:'failed',reason:'small or invalid reference '+width+'x'+height};
  return {url,ids,status:'ok',width,height};
 }catch(error){return {url,ids,status:'unverified',reason:String(error?.message??error)};}
}
// Avoid hammering a source if its host cannot be reached from the runner.
const sample=await Promise.all(list.slice(0,12).map(([url,ids])=>probe(url,ids)));results.push(...sample);
if(sample.every(x=>x.status==='unverified')){
 for(const [url,ids] of list.slice(12))results.push({url,ids,status:'unverified',reason:'source unreachable from runner'});
}else{
 let next=12;await Promise.all(Array.from({length:12},async()=>{while(next<list.length){const [url,ids]=list[next++];results.push(await probe(url,ids));}}));
}
const counts={ok:0,failed:0,unverified:0};const recordCounts={ok:0,failed:0,unverified:0};
for(const r of results){counts[r.status]++;recordCounts[r.status]+=r.ids.length;}
await mkdir(new URL('../smoke-results/',import.meta.url),{recursive:true});
await writeFile(new URL('../smoke-results/reference-link-audit.json',import.meta.url),JSON.stringify({distinctUrls:list.length,counts,recordCounts,results},null,2));
console.log('REMOTE REFERENCE AUDIT '+JSON.stringify({distinctUrls:list.length,counts,recordCounts}));
if(counts.failed||counts.unverified)console.warn('Some remote images failed or could not be verified; see report. URL coverage is not visual verification.');
