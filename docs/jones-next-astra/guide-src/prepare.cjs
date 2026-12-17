const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('fs');
const chapters=require('./pages.json'),themes=require('./motifs.json'),assets='../../../minitool/assets/';
const shots=chapters.flatMap(c=>c[3].flatMap(row=>[row[1],row[4]]));
if(new Set(shots).size!==80)throw Error('duplicates');
const extras={'ridge':assets+'photos/ridge.webp','powder':assets+'photos/103.webp','top':assets+'tops/mens-howler.webp','base':assets+'boards/mens-howler.webp','tech':assets+'xray/mens-howler.webp','map':assets+'home/jonestopia-map.webp','quiz':assets+'photos/72.webp'};
const thumbs=[];
for(const s of shots)thumbs.push(['screen',s.replace('/','-'),'screens/'+s+'.png'])
thumbs.push(['screen','gear-trio-half','screens/gear/trio-half.png'])
for(const [n] of themes)for(const v of ['single','private','compare'])thumbs.push(['poster',n+'-'+v,n==='air'&&v==='compare'?'posters/custom-lineup.jpg':'posters/'+n+'-'+v+'.jpg'])
for(const v of ['felt-long','cable-long','leap-kid'])thumbs.push(['poster',v,'posters/'+v+'.jpg']);
for(const [k,path] of Object.entries(extras))thumbs.push([['top','base','tech'].includes(k)?'png':'image',k,path])
;(async()=>{
for(const label of ['hi','lite'])fs.mkdirSync('tmp/'+label,{recursive:true});
for(const [kind,n,path] of thumbs){
 const img=await loadImage(path);
 if(kind==='screen'&&(img.width!==780||img.height!==1688))throw Error(path);
 for(const label of ['hi','lite']){
  const hi=label==='hi',size=kind==='poster'?(hi?840:522):kind==='screen'?(hi?714:474):kind==='image'?(hi?1120:810):Math.min(hi?275:206,img.width);
  const W=Math.min(size,img.width),H=Math.round(W*img.height/img.width);
  const ctx=createCanvas(W,H).getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,W,H)
  const png=kind==='png',quality=kind==='screen'?(hi?94:83):(hi?92:80);
  const dest='tmp/'+label+'/'+n+(png?'.png':'.jpg');
  fs.writeFileSync(dest,png?ctx.canvas.toBuffer('image/png'):ctx.canvas.toBuffer('image/jpeg',quality))
  ctx.canvas.width=1
 }
}
for (const dir of ['tmp/hi','tmp/lite'])console.log(dir,fs.readdirSync(dir).length,fs.readdirSync(dir).reduce((s,f)=>s+fs.statSync(dir+'/'+f).size,0))
})()
