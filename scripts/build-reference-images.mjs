import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const dir=new URL('../public/reference-images/',import.meta.url);
await mkdir(dir,{recursive:true});
const local=JSON.parse(await readFile(new URL('../src/exercises.json',import.meta.url),'utf8'));
for(const e of local){
 const input=new URL('../public/media/'+e.slug+'.mp4',import.meta.url).pathname;
 const output=new URL(e.slug+'.jpg',dir).pathname;
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-ss','0.4','-i',input,'-frames:v','1','-vf','scale=480:-2','-q:v','4',output]);
 const bytes=await readFile(output);if(bytes.length<100)throw Error('Empty video reference: '+e.slug);
}
const ids=['Stomach_Vacuum','Bodyweight_Squat','Butt_Lift_Bridge','Pushups','Dead_Bug','Bent_Over_Two-Dumbbell_Row','Dumbbell_Bicep_Curl','Band_Pull_Apart'];
for(const id of ids)for(const i of [0,1]){
 const url='https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'+id+'/'+i+'.jpg';
 const res=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!res.ok)throw Error('Missing reference image: '+url);
 const data=new Uint8Array(await res.arrayBuffer());if(data.length<100||data[0]!==255||data[1]!==216)throw Error('Invalid JPEG: '+url);
 await writeFile(new URL(id+'-'+i+'.jpg',dir),data);
}
// Original schematic key poses, not photographs or clinically verified form assessments.
const pose=(head,segments,gear='')=>'<g stroke="#25375f" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round">'+gear+segments.map(p=>'<polyline points="'+p+'"/>').join('')+'</g><circle cx="'+head[0]+'" cy="'+head[1]+'" r="13" fill="#f2b18d" stroke="#25375f" stroke-width="3"/>';
const sheet=(a,b)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 220" role="img"><rect width="480" height="220" fill="#eef2f7"/><path d="M240 18v184" stroke="#cbd4e4"/><g transform="translate(0 0)">'+a+'</g><g transform="translate(240 0)">'+b+'</g><path d="M20 186h200M260 186h200" stroke="#9aa8c1" stroke-width="2"/><g font-family="sans-serif" font-size="13" fill="#25375f"><text x="18" y="207">1</text><text x="258" y="207">2</text></g></svg>';
const drawings={
 'starter-bird-dog':sheet(pose([65,88],['81,105 137,112 162,146 162,181','81,105 77,146 77,181','137,112 130,148 106,148']),pose([65,88],['81,105 137,112 185,109 215,105','81,105 40,105 13,105','81,105 90,146 90,181','137,112 140,148 114,148'])),
 'starter-wall-pushup':sheet(pose([102,66],['117,83 96,130 62,180','117,83 171,84 199,84'], '<path d="M205 28v156" stroke="#a8b4cb" stroke-width="6"/>'),pose([151,70],['163,86 109,134 62,180','163,86 159,119 199,84'],'<path d="M205 28v156" stroke="#a8b4cb" stroke-width="6"/>')),
 'starter-sit-to-stand':sheet(pose([110,60],['113,78 111,133 159,133 157,181','113,78 153,105 178,105'],'<path d="M64 96v89 M64 135h59v50" stroke="#a8b4cb" stroke-width="6"/>'),pose([143,44],['143,62 136,113 150,148 157,181','143,62 164,99 182,113'],'<path d="M64 96v89 M64 135h59v50" stroke="#a8b4cb" stroke-width="6"/>'))
};
for(const [slug,svg] of Object.entries(drawings))await writeFile(new URL(slug+'.svg',dir),svg);
await writeFile(new URL('sources.txt',dir),'Local frames: existing bundled demo videos. Free Exercise DB: https://github.com/yuhonas/free-exercise-db (repository describes data as public domain/Unlicense). Three original schematic images: no external media. External video thumbnails are linked, not redistributed.\n');
console.log('REFERENCE ASSETS: '+local.length+' extracted frames, '+ids.length*2+' sourced photos, '+Object.keys(drawings).length+' original schematic pairs.');
