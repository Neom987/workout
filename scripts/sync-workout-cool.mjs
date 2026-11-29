import {mkdir,writeFile} from 'node:fs/promises';
const endpoint='https://workout.cool/api/exercises/all';
const output=new URL('../public/workout-cool/catalog.csv',import.meta.url);
const rows=new Map();
let expected, totalPages;
for(let page=1;page<=100;page++){
 const url=new URL(endpoint);url.searchParams.set('page',String(page));url.searchParams.set('limit','100');
 let response;
 for(let retry=0;retry<2;retry++){
  try{response=await fetch(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(25000)});if(response.ok)break;}catch(e){if(retry===1)throw e;}
  if(retry===0)await new Promise(resolve=>setTimeout(resolve,1000));
 }
 if(!response?.ok)throw Error('Workout.cool returned HTTP '+(response?.status??'unknown'));
 const body=await response.json();
 if(!Array.isArray(body.data)||!Number.isSafeInteger(body.pagination?.totalCount)||!Number.isSafeInteger(body.pagination?.totalPages))throw Error('Unexpected source response');
 if(page===1){expected=body.pagination.totalCount;totalPages=body.pagination.totalPages;if(expected<1044||totalPages>100||totalPages<1)throw Error('Unexpected catalog size: '+expected);}
 if(body.pagination.totalCount!==expected||body.pagination.totalPages!==totalPages)throw Error('Catalog changed during fetch; retry build');
 for(const item of body.data){
  if(!item.id||!(item.name||item.nameEn)||rows.has(item.id))throw Error('Missing or duplicate exercise ID');
  const attrs=(name)=>[...new Set((item.attributes??[]).filter(a=>a.attributeName?.name===name).map(a=>a.attributeValue?.value).filter(Boolean))].join(';');
  // Only names, factual classifications and links. No hosted video, thumbnail or instructions are copied.
  let link='';
  try{const u=new URL(item.fullVideoUrl);if(u.protocol==='https:'&&['www.youtube.com','youtube.com','www.youtube-nocookie.com','youtu.be'].includes(u.hostname))link=u.href;}catch{}
  rows.set(item.id,[item.id,item.name||item.nameEn,item.nameEn||'', '', attrs('PRIMARY_MUSCLE'),attrs('SECONDARY_MUSCLE'),attrs('EQUIPMENT'),attrs('TYPE'),attrs('MECHANICS_TYPE'),item.difficulty||item.level||attrs('DIFFICULTY')||attrs('LEVEL'),link]);
 }
 if(page===totalPages)break;
 await new Promise(resolve=>setTimeout(resolve,150));
}
if(rows.size!==expected)throw Error('Incomplete catalog: '+rows.size+'/'+expected);
const header=['id','name','name_en','name_zh','primary_muscles','secondary_muscles','equipment','type','mechanics_type','difficulty','full_video_url'];
const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
await mkdir(new URL('../public/workout-cool/',import.meta.url),{recursive:true});
await writeFile(output,[header.join(','),...[...rows.values()].map(row=>row.map(quote).join(','))].join('\n')+'\n');
console.log('Synced '+rows.size+' unique Workout.cool exercise records; '+[...rows.values()].filter(r=>r.at(-1)).length+' YouTube links. No media downloaded.');
