/* UI-02 选板卡 · 所有绘制单位为 1080×1440 导出像素。 */
(function (root) {
  'use strict';
  const { faces, name } = root.JonesUI;
  const INK='#151616', PAPER='#f6f4eb', FLAME='#ff4e18', BLUE='#113eac';
  const palettes=[
    {name:'追雪',en:'POWDER',base:PAPER,fg:INK,accent:FLAME},
    {name:'黑白山脊',en:'RIDGE',base:'#131516',fg:'#fcfcfa',accent:'#d9fb64',dark:true},
    {name:'山野地图',en:'ATLAS',base:'#e7eef5',fg:BLUE,accent:BLUE},
    {name:'日照金山',id:'alpine',base:'#10151d',fg:'#fff1d1',accent:'#ffad56',dark:true},
    {name:'刃线',id:'carve',base:'#f4f4ef',fg:'#151621',accent:'#e92a19'},
    {name:'逐日',id:'dusk',base:'#101969',fg:'#fff5eb',accent:'#ffbb62',dark:true},
    {name:'镜中焰',id:'air',base:'#1a0e22',fg:'#fff0de',accent:'#ff8163',dark:true},
    {name:'月下狼影',id:'polar',base:'#021c17',fg:'#fff4cf',accent:'#edc684',dark:true},
    {name:'凌空',id:'leap',font:'SnowLeap',base:'#faf9f3',fg:'#0c0c0c',accent:'#0c0c0c'},
    {name:'像素雪浪',id:'pixel',font:'SnowPixel',base:'#0b1710',fg:'#ccfad3',accent:'#c9ff47',dark:true},
    {name:'绒雪',id:'felt',font:'SnowFelt',base:'#f3e7cc',fg:'#122c46',accent:'#994319'},
    {name:'鸦羽',id:'raven',font:'SnowRaven',base:'#0b0a10',fg:'#eeeaf5',accent:'#c1bada',dark:true},
    {name:'霓虹缆车',id:'cable',font:'SnowCable',base:'#ffdaee',fg:'#2b1758',accent:'#731496'},
    {name:'岩角',id:'ibex',font:'SnowIbex',base:'#1a1511',fg:'#fae8c4',head:'#191412',accent:'#ff843c'}
  ];
  const scenes = palettes.map((p,i) => [p.id || ['balanced', 'stable', 'flexible'][i], p.name]);
  const defaults = {none:'balanced',short:'flexible',long:'stable'};
  const labels = {freeride:'道外野雪',all:'全山',carve:'刻滑',park:'公园',surf:'粉雪冲浪',piste:'机道练习',steep:'陡坡地形',
    amfs:'全山自由式',freestyle:'自由式',butter:'平花'};
  const pref = {none:'均衡',short:'灵活',long:'稳定'};
  function terrainLabel(style,split) {
    return (split && {all:'综合登滑',freeride:'野雪深粉',steep:'陡坡地形'}[style]) || labels[style];
  }
  function asset(src) {
    return new Promise((yes,no) => {
      const img = new Image();
      img.onload = () => yes(img);
      img.onerror = () => no(new Error('图片读取失败 '+src));
      img.src = src;
    });
  }
  function fonts(palette) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    const list=['400 80px Anton','700 36px InterTight','500 36px InterTight'];
    if(palette.font)list.push('400 80px '+palette.font);
    return Promise.all(list.map(f=>document.fonts.load(f).catch(()=>{})));
  }
  function surface(w=1080,h=1440) {
    const c=document.createElement('canvas'); c.width=w; c.height=h;
    const g=c.getContext('2d');g.imageSmoothingQuality='high';return g;
  }
  function rect(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
  function line(g,y,color,x=54,w=972,h=2){rect(g,x,y,w,h,color)}
  function text(g,str,x,y,size,color,max=970,align='left',bold=650,tracking=0){
    g.save();g.fillStyle=color;g.textAlign=align;g.font=`${bold} ${size}px InterTight,"PingFang SC","Microsoft YaHei",sans-serif`;
    if(tracking)g.letterSpacing=tracking+'px';
    g.fillText(str,x,y,max);g.restore();
  }
  // Cap-height positioning keeps lettering inside the print area for wide sizes and split models.
  function display(g,str,x,y,width,height,ink,align='left',stretch=1.06){
    g.save();g.fillStyle=ink;g.font='200px Anton, sans-serif';g.letterSpacing='-3px';
    // 旧版 WebView 的 TextMetrics 只支持 width，按 Anton 的大写字高排版。
    const m=g.measureText(str),left=m.actualBoundingBoxLeft||0,ascent=m.actualBoundingBoxAscent||172;
    const w=(m.actualBoundingBoxRight+left)||m.width;
    const sy=height/(ascent+(m.actualBoundingBoxDescent||0)), sx=Math.min(width/w,sy*stretch);
    g.translate(x-(align==='center'?w*sx/2:align==='right'?w*sx:0),y);
    g.scale(sx,sy);g.fillText(str,left,ascent);g.restore();
    return w*sx;
  }
  // 按实际字宽找分行位置，不截断型号，不将版本号或宽板后缀拆开。
  function titleRows(g,str,font,limit) {
    const words=str.split(' ');
    if(words.length===1)return [str];
    g.save();g.font='200px '+font;
    const width=s=>g.measureText(s).width;
    const full=width(str);
    let rows=[str],best=Infinity;
    if(full>limit) {
      for(let i=1;i<words.length;i++){
        if(/^\d+\.\d+$/.test(words[i]))continue;
        const a=words.slice(0,i).join(' '),b=words.slice(i).join(' ');
        const wa=width(a),wb=width(b),cost=Math.max(wa,wb)+Math.abs(wa-wb)*.12;
        if(cost<best){best=cost;rows=[a,b]}
      }
    }
    g.restore();
    return rows;
  }
  function title(g,m,x,y,w,h,ink,align='left'){
    const rows=titleRows(g,name(m).toUpperCase(),'Anton, sans-serif',Math.max(740,Math.min(1400,218*w/h)));
    if(rows.length===1)return display(g,rows[0],x,y,w,h,ink,align,1.4);
    rows.forEach((str,i)=>display(g,str,x,y+i*h*.54,w,h*.46,ink,align,1.25));
  }
  // 将字形的真实墨迹范围缩放到指定矩形内。旧内核仅提供 width 时留出上下伸部。
  function lettering(g,str,font,x,y,w,h,color,track=0,edge=0) {
    g.save();g.fillStyle=color;g.font='220px '+font;g.letterSpacing=track+'px';
    const m=g.measureText(str),exact=Number.isFinite(m.actualBoundingBoxAscent);
    const l=exact?m.actualBoundingBoxLeft:14, r=exact?m.actualBoundingBoxRight:m.width+14;
    const a=exact?m.actualBoundingBoxAscent:192,d=exact?m.actualBoundingBoxDescent:55;
    g.translate(x,y);g.scale(w/Math.max(1,l+r),h/Math.max(1,a+d));
    if(edge){g.strokeStyle=color;g.lineJoin='round';g.lineWidth=edge;g.strokeText(str,l,a)}
    g.fillText(str,l,a);g.restore();
  }
  function deck(g,img,x,y,h,angle=0,dark=false){
    // 两款套装比单板宽，放进同一画幅时按宽度限制高度。
    h=Math.min(h,(h<690?224:362)*img.height/img.width);
    const w=h*img.width/img.height, scale=g.canvas.width/1080;
    g.save();g.translate(x,y);g.rotate(angle*Math.PI/180);
    g.shadowColor=dark?'#000b':'#0d16294d';g.shadowBlur=scale*h*.03;g.shadowOffsetY=scale*h*.018;g.shadowOffsetX=scale*h*.012;
    g.drawImage(img,-w/2,-h/2,w,h);
    g.shadowColor=dark?'#ffffffb0':'#00000050';g.shadowBlur=scale*h*.003;g.shadowOffsetY=0;g.shadowOffsetX=0;
    g.drawImage(img,-w/2,-h/2,w,h);
    g.restore();
  }
  // 直接双击本地 HTML 时，部分浏览器允许绘图但禁止读回图片像素。
  // 此处只能预览。正常打包环境仍用下方的逐像素印刷效果。
  function localPlate(g,photo,index,compare) {
    const base=palettes[index].base;
    rect(g,0,0,1080,1440,base);
    g.save();
    const start=index===0 ? (compare?340:390) : (compare?300:535);
    if (index===0) {
      g.fillStyle=FLAME;
      g.beginPath();
      if (compare) g.arc(540,838,414,0,2*Math.PI);
      else g.arc(252,890,235,0,2*Math.PI);
      g.fill();
      g.globalCompositeOperation='multiply';
      g.filter='hue-rotate(-35deg) saturate(500%) grayscale(1) brightness(1.22) contrast(1.6)';
      if(compare) {g.globalAlpha=.5;g.drawImage(photo,-210,0,1380,1950);}
      else {
        g.drawImage(photo,0,-87,1080,1526);
        g.beginPath();
        g.moveTo(0,1102); g.lineTo(1080,648); g.lineTo(1080,1440); g.lineTo(0,1440); g.closePath();
        g.clip(); g.filter='grayscale(1) contrast(1.3)';
        g.globalCompositeOperation='source-over';
        g.drawImage(photo,0,-87,1080,1526);
      }
    } else {
      g.globalAlpha=compare ? .42 : .92;
      g.filter='grayscale(1) contrast(1.22)';
      g.globalCompositeOperation='multiply';
      g.drawImage(photo,24,144,816,725,0,start,1080,960);
      g.filter='none';
      g.globalCompositeOperation='screen';
      rect(g,0,start,1080,960,BLUE);
    }
    g.restore();
    const fade=g.createLinearGradient(0,start,0,start+(index===0?190:95));
    fade.addColorStop(0,base);fade.addColorStop(1,base+'00');
    rect(g,0,0,1080,1440,fade);
    return g.canvas;
  }
  function gradient(g,y0,y1,stops) {
    const fill=g.createLinearGradient(0,y0,0,y1);
    stops.forEach(([t,color])=>fill.addColorStop(t,color));
    rect(g,0,y0,1080,y1-y0,fill);
  }
  function polygon(g,points,color) {
    g.fillStyle=color;
    g.beginPath();
    points.forEach(([x,y],i)=>i ? g.lineTo(x,y) : g.moveTo(x,y));
    g.closePath();g.fill();
  }
  // 镜中焰和月下狼影各自保留单板与多板的构图。
  function artPlate(g,img,idx,multi) {
    const {base,accent}=palettes[idx],end=multi?970:1160;
    const print=(x,y,w)=>g.drawImage(img,x,y,w,w*img.height/img.width);
    if(palettes[idx].id==='air') {
      // 让护目镜里的山脊与夕照连成一线。
      if(multi)print(-44,-43,1124);
      else print(0,-24,1080);
      gradient(g,0,374,[[0,'#170922dd'],[.45,'#18071f80'],[1,'#1a0e2200']]);
      gradient(g,end-206,end,[[0,base+'00'],[1,base]]);
    } else {
      print(0,multi?-6:0,1080);
      // 让左下的金色板长脱离雪峰亮部，保留狼颈上的岩石细节。
      if(!multi) {
        const shade=g.createRadialGradient(148,1055,80,148,1055,364);
        shade.addColorStop(0,base+'ad');shade.addColorStop(1,base+'00');
        rect(g,0,680,540,end-680,shade);
      }
      gradient(g,end-296,end,[[0,base+'00'],[.65,base+'b0'],[1,base]]);
      g.strokeStyle=accent+'97';g.lineWidth=1.8;
      g.strokeRect(23,23,1034,end-44);
      for (const x of [23,1057]) {
        for(const y of [23,end-21]) polygon(g,[[x,y-10],[x+5,y],[x,y+10],[x-5,y]],accent);
      }
    }
  }
  function photoPlate(g,photo,index,multi) {
    const {base,accent}=palettes[index], end=multi?970:1160;
    const draw=(x,y,w)=>g.drawImage(photo,x,y,w,w*photo.height/photo.width);
    g.save();
    g.beginPath();g.rect(0,0,1080,end);g.clip();
    if(index===3) {
      draw(multi?-386:-444,multi?60:156,1440);
      gradient(g,0,460,[[0,base],[.38,'#11171fee'],[1,'#13192100']]);
      gradient(g,end-410,end,[[0,'#0b0e1300'],[1,base]]);
      // 暖色胶片边框
      g.strokeStyle='#ffc27284';g.lineWidth=2;g.strokeRect(24,24,1032,end-34);
      for (let i=0;i<9;i++)rect(g,24,450+i*31,i%4===0?18:9,2,accent);
    } else if(index===4) {
      draw(multi?-280:-530,multi?76:177,multi?1390:1630);
      gradient(g,0,550,[[0,base],[.53,base],[1,'#f4f4ef00']]);
      gradient(g,end-280,end,[[0,'#f4f4ef00'],[1,base]]);
      // 压雪道的斜切线与连续的四道竞速条纹
      for(let i=0;i<4;i++) {
        const x=1170-i*64;
        polygon(g,[[x,123],[x+42,123],[x-355,end],[x-397,end]],accent);
      }
      if(!multi)polygon(g,[[0,936],[525,936],[458,1115],[0,1115]],accent);
    } else if(index===5) {
      draw(multi?0:-59,0,multi?1130:1160);
      gradient(g,0,multi?400:235,[[0,'#461532eb'],[.39,'#6b283e95'],[1,'#842c4700']]);
      gradient(g,end-480,end,[[0,'#0e197600'],[1,base]]);
      if(multi)gradient(g,120,360,[[0,'#5421344d'],[1,'#442e4500']]);
    } else {
      artPlate(g,photo,index,multi);
    }
    g.restore();
  }
  function edition(g,c,index,pair) {
    const {accent,fg,base}=palettes[index],s=c.best.s;
    const both=pair.length>1;
    function place(x,y,h,angle){
      if(both)deck(g,pair[0],x-88,y-18,h,angle,palettes[index].dark);
      deck(g,pair[pair.length-1],both?x+88:x,y+18,h,angle,palettes[index].dark);
    }
    if(index===3) {
      title(g,c.model,52,161,936,152,fg);
      size(g,s.size,54,949,470,152,accent);
      place(780,730,758,8);
    } else if(index===4) {
      g.save();g.transform(1,0,-.15,1,49,0);
      title(g,c.model,50,153,793,185,fg);g.restore();
      size(g,s.size,51,963,386,126,base);
      place(798,732,747,10);
    } else if(index===5) {
      title(g,c.model,52,743,517,166,fg);
      size(g,s.size,55,942,477,154,accent);
      place(818,628,931,5);
    } else if(palettes[index].id==='air') {
      g.save();
      g.transform(1,0,-.12,1,35,0);
      title(g,c.model,52,156,672,149,fg);
      size(g,s.size,750,165,282,136,accent);
      g.restore();
      place(790,734,783,10);
    } else {
      title(g,c.model,54,155,512,136,fg);
      size(g,s.size,57,950,466,145,accent);
      place(805,675,868,-5);
    }
  }
  const clamp=x=>Math.max(0,Math.min(x,1));
  // 背景处理与个人数据分开，只保留当前场景的底图。
  async function makePlate(index,compare,small) {
    const files=['./assets/photos/103.webp','./assets/photos/ridge.webp','./assets/home/jonestopia-map.webp'];
    const photo=await asset(files[index] || './assets/photos/'+palettes[index].id+'.webp');
    if(palettes[index].font)return photo;
    const g=small ? surface(216,288) : surface(),{base}=palettes[index];
    if (small) g.scale(.2,.2);
    rect(g,0,0,1080,1440,base);
    if(index>=3) {
      photoPlate(g,photo,index,compare);
      return g.canvas;
    }
    if(small && index!==1) return localPlate(g,photo,index,compare);
    if(index===0){
      g.save();g.beginPath();g.rect(0,0,1080,1160);g.clip();
      if(compare)g.drawImage(photo,-210,0,1380,1950);
      else g.drawImage(photo,0,-87,1080,1526);
      g.restore();
    }else if(index===1){
      if(compare)g.drawImage(photo,-62,-30,1270,1795);
      else g.drawImage(photo,-619,0,1705,2410);
      const fade=g.createLinearGradient(0,0,0,1170);
      fade.addColorStop(0,'rgba(12,14,15,.79)');fade.addColorStop(.24,compare?'rgba(12,14,15,.39)':'rgba(12,14,15,0)');
      fade.addColorStop(.47,'rgba(12,14,15,.04)');fade.addColorStop(.79,'rgba(14,16,17,.75)');fade.addColorStop(1,base);
      rect(g,0,0,1080,1440,fade);
    }else{
      g.drawImage(photo,24,144,816,725,0,compare?300:535,1080,960);
    }
    if(small) return g.canvas;
    // 只读回一次整图，网点和纸张颗粒共用同一块像素缓冲区。
    let frame;
    try { frame=g.getImageData(0,0,1080,1440); }
    catch (error) {
      if (error.name!=='SecurityError') throw error;
      return index===1 ? g.canvas : localPlate(g,photo,index,compare);
    }
    const v=frame.data;
    if (index===0) {
      // 先去除蓝天，再保留飞溅的粉雪和双色网点。
      for(let i=0;i<1080*1160*4;i+=4){
        const p=i>>2,x=p%1080,y=p/1080|0,r=v[i],b=v[i+2],l=.37*r+.51*v[i+1]+.12*b;
        v[i+3]=255;
        const snow=clamp((l-58)/183);
        const sky=clamp((b-r-43)/30)*clamp((l-65)/40)*(compare?1:clamp((500+.4*(850-y)-x)/100)*clamp((1100-y-x*.4)/24));
        const disc=compare?(x-540)**2+(y-838)**2<414**2:(x-252)**2+(y-890)**2<235**2;
        let alpha=clamp((y-448+x*.22)/200)*(1-sky);
        if(compare) alpha*=clamp((y-360)/380)*.5;
        const dot=(Math.sin((x+y*.41)*1.45)+Math.cos((y-x*.41)*1.45))*.085;
        const t=clamp(snow+dot*Math.sin(snow*Math.PI));
        const mix=compare?alpha:alpha*(disc?clamp((1-sky)*1.25):1);
        for(let k=0;k<3;k++) {
          const paper=k===0?246:k===1?244:235,orange=k===0?255:k===1?78:24;
          const back=disc?(compare?orange:paper+(orange-paper)*clamp((y-620)/50)):paper;
          v[i+k]=back+(20+(paper-20)*t-back)*mix;
        }
      }
    } else if (index===2) {
      for(let i=0;i<v.length;i+=4){
        const y=(i/4/1080)|0;
        const strength=clamp((245-v[i+1])/185)*clamp((y-(compare?300:535))/95)*(compare ? .42 : .92);
        v[i]=231-215*strength;v[i+1]=238-178*strength;v[i+2]=245-82*strength;
      }
    }
    // 固定种子，保证切换版式后同一张海报仍可复现。
    let seed=127;
    for(let i=0;i<v.length;i+=4){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const n=((seed>>>24)-128)*.078;
      v[i]+=n;v[i+1]+=n;v[i+2]+=n;
    }
    g.putImageData(frame,0,0);
    return g.canvas;
  }
  // 只缓存插画，板底、产品图、型号和尺码每次随当前推荐重新绘制。
  function flyingBase(g,img,x,y,w,h) {
    g.save();g.translate(x,y);g.scale(w/1086,h/1448);
    // 保留原画中抓在板刃上的四根手指，产品图的板头朝右。
    g.beginPath();g.rect(0,0,1086,1448);
    g.moveTo(366,829);g.lineTo(463,808);g.lineTo(469,857);
    g.lineTo(465,890);g.lineTo(454,895);g.lineTo(447,889);
    g.quadraticCurveTo(445,910,426,899);
    g.quadraticCurveTo(411,909,403,896);
    g.quadraticCurveTo(388,903,381,878);g.closePath();
    g.clip('evenodd');
    g.translate(446,919);g.rotate(1.363);
    g.shadowColor='#0707079c';g.shadowBlur=5;
    g.drawImage(img,-84,-401,168,802);
    g.restore();
  }
  function spark(g,x,y,r,color) {
    g.save();g.translate(x,y);g.fillStyle=color;g.beginPath();g.moveTo(0,-r);
    for(let j=0;j<4;j++){g.quadraticCurveTo(0,0,r,0);g.rotate(Math.PI/2)}
    g.closePath();g.fill();g.restore();
  }
  function boardRank(g,p,x,y,height,tilt,rank) {
    const cx=x-Math.sin(tilt*Math.PI/180)*height*.48;
    rect(g,cx-30,y,60,46,p.fg);
    text(g,'0'+rank,cx,y+36,34,p.base,47,'center',800);
  }
  function printEdition(g,p,photo,c,sets,rider) {
    const {id,base,fg,accent}=p,n=sets.length,multi=n>1,end=multi?1094:1180;
    const face=p.font+', Anton, sans-serif',pale=p.head||fg;
    const label=multi?'Lineup':name(c.model);
    const heading=id==='ibex'?label:label.toUpperCase();
    const s=String(c.best.s.size),rank='0'+n;
    const draw=(y,h)=>g.drawImage(photo,0,y,1080,h);
    const fade=(y,a,b,d)=>gradient(g,y,end,[[0,a],[.6,b],[1,d]]);
    const type=(str,x,y,w,h,ink,track,stroke)=>lettering(g,str,face,x,y,w,h,ink,track,stroke);
    function headline(x,y,w,h,track=0) {
      const rows=titleRows(g,heading,face,id==='felt'?780:1250);
      const split=rows.length>1;
      rows.forEach((row,j)=>{
        const dy=y+j*h*.55,dh=split ? h*.45 : h;
        g.save();g.font='220px '+face;
        const ratio=g.measureText(row).width/Math.max(1,g.measureText(id==='ibex'?'Howler':'HOWLER').width);
        g.restore();
        const dw=Math.min(w,w*ratio*(split ? .75 : 1.23));
        const dx=x+(['ibex','raven'].includes(id)?(w-dw)/2:0);
        if(id==='cable'){
          const depth=split?8:16;
          [pale,'#5220a1','#45fbff'].forEach((col,k)=>{
            const offset=depth*(3-k)/3;
            type(row,dx+offset,dy+offset,dw,dh,col,track,1.7);
          });
        }
        type(row,dx,dy,dw,dh,pale,track);
      });
    }
    function boardLength(x,y,w,h,ink) {
      const other=id==='ibex'?'Top':'TOP';
      if(multi){
        type(other+' '+rank,x,y+h*.19,w+(id==='pixel'?13:60),h*.76,ink,-3);
      }else{
        const dw=s.length===2?w*.76:w;
        if(id==='ibex' && /W$/.test(s)) {
          // 花体 W 易与数字混淆，宽板尺码改用标准无衬线字。
          display(g,s,x,y,dw,h,ink);
        } else type(s,x,y,dw,h,ink,-6);
        text(g,'cm',x+dw+14,y+h-2,56,ink,74,'left',740);
      }
    }
    function lineup(single,group) {
      const [x,y,h,tilt,space,shift]=multi?group:single;
      const imgs=multi?sets.map(a=>a[0]):sets[0];
      const spacing=multi && n===2 ? 220 : space;
      imgs.forEach((img,j)=>{
        const k=j-(imgs.length-1)/2,xx=x+k*spacing;
        const height=Math.min(h,(multi?spacing-14:imgs.length>1?space-6:306)*img.height/img.width);
        deck(g,img,xx,y+shift*k,height,tilt,p.dark);
        if(multi)boardRank(g,p,xx,1027,height,tilt,j+1);
      });
    }
    g.save();g.beginPath();g.rect(0,0,1080,end);g.clip();rect(g,0,0,1080,end,base);
    switch(id) {
      case 'leap': {
        const split=multi?530:668, w=multi?656:749,h=multi?898:970,y=multi?196:210;
        rect(g,0,322,1080,end-322,'#fcff12');
        g.save();g.beginPath();g.rect(0,322,split,end-322);g.clip();
        g.drawImage(photo,0,y,w,h);flyingBase(g,rider,0,y,w,h);g.restore();
        line(g,321,fg,0,1080,8);rect(g,split-4,321,8,end-321,fg);
        headline(43,135,988,163,-10);
        g.save();g.translate(0,end-193);g.rotate(-.084);
        rect(g,-8,-20,multi?478:518,193,fg);
        boardLength(45,8,309,136,'#fcff12');g.restore();
        lineup([872,750,739,-3,170,38],[805,700,620,-2,165,0]);
        break;
      }
      case 'pixel':
        draw(124,end-124);gradient(g,124,228,[[0,base],[1,base+'00']]);
        headline(50,148,975,125,-13);
        rect(g,0,end-178,multi?423:489,178,base);rect(g,0,end-194,multi?406:472,20,base);
        boardLength(48,end-150,303,113,accent);
        for(let j=0;j<6;j++)rect(g,47+j*18,304,10,12,accent);
        lineup([816,723,792,-8,186,42],[774,674,670,-7,179,0]);
        break;
      case 'felt':
        draw(-33,end+147);
        g.save();g.translate(41,151);g.rotate(-.065);
        headline(0,30,multi?582:654,192,-1);
        g.strokeStyle='#d26827';g.lineWidth=8;g.lineCap='round';g.beginPath();
        g.moveTo(25,260);g.bezierCurveTo(195,215,449,232,multi?491:592,250);g.stroke();g.restore();
        g.save();g.translate(749,150);g.rotate(.083);
        boardLength(0,17,multi?217:194,113,accent);g.restore();
        lineup([798,744,769,8,185,32],[772,699,619,6,181,0]);
        break;
      case 'raven':
        draw(0,end+40);
        gradient(g,0,444,[[0,'#08070b'],[.5,'#08070bb8'],[1,'#08070b00']]);
        headline(47,148,986,148);
        for(const x of [205,600])line(g,349,accent,x,275,1.5);
        for(const x of [190,505,575,890])spark(g,x,349,9,accent);
        spark(g,540,349,30,accent);fade(end-352,'#09081100','#0908118f',base);
        boardLength(52,end-202,multi?276:303,140,fg);
        lineup([807,763,716,-6,180,33],[775,712,590,-5,181,0]);
        break;
      case 'cable':
        rect(g,0,0,1080,end,'#ff9ccd');draw(252,end-207);
        gradient(g,252,326,[[0,'#ff9ccd'],[1,'#ff9ccd00']]);
        g.save();g.translate(56,159);g.rotate(-.032);headline(0,0,948,166,-1);g.restore();
        spark(g,982,146,31,'#fffbee');spark(g,104,345,22,'#fffbee');
        fade(end-210,'#ffbddb00','#ffbfdaab',base);
        if(!multi)type(s,57,end-156,s.length===2?218:287,126,'#fff9ff',-6,13);
        boardLength(52,end-163,287,126,fg);
        lineup([820,744,738,-8,174,40],[793,699,621,-6,170,0]);
        break;
      case 'ibex':
        rect(g,0,0,1080,end,'#eb4b02');draw(205,end-114);
        gradient(g,204,339,[[0,'#eb4b02'],[1,'#eb4b0200']]);
        headline(58,131,962,240);
        fade(end-211,'#18120e00','#18120ed9',base);
        boardLength(54,end-198,264,148,fg);
        lineup([813,770,735,-7,175,32],[793,715,589,-7,166,0]);
        break;
    }
    g.restore();
  }
  let lastKey, lastPlate;
  function clearCache(){lastKey=null;lastPlate=null}
  function plate(index,compare) {
    const key=index+'/'+compare;
    if (lastKey !== key) {
      lastKey=key;
      lastPlate=makePlate(index,compare).catch(error => {
        if (lastKey===key) lastKey=null;
        throw error;
      });
    }
    return lastPlate;
  }
  function mark(g,logo,idx,multi,card){
    const p=palettes[idx],fg=p.head||p.fg;
    if(p.font){
      g.save();g.translate(0,-13);
    }
    if(p.dark&&!p.head)g.drawImage(logo,54,48,237,47.4);
    else {
      const tint=surface(logo.width,logo.height);
      tint.drawImage(logo,0,0);tint.globalCompositeOperation='source-in';
      rect(tint,0,0,logo.width,logo.height,idx===2?'#000':fg);
      g.drawImage(tint.canvas,54,48,237,47.4);
    }
    text(g,multi?'型号对比':`${card.model.audience}  /  ${card.model.category}`,540,86,32,fg,355,'center',700);
    text(g,'26 / 27',1026,87,40,fg,200,'right',790,1);
    if(p.id==='leap')line(g,120,fg,0,1080,7);
    else if(p.id==='pixel'||p.id==='felt') {
      for(let x=49;x<1026;x+=p.id==='pixel'?16:24)line(g,120,fg,x,p.id==='pixel'?8:14,p.id==='pixel'?5:3);
    } else line(g,121,fg,54,972,p.font?2:3);
    if(p.font)g.restore();
  }
  function size(g,s,x,y,w,h,ink) {
    const l=display(g,s,x,y,w-84,h,ink);
    text(g,'cm',x+l+15,y+h-3,54,ink,70,'left',730);
  }
  function cardType(m) {
    if(m.isSplit)return 'SPLITBOARD';
    return {'全山野雪':'FREERIDE','全山':'ALL MOUNTAIN','自由刻滑':'CARVING','全山自由式':'FREESTYLE','冲浪系列':'SURF SERIES'}[m.category]||'SNOWBOARD';
  }
  function single(g,c,idx,pair){
    if(idx>=3) return edition(g,c,idx,pair);
    const s=c.best.s, {fg,accent}=palettes[idx];
    const both=pair.length>1;
    if(idx===0){
      title(g,c.model,51,156,978,179,fg);
      size(g,s.size,55,407,470,171,accent);
      if(both)deck(g,pair[0],664,745,761,13);
      deck(g,pair[pair.length-1],both?848:792,760,766,both?13:16);
    }else if(idx===1){
      text(g,cardType(c.model),54,195,25,fg,500,'left',700,3);
      title(g,c.model,54,682,488,166,fg);
      size(g,s.size,54,901,504,173,accent);
      if(both)deck(g,pair[0],722,617,901,-7,true);
      deck(g,pair[pair.length-1],both?872:810,653,944,-7,true);
    }else{
      title(g,c.model,52,160,516,166,fg);
      size(g,s.size,54,375,510,136,fg);
      if(both)deck(g,pair[0],718,620,909,-5);
      deck(g,pair[pair.length-1],both?890:824,658,927,-5);
    }
  }
  function status(c) {
    const b=c.best;
    if(b.fit==='reject')return b.widthIn?'不建议 · 仅供对照':'不建议 · 板腰低于建议';
    if(!b.widthIn)return '临界尺码 · 板腰低于建议';
    if(b.fit==='border')return '临界尺码 · 需试装';
    if(b.fit==='unknown')return '待确认鞋码';
    if(c.needsReview)return '建议复核';
    return '规格匹配';
  }
  function footer(g,c,idx,rows){
    const {fg,base,accent}=palettes[idx],s=c.best.s,gear=c.privateCard;
    const values=gear?[['板腰宽度',s.waist+' cm'],['有效边刃',s.effEdge+' cm'],['侧切半径',s.sidecut+' m']]:
      [['身高 / 体重',c.H+' cm · '+c.W+' kg'],['雪鞋尺码',c.EU?'EU '+c.EU:'未填写'],['滑行偏好',terrainLabel(c.style,c.model.isSplit)+' · '+pref[c.pref]]];
    // 实际数值与工具中的格式保持一致。脱敏卡只读规格，不读取个人行。
    const stance=!gear && rows.find(row=>row[0]==='站姿角度');
    const weight=!gear && rows.find(row=>row[0]==='手册体重区间');
    if (!gear) {
      if (rows[0]) values[0][1]=rows[0][1];
      if (rows[1]) values[1][1]=rows[1][1];
      if (!terrainLabel(c.style,c.model.isSplit)) values[2][1]=rows[2] ? rows[2][1] : pref[c.pref];
    }
    const y=palettes[idx].font?1180:1160;
    rect(g,0,y,1080,1440-y,base);
    line(g,y,fg,54,972,3);
    values.forEach(([a,b],i)=>{
      let x=(gear?[54,391,734]:[54,447,735])[i];
      text(g,a,x,1225,32,fg,295,'left',500);
      text(g,b,x,1293,53,fg,gear?292:i===0?350:i===1?250:291,'left',760);
    });
    line(g,1330,fg,54,972,1.6);
    rect(g,54,1364,11,34,accent);
    const range=weight ? weight[1] : `${s.wMin}–${s.wMax}${s.wOpen?'+':''} kg`;
    const source=gear ? cardType(c.model) : `建议体重   ${range}`;
    if (stance) text(g,stance.join('   '),1026,1373,27,fg,422,'right',580);
    text(g,source,1026,stance?1412:1392,stance?27:30,fg,422,'right',580);
    text(g,(c.manual?'手动对照 · ':'')+status(c),85,1392,34,fg,515,'left',750);
  }
  function compare(g,cards,idx,sets,custom){
    const p=palettes[idx],{fg,base,accent}=p,n=cards.length;
    const print=!!p.font;
    if(!print){
      display(g,'LINEUP',52,154,610,144,fg,'left',1.25);
      // 刃线的右侧有高对比斜纹，自选排名放在斜纹左侧。
      text(g,`TOP 0${n}`,custom&&p.id==='carve'?848:1026,294,51,idx>=6 ? accent : fg,200,'right',820);
    }
    const top=print?1094:970;
    rect(g,0,top,1080,1440-top,base);
    if(print)line(g,top,fg,48,984,2);
    cards.forEach((r,i)=>{
      const x=46+988/n*(i+.5),w=988/n-40;
      if(!print){
        // 镜中焰与月下狼影留出左侧主体，板尾的序号对应下方同号的型号和尺码。
        const k=i-(n-1)/2,center=idx===3?Math.abs(k):0;
        const xx=idx>=6?745+k*(n===3?189:246):x;
        const tilt=[9,9,9,-6,13,5,5,-5][idx];
        const y=idx>=6?639:645+16*center,h=idx>=6?591:601-38*center;
        const gap=custom?54:0,height=h-gap;
        deck(g,sets[i][0],xx,y-gap/2,height,tilt,p.dark);
        if(custom)boardRank(g,p,xx,top-64,height,tilt,i+1);
      }
      const rows=titleRows(g,name(r.model).toUpperCase(),'Anton, sans-serif',n===3?900:1340);
      const wrap=rows.length>1;
      if(print||custom){
        const left=x-w/2,labelY=top+(wrap?13:30);
        rect(g,left,labelY,52,wrap?35:45,fg);
        text(g,'0'+(i+1),left+26,labelY+(wrap?29:35),wrap?27:31,base,46,'center',800);
        rows.forEach((word,j)=>{
          const indent=j===0?64:0; // 第二行可使用整个栏宽。
          display(g,word,left+indent,labelY+j*41,w-indent,wrap?35:45,fg,'left',1.35);
        });
      } else {
        rows.forEach((word,j)=>display(g,word,x,wrap?981+j*47:1000,w,wrap?40:56,fg,'center',1.35));
      }
      display(g,r.best.s.size,x,print?1196:1091,w,print?73:98,i===0?accent:fg,'center',print?1.3:1.06);
      const audience=print&&!custom?'':r.model.audience+' · ';
      text(g,audience+'板腰 '+r.best.s.waist+' cm',x,print?1318:1251,audience?29:32,fg,w,'center',print?600:570);
      if(i>0)rect(g,x-494/n,print?1121:992,print?1.5:1.4,print?192:269,fg);
    });
    line(g,print?1340:1304,fg,54,972,print?1.6:3);
    text(g,custom?'按自选顺序排列   /   板长 cm':'按推荐顺序排列   /   板长 cm',54,1386,32,fg,499,'left',620);
    const label=custom?'自选尺码 · 仅供参考':cards.some(c=>c.best.fit==='unknown')?'待确认鞋码':cards.some(c=>c.needsReview)?'部分尺码建议复核':'规格匹配';
    text(g,label,1026,1386,34,fg,450,'right',700);
  }
  async function make(card,info,options) {
    const scene = options && options.scene || defaults[card.pref];
    const idx = Math.max(0,scenes.findIndex(item=>item[0]===scene));
    const requested = options && options.lineup;
    const cards = !card.privateCard && requested && requested.length > 1 ? requested : [card];
    const multi=cards.length>1;
    const small=!!(options && options.thumbnail);
    const p=palettes[idx];
    // 普通板直接复用板底图，儿童套装另取盒内单板的板底。
    const stock=p.id==='leap' && faces(cards[0].model).length===1 ? root.JonesUI.boardFaces(cards[0].model)[1] : null;
    const [bg,logo,sets,rider]=await Promise.all([small ? makePlate(idx,multi,true) : plate(idx,multi),asset('./assets/home/jones.png'),
      Promise.all(cards.map(r=>{
        const urls=faces(r.model);
        return Promise.all((multi ? urls.slice(-1) : urls).map(asset));
      })),stock ? asset(stock) : null,fonts(p)]);
    const g=small ? surface(216,288) : surface();
    if(!p.font)g.drawImage(bg,0,0);
    if (small) g.scale(.2,.2);
    if(p.font)printEdition(g,p,bg,cards[0],sets,rider||sets[0][sets[0].length-1]);
    mark(g,logo,idx,multi,cards[0]);
    if(multi)compare(g,cards,idx,sets,options.customLineup);
    else {if(!p.font)single(g,card,idx,sets[0]);footer(g,card,idx,info && info.rows || []);}
    return g.canvas;
  }
  root.JonesPoster = { scenes, defaults, make, clearCache };
})(window);
