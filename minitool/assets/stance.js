/* UI-02 · 进阶测量及鞋底出界。示意图复用项目的站姿画稿，数值始终来自 JonesFit。 */
(function (root) {
  'use strict';
  const n = v => Number(v.toFixed(3));
  const cm = v => v.toFixed(v > 2 && v < 2.05 ? 2 : 1);
  const signed = v => v > 0 ? '+' + v : v === 0 ? '0' : '−' + Math.abs(v);
  const deg = v => signed(v) + '°';
  const icon = root.JonesUI.icon;
  // 左脚的鞋面、固定器及鞋底，右脚沿鞋身长轴镜像。
  const outline='M67 0C89 0 106 15 113 42C119 66 116 97 110 122C104 146 105 157 109 183C113 208 112 250 108 276C104 306 90 320 61 320C34 320 16 309 12 280C7 249 11 219 10 194C10 159 8 145 5 117C1 90 1 68 9 45C17 19 40 0 67 0Z';
  const path=(d,fill='none',stroke='none',w=1,more='')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" ${more}/>`;
  const grad=(id,s,extra='')=>`<linearGradient id="${id}" ${extra}>${s.split(' ').map((v,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${v}"/>`).join('')}</linearGradient>`;
  const reflect=s=>`<g transform="translate(120 0) scale(-1 1)">${s}</g>`;
  function artwork(){
   const vertical='x1="0" x2="0" y1="0" y2="1"', c='#152631',silver='url(#silver)',white='url(#ivory)',gun='url(#gun)',ice='#f4f9fa';
   const base=path(outline,c)+path(outline,'none','#fff',3)+path(outline,'none','#061924',1.3);

   let laces='';
   for(let k=0;k<4;k++){
    let y=96+k*18,a=30+k*2,b=91-k*2;
    const lace=`M${a} ${y}Q60 ${y+3} ${b-2} ${y+18}M${b} ${y}Q60 ${y+3} ${a+2} ${y+18}`;
    laces+=`<rect x="${a-5}" y="${y-5}" width="11" height="11" rx="4" fill="#0a1d26"/><rect x="${b-6}" y="${y-5}" width="11" height="11" rx="4" fill="#0a1d26"/>`+path(lace,'none',c,6)+path(lace,'none','#fdfefc',3.5);
   }
   const side=path('M19 75 37 104 46 173 23 220 12 162Z',silver,c,1.9)+path('M18 85 29 102 37 162 26 187Z','#c3d0d3')+path('M16 110 25 148M17 132 25 164','none','#6a828b',2);
   const upper=base+`<g clip-path="url(#shell)">`+
   path('M67 7C107 8 115 49 108 98Q97 139 102 171L104 248Q108 309 60 311Q15 311 18 250L16 176Q0 65 22 32Q36 7 67 7',white,'#96a7b0',2)+
   path('M9 72Q11 10 64 5Q111 2 113 72L106 58Q96 22 66 22Q31 22 15 66Z',gun)+
   path('M18 67Q27 25 66 25Q98 25 106 62Q62 77 18 67Z','url(#toe)','#718893',1.8)+
   path('M24 58Q38 22 78 30','none','white',3)+path('M18 72Q59 88 103 69L99 90Q60 102 22 88Z','#35444a')+
   path('M23 91Q56 104 98 89L91 175Q61 192 29 172Z',gun)+side+reflect(side)+laces+
   path('M12 193Q12 175 30 161Q55 148 93 158Q110 169 110 191L103 257L18 249Z',white,c,3)+
   path('M19 184Q58 157 101 181L99 210Q68 224 23 211Z','#18242a')+
   path('M20 181Q57 163 101 178M20 199Q57 181 101 196','none','#52616b',2)+
   path('M25 184L52 178 55 197 25 202Z',silver,c,2)+path('M31 188 49 183 49 189 31 194Z','#536772')+
   path('M18 217Q27 199 62 199Q98 199 105 218L104 266Q101 305 60 307Q17 305 15 269Z',silver,c,2)+
   path('M18 235C17 194 98 189 103 234L99 270Q94 302 60 301Q23 300 20 269Z','url(#cuff)',c,2)+
   path('M29 237Q30 216 59 218Q90 217 91 238L89 262Q88 287 59 288Q33 288 30 263Z','#07171f','#697984',2.5)+
   path('M38 266Q61 283 83 264Q79 283 59 283Q42 282 38 266Z','#33454c')+
   path('M33 211Q57 196 86 207L82 232Q57 242 38 232Z',gun,'#819299',1.5)+
   path('M45 297H75L74 320H46Z',c)+path('M55 301H65V317H55Z','#84aeb7')+'</g>';
   const lugs=[];
   for(const [i,y] of [23,43,64,85,106,128,147,218,240,262,284].entries()){
     const x=i===0?21:i<5?11:17;
     const part=path(`M${x-5} ${y}h17l4 12-7 4h-13Z`,silver)+path(`M${x+19} ${y+1}l${36-x} 7v10l-${31-x} -3Z`,i===6||i===7?'#7faebc':'#d9e4e8');
     lugs.push(part,reflect(part));
   }
   const sole=base+`<g clip-path="url(#shell)">`+path(outline,gun,'#fff',3)+path(outline,'none',c,9)+lugs.join('')+
   path('M36 9Q69 -4 90 11L82 20H42Z M31 303H90L78 314H44Z',silver)+
   path('M22 165L44 172H78L100 163L101 211L66 218L21 210Z','#40535c','#77929c',2)+
   path('M26 171 38 177V202L26 206ZM94 171 82 177V202L94 206Z','#a5bfca')+'</g>';
   const heel=path('M-11 220Q-21 322 60 324Q141 322 131 220L118 220Q122 300 60 304Q-2 300 2 220Z',gun,'#fbfbf9',3.7);
   const rack=path('M3 38Q60 25 117 38L135 102L128 177L134 258Q122 315 60 318Q-2 315 -14 258L-8 177L-15 102Z',silver,'#0a141a',3);
   const sidePlate=path('M3 64Q-9 69 -14 92L-5 251L8 252L15 181L10 92Z',gun,'#f7f7f4',3)+
     path('M-7 101L2 99L4 151L-3 149Z','#b2bec0')+
     path('M-7 185L1 186L0 226L-5 226Z','#9fb1b8');
   const binding=heel+rack+sidePlate+reflect(sidePlate);
   const ratchet=path('M-13 64L23 67L17 94L-14 90Z',silver,c,3)+path('M-9 69L11 71L9 85L-10 83Z',c)+
     path('M-6 72L8 73L6 82L-7 81Z','#ff6020');
   const strap=path('M-8 47Q50 68 127 46L131 80Q62 104 -10 79Z',gun,ice,2.5)+
     path('M12 60Q61 77 113 56L112 69Q68 90 11 73Z','#8c9da5')+ratchet+
     path('M-12 164Q60 124 130 162V209Q60 183 -10 212Z',gun,'#e0e7e9',2.4)+
     path('M-8 169Q55 134 123 165L123 196Q63 177 -7 201Z',white,c,2.5)+
     path('M22 173Q59 157 113 169M32 185Q63 173 113 184','none','#586974',4)+
     path('M-14 174L28 157L36 192L-9 207Z',silver,c,4)+
     path('M-12 181L22 169L25 184L-9 194Z',c)+path('M-9 183L15 175L18 182L-7 190Z','#ff5b20');
   return `<svg width="0" height="0" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" style="position:absolute"><defs>
   ${grad('silver','8195a0 d1dddd f9fbfb e5ecee 81949d')}${grad('ivory','82969d e0e7e8 ffffff f9fbfc 9aaeb6')}${grad('toe','c3d3d9 ffffff e8eff0',vertical)}${grad('gun','0b1e27 34444d 1d2c35 35444f 09151b')}${grad('cuff','0c1a22 42565f 152630 283841',vertical)}
   <clipPath id="shell"><path id="outer" d="${outline}"/></clipPath><g id="upper">${upper}</g><g id="sole">${sole}</g><g id="bound">${binding}${upper}${strap}</g>
   </defs></svg>`;
  }

  const text=(x,y,s,size=12,color='#50626a',weight=500,align='middle')=>`<text x="${x}" y="${y}" text-anchor="${align}" font-size="${size}" fill="${color}" font-weight="${weight}">${s}</text>`;
  const rule=(x1,y1,x2,y2,clr='#7794a0',width=.9,more='')=>path(`M${x1} ${y1}L${x2} ${y2}`,'none',clr,width,more);
  const svg=(w,h,label,content)=>`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${content}</svg>`;
  function current(size, st, regular, points) {
   const feet=[0,1].map(i=>{let front=(i===0)===regular,foot=front?st.front:st.back,theta=(regular?-1:1)*foot.angle;
   const radians=theta*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians),sign=i===0?1:-1;
   // 等比缩放左右脚轮廓，使旋转后的横向投影与选码算法一致。
   let hi=-Infinity,lo=Infinity,toeX=0,heelX=0;
   for (const p of points){let u=(p.x-60)*sign,v=p.y-160,t=u*sin+v*cos;if(t>hi){hi=t;heelX=u*cos-v*sin}if(t<lo){lo=t;toeX=u*cos-v*sin}}
   return Object.assign({}, foot, {sign,theta,front,toeX,heelX,scale:foot.projection/(hi-lo),middle:(hi+lo)/2,name:front?'前脚':'后脚',side:i===0?'左脚':'右脚'});
   });return {size,st,feet,regular}}
  // 板头保持同一侧。看鞋底时沿板的长轴翻转，鞋尖转到下方，偏移也随之翻转。
  function boot(f,st,x,y,k,under) {
    const scale=k*f.scale;
    const flip = under ? `translate(0 ${2*y}) scale(1 -1) ` : '';
    return flip+`translate(${n(x)} ${n(y-st.offset*k-f.middle*scale)}) scale(${scale}) rotate(${f.theta}) scale(${f.sign} 1) translate(-60 -160)`;
  }

  function photo(url, sign, x, y, width, length) {
    return `<image href="${url}" transform="translate(${n(x)} ${n(y)}) rotate(${sign*90})" x="${n(-width/2)}" y="${n(-length/2)}" width="${n(width)}" height="${n(length)}" preserveAspectRatio="none"/>`;
  }

  // 每只脚以估算的脚位板宽裁切。鞋底视角绝不在板内画鞋、固定器或半透明轮廓。
  function overhang(f,tr,y,k,id,under) {
    const high = y-f.board*k/2, low = y+f.board*k/2;
    let gaps='';
    if ((under ? f.heel : f.toe)>0) gaps+=`<rect width="350" height="${n(high)}"/>`;
    if ((under ? f.toe : f.heel)>0) gaps+=`<rect y="${n(low)}" width="350" height="240"/>`;
    if (!gaps) return '';
    const tread = under ? `<use href="#sole" transform="${tr}"/>` : '';
    const tint = `<path d="${outline}" transform="${tr}" fill="#ff4c13" fill-opacity="${under ? .74 : .9}"/>`;
    return `<defs><clipPath id="${id}">${gaps}</clipPath></defs><g class="sreveal" clip-path="url(#${id})">${tread}${tint}</g>`;
  }

  // 以垂直板刃的方向作 0° 刻度，角度弧跟随前脚方向镜像。
  function gauge(x,y,angle) {
    function point(theta,r) {
      const a=theta*Math.PI/180;
      return [n(x+Math.sin(a)*r),n(y-Math.cos(a)*r)];
    }
    let marks='';
    for (let tick=-45; tick<=45; tick+=5) {
      const long=tick%15===0;
      marks+=rule(...point(tick,39), ...point(tick,long?43:41), '#5c6058', long?1:.7, 'opacity=".58"');
    }
    const end=point(angle,38);
    if (angle) {
      marks+=path(`M${x} ${y-38}A38 38 0 0 ${angle<0?0:1} ${end.join(' ')}`,'none','#f04b14',2.1);
    }
    marks+=rule(...point(angle,34),...point(angle,43),'#f2410c',1.8);
    return `<g class="sangle-ring" aria-hidden="true">${marks}</g>`;
  }

  function overview(obj,edit,deck,under,profileData) {
    const {feet,regular,size,st}=obj;
    const w=350, k=332/size.len, center=w/2;
    const maxDepth=Math.max(size.nose,size.tail,st.length+2*Math.abs(st.offset))*k;
    const h=profileData ? 149 : Math.max(133, Math.ceil(maxDepth)+54), mid=h/2;
    const spacing=profileData ? Math.min(94, st.span*k/2) : st.span*k/2;
    const sign=regular ? -1 : 1;
    const annotation=profileData && !profileData.span ? '站距未填' : '站距 '+st.span+' cm';
    const tone='#b43a10', ink='#232522', shade='#666962', hot='#ff501b';
    const angles=profileData ? profileData.free : [st.fa,st.ba];
    const describe=value=>value==null ? '未填' : deg(value);
    const label=`${regular?'左':'右'}脚在前，${annotation}，前脚${describe(angles[0])}，后脚${describe(angles[1])}，${under?'板底，鞋尖朝下':'板面，鞋尖朝上'}`;
    let pic='';
    if (profileData) {
      for (let i=0;i<21;i++) {
        const x=15+i*16;
        pic+=rule(x,mid-4,x,mid+4,'#cccec5',.7);
      }
      pic+=rule(8,mid,342,mid,'#b9bcb5',.8,'stroke-dasharray="2 4"');
    }
    const foreground = [], labels = [];
    const boardWidth = (size.waist/.79)*k;
    const ratio = profileData ? Math.min(k, 70/(st.length+Math.abs(st.offset)*2)) : k;
    for(let i=0;i<2;i++) {
      const f=feet[i], s=i?1:-1, x=center+s*spacing;
      const lx=center+s*Math.max(42, Math.min(84,spacing));
      const left=i===0;
      const missing=profileData && profileData.free[f.front?0:1]==null;
      const tr=boot(f,st,x,mid,ratio,under);
      const name=f.name;
      const captionColor=missing ? shade : ink;
      const angle=missing?'—':deg(f.angle);
      if (profileData) {
        labels.push(text(lx-6,21,name,12,shade,600,'end'));
        labels.push(text(lx+1,22,angle,16,captionColor,760,'start'));
        if (!missing) foreground.push(gauge(x,mid,f.theta));
        else {
          labels.push(rule(lx,28,x,mid-39,'#a4a79d',.9));
          labels.push(`<circle cx="${x}" cy="${mid-39}" r="2.2" fill="${f.front ? hot : ink}"/>`);
        }
      } else {
        labels.push(text(lx,17,edit?name+' '+angle:f.side+' · '+f.name,12,ink,680));
      }
      const nose=f.front, sideX=left?12:338;
      labels.push(text(sideX,profileData?21:17,nose?'板头':'板尾',11,shade,520,left?'start':'end'));
      if (nose) {
        const mark=sideX-s*35, my=profileData?17:13;
        labels.push(path(`M${mark} ${my}l${-s*6} -3.8v7.6Z`,tone));
      }
      if (!under) {
        if (missing) {
          foreground.push(`<g transform="translate(${x} ${mid})"><circle r="12.5" fill="#101210" fill-opacity=".44" stroke="#fff" stroke-dasharray="2 2"/>${rule(-5,0,5,0,'white',1.25)}${rule(0,-5,0,5,'white',1.25)}</g>`);
        } else {
          foreground.push(`<use class="sbindings" href="#bound" transform="${tr}"/>`);
        }
      }
      if (!profileData && !edit) foreground.push(overhang(f,tr,mid,ratio,'sBoardGap'+i,under));
    }
    // 更换板款时图像自带的透明留白略有差异；图例以数值的脚位宽度为准。
    const shot = `<g class="sphoto">${photo(deck,sign,center,mid,boardWidth,336)}</g>`;
    // 板底图始终盖在鞋底上，图案内不会透出鞋或固定器。
    pic+=(under ? foreground.join('')+shot : shot+foreground.join(''))+labels.join('');
    const lineY = h-16;
    if (spacing > 43) {
      for (const side of [-1,1]) {
        const x = center+side*spacing;
        pic+=rule(x,lineY-7,x,lineY+6,tone,1.15);
        pic+=rule(x,lineY,center+side*38,lineY,tone,1);
      }
    }
    pic+=text(center,lineY+4,annotation,12,tone,700);
    return svg(w,h,label,pic);
  }

  function closeup(obj,i,deck,under) {
    const {feet,regular,size,st}=obj, f=feet[i];
    const w=170,h=210,x=85,y=105;
    const k=Math.min(4.6,145/(f.projection+Math.abs(st.offset)*2),144/f.board,162/st.length);
    const tr=boot(f,st,x,y,k,under);
    const top=y-f.board*k/2,btm=y+f.board*k/2;
    const boardCenter=x+(i===0?1:-1)*st.span*k/2;
    const id='sSlice'+i;
    const real=photo(deck,regular?-1:1,boardCenter,y,f.board*k*1.43,size.len*k*1.018);
    let output=`<defs><clipPath id="${id}"><rect width="${w}" y="${top}" height="${btm-top}"/></clipPath></defs>`;
    output+=`<g clip-path="url(#${id})"><rect width="${w}" height="${h}" fill="#eeefea"/>${real}`;
    if (!under) {
      output+=`<rect width="${w}" height="${h}" fill="#fafaf7" fill-opacity=".72"/>`;
      for(let j=0;j<12;j++) output+=rule(j*15+10,top,j*15+10,btm,'#212520',.7,'opacity=".08"');
      for(let j=-4;j<=4;j++) output+=rule(0,y+15*j,w,y+15*j,'#212520',.7,'opacity=".08"');
      output+=rule(x,top,x,btm,'#4e524d',.9,'stroke-dasharray="3 4" opacity=".50"');
    }
    output+='</g>';
    if (!under) output+=`<use class="supper" href="#upper" transform="${tr}"/>`;
    output+=overhang(f,tr,y,k,'sFootGap'+i,under);
    const pair=[['鞋尖',f.toe,-1],['鞋跟',f.heel,1]];
    for(const [label,len,side] of pair) {
      const dir=under?-side:side;
      const edge=dir<0?top:btm;
      const high=len>2,tone=high?'#b2330c':'#af370e';
      const end=edge+dir*len*k;
      const left=f.theta*side<0,marker=left?15:155,center=left?39:130;
      const tip=x+(side<0?f.toeX:f.heelX)*f.scale*k;
      output+=rule(0,edge,w,edge,'#242622',1.12);
      if(len>.005) {
        output+=rule(marker,end,marker,edge,tone,1.35)+rule(marker-3,end,marker+3,end,tone,1.25)+rule(marker-3,edge,marker+3,edge,tone,1.25);
        output+=rule(marker,end,tip,end,tone,.88,'stroke-dasharray="2 2"');
      }
      const annotY=dir<0?20:h-10;
      output+=text(center-5,annotY-1,label,11.5,'#4c4f4a',500,'end')+text(center,annotY,cm(len),15,tone,700,'start');
    }
    const alt=`${f.name}${deg(f.angle)}，${under?'板底':'板面'}，鞋尖出界${cm(f.toe)}厘米，鞋跟出界${cm(f.heel)}厘米`;
    return `<div class="sdetail"><div class="sdhead"><b>${f.name}<small>${f.side}</small></b><strong>${deg(f.angle)}</strong></div>${svg(w,h,alt,output)}</div>`;
  }

  // 以板面为统一坐标系。两款儿童套装使用盒内的板款。
  const faces = root.JonesUI.boardFaces;

  // 共享鞋、固定器及鞋底轮廓，切换面板时不会出现多个重名的 SVG 定义。
  let bootPoints;
  function parts() {
    if (!bootPoints) {
      document.body.insertAdjacentHTML('beforeend', artwork());
      const outer = document.getElementById('outer'), arc = outer.getTotalLength();
      bootPoints = Array.from({length:601}, (_,i) => outer.getPointAtLength(arc*i/600));
    }
    return bootPoints;
  }

  function profile(r) {
    const selected = document.getElementById('modelSelect');
    const model = root.JONES_DATA.find(m => m.name === (selected && selected.value)) || root.JONES_DATA[0];
    const setup = r.setup || {}, regular = r.stanceDir !== 'goofy';
    // 档案不绑定尺码。中间尺码只用于展示脚位角度；这里不展示出界结论。
    const size = model.sizes[Math.floor((model.sizes.length - 1) / 2)];
    const range = (v, lo, hi, fallback) => Number.isFinite(v) && v >= lo && v <= hi ? v : fallback;
    const span = range(setup.span, 20, 80, null);
    const free = [range(setup.fa,-30,60,null), range(setup.ba,-30,60,null)];
    const standing = root.JonesFit.stance(size, r.EU, {
      fa:free[0] || 0, ba:free[1] || 0,
      length:range(setup.length,120,420,null) || (r.EU ? null : size.waist*11),
      span, offset:range(setup.offset,-30,30,0)
    });
    const obj = current(size, standing, regular, parts());
    return '<div class="rstance">' + overview(obj, true, faces(model)[0], false, {free,span}) + '</div>';
  }

  // 未测量的外底与站距保留空值。预览按鞋码和板款规格估算，不把估算值作为实测数据保存。
  function open(result, editing, onApply) {
    if (!result || document.getElementById('stanceView')) return;
    const model = result.model, size = result.best.s;
    const pair = faces(model);
    const initial = Object.assign({ fa:null, ba:null, length:null, span:null, offset:null }, result.setup);
    const direction = result.stanceDir === 'goofy' ? 'goofy' : 'regular';
    let setup = Object.assign({}, initial), dir = direction;
    let view = 'upper', edit = editing, active = true;
    const pane = document.createElement('section');
    pane.id = 'stanceView';
    pane.setAttribute('role', 'dialog');
    pane.setAttribute('aria-modal', 'true');
    pane.setAttribute('aria-labelledby', 'stanceTitle');
    const opener = document.activeElement;
    const page = document.getElementById('page');
    const hidden = page.getAttribute('aria-hidden');
    page.setAttribute('aria-hidden', 'true');
    document.body.classList.add('measuring');
    document.body.appendChild(pane);
    pane.innerHTML = '<div id="stancePage"></div><div id="stanceHelp" hidden></div>';
    const find = s => pane.querySelector(s);
    const main = find('#stancePage'), popup = find('#stanceHelp');
    const points = parts();
    const btn = (key,text,extra) => '<button type="button" data-action="' + key + '" ' + (extra || '') + '>' + text + '</button>';
    const tabs = (a,b) => '<div class="stabs">' + btn(a[0],a[1]) + btn(b[0],b[1]) + '</div>';
    const metrics = [['板腰',size.waist,'cm'],['有效刃',size.effEdge,'cm'],['侧切半径',size.sidecut,'m']];
    const ranges = [
      ['length','雪鞋外底长','mm',120,420,1],
      ['span','站距','cm',20,80,0.1],
      ['offset','固定器偏移','mm',-30,30,1]
    ];
    const presets = [['均衡',15,-15],['刻滑',21,-9],['一顺',36,27]];
    function field(key,title) {
      const options = document.getElementById(key === 'fa' ? 'frontAngle' : 'backAngle').innerHTML;
      return '<label>' + title + '<select data-angle="' + key + '">' + options + '</select>' + icon('chevron-down',16) + '</label>';
    }
    function slider(row) {
      const [key,title,unit,min,max,step] = row;
      const attrs = ' min="' + min + '" max="' + max + '" step="' + step + '" aria-label="' + title + ' ' + unit + '"';
      return '<div class="srange" data-field="' + key + '"><div><label for="st-' + key + '">' + title + '</label>' +
        '<input type="number" id="st-' + key + '" ' + attrs + '><em>' + unit + '</em></div><div class="sslider">' +
        btn('minus',icon('minus',16),'aria-label="减小' + title + '"') + '<input type="range" ' + attrs + '>' +
        btn('plus',icon('plus',16),'aria-label="增加' + title + '"') + '</div></div>';
    }
    function render() {
      const head = '<div class="sheader">' + btn(edit ? 'reset' : 'back',icon(edit ? 'rotate-ccw' : 'arrow-left',21),
        'aria-label="' + (edit ? '还原本次输入' : '返回') + '"') +
        '<h2 id="stanceTitle">' + (edit ? '进阶测量' : '完整规格与站姿') + '</h2>' +
        btn('help',icon('circle-question-mark',20),'aria-label="读图说明"') + '</div>';
      const board = '<div class="sboard"></div>';
      const body = edit ? (
        '<div class="sheading"><h2>站姿方向</h2>' + tabs(['regular','左脚在前'],['goofy','右脚在前']) + '</div>' + board +
        '<div class="sangles">' + field('fa','前脚角度') + field('ba','后脚角度') + '</div>' +
        '<div class="spresets">' + presets.map(([label,a,b],j) => btn('angles', '<b>' + label + '</b><span>' + deg(a) + '/' + deg(b) + '</span>', 'data-preset="' + j + '"')).join('') +
        '</div><div class="sranges">' + ranges.map(slider).join('') + '</div>'
      ) : (
        '<div class="sheading"><h1>' + root.JonesUI.name(model).toUpperCase() + ' <span>' + size.size + '</span><em>cm</em></h1>' +
        btn('spec','完整规格 ' + icon('arrow-up-right',16)) + '</div><div class="smetrics">' +
        metrics.map(([k,v,u]) => '<div><span>' + k + '</span><b>' + v + ' <em>' + u + '</em></b></div>').join('') + '</div>' +
        '<div class="sheading"><h2>站姿出界估算</h2>' + tabs(['upper','俯视'],['sole','鞋底']) + '</div>' + board +
        '<div class="sfeet"></div><div class="slegend"><i></i>板刃<b></b>出界量（cm）<span></span></div>'
      );
      main.className = edit ? 's7' : 's21';
      main.innerHTML = head + '<div class="smain">' + body + '<div class="shint" role="status"></div></div><div class="sfooter">' +
        (edit ? btn('back','取消') + btn('apply','确认测量数据') : btn('edit','调整站姿') + btn('more','查看其他尺码' + icon('arrow-right',18))) + '</div>';
      paint();
      pane.scrollTop = 0;
      main.tabIndex = -1;
      main.focus();
    }
    function preview(key) {
      if (setup[key] != null) return setup[key];
      if (key === 'length') return result.EU ? Math.round(result.EU * 20 / 3) : null;
      return key === 'span' ? size.stance : 0;
    }
    function paint(typed) {
      const st = root.JonesFit.stance(size,result.EU,setup);
      const regular = dir === 'regular';
      const unusual = st && st.span > Math.min(size.len * 0.68, size.effEdge);
      const obj = st && !unusual ? current(size,st,regular,points) : null;
      const notes = find('.shint');
      const board = find('.sboard');
      const underside = !edit && view === 'sole';
      const picture = pair[underside ? 1 : 0];
      board.dataset.face = underside ? 'base' : 'top';
      board.dataset.nose = regular ? 'left' : 'right';
      for (const t of main.querySelectorAll('.stabs button')) t.setAttribute('aria-pressed',String(t.dataset.action === (edit ? dir : view)));
      if (edit) {
        for (const el of main.querySelectorAll('select')) {
          const value = setup[el.dataset.angle];
          el.value = value == null ? '' : value;
        }
        for (const p of main.querySelectorAll('[data-preset]')) {
          const [,a,b] = presets[p.dataset.preset];
          p.setAttribute('aria-pressed',String(setup.fa === a && setup.ba === b));
        }
        for (const field of main.querySelectorAll('.srange')) {
          const key = field.dataset.field, number = field.querySelector('[type=number]'), range = field.querySelector('[type=range]');
          const v = preview(key);
          if (number !== typed) number.value = setup[key] == null ? '' : setup[key];
          number.placeholder = key === 'length' ? (v ? '估算 ' + v : '请测量') : key === 'span' ? '参考 ' + v : '0';
          range.value = v == null ? (Number(range.min)+Number(range.max))/2 : v;
          range.style.setProperty('--pct', (range.value - range.min) * 100 / (range.max - range.min) + '%');
        }
      } else {
        find('.sfeet').innerHTML = obj ? obj.feet.map((f,j) => closeup(obj,j,picture,underside)).join('') : '';
        find('.slegend').hidden = !obj;
        if (obj) find('.slegend span').textContent = (st.measured ? '外底 ' : '外底估算 ') + Math.round(st.length*10) + ' mm';
      }
      let title, msg;
      if (obj) {
        board.innerHTML = overview(obj,edit,picture,underside);
        const names = obj.feet.filter(f => Math.abs(Math.max(f.toe,f.heel)-st.max) < .0001).map(f => f.name).join('和');
        const side = st.offset > 0 ? '鞋尖' : st.offset < 0 ? '鞋跟' : '单侧';
        title = st.max < .05 ? '估算鞋底没有伸出板刃' : names + side + '出界最多，约 <strong>' + cm(st.max) + ' cm</strong>';
        msg = st.max > 2 ? '已超过 2 cm 提示线，请装靴检查居中位置和实际刃角。' :
          st.max >= 1.7 ? '接近 2 cm 提示线，深刻滑前请装靴复核余量。' : '按脚位板宽与鞋底投影估算，请装靴复核余量。';
      } else {
        board.innerHTML = '<div class="splaceholder"><img src="' + picture + '" alt=""><span>' +
          root.JonesUI.name(model) + ' ' + size.size + ' cm</span></div>';
        title = unusual ? '站距偏大，请复核' : setup.fa == null || setup.ba == null ? '请选择双脚角度' : '请填写雪鞋外底长或鞋码';
        msg = unusual ? '站距超过板长的 68% 或有效刃长，暂不展示出界量。' : '补全角度和外底长或鞋码后，即可估算出界量。';
      }
      if (obj && underside) msg = st.max > 2 ? '鞋尖朝下。出界超过 2 cm，请装靴复核。' : '从板底向上看，鞋尖朝下，仅显示伸出板刃的鞋底。';
      if (edit && !unusual) msg = '居中填 0，向鞋尖偏移填正值，向鞋跟填负值。';
      notes.innerHTML = icon('info',18) + '<div><b>' + title + '</b><p>' + msg + '</p></div>';
    }
    function close(apply,sizeKey) {
      if (!active) return;
      active=false;
      pane.remove();
      document.body.classList.remove('measuring');
      if (hidden == null) page.removeAttribute('aria-hidden');
      else page.setAttribute('aria-hidden', hidden);
      if (opener && document.body.contains(opener)) opener.focus();
      if (apply) onApply({setup:setup,stanceDir:dir,size:sizeKey || size.size});
    }
    function back() {
      if (!popup.hidden) {
        popup.hidden=true;
        main.removeAttribute('aria-hidden');
        find('.sheader button').focus();
      } else if (edit && !editing) {
        edit=false;
        setup=Object.assign({},initial);
        dir=direction;
        render();
      } else close(false);
    }
    function showHelp(spec) {
      const items = spec ? [
        ['建议体重', size.wMin + '–' + size.wMax + (size.wOpen?'+':'') + ' kg'],
        ['雪鞋欧码', size.euMin === 0 ? '≤ ' + size.euMax : size.euMin + (size.euMax ? '–' + size.euMax : '+')],
        ['板头 / 板腰 / 板尾', size.nose + ' / ' + size.waist + ' / ' + size.tail + ' cm'],
        ['有效刃',size.effEdge + ' cm'],['侧切半径',size.sidecut + ' m'],['参考站距',size.stance + ' cm']
      ] : [];
      const body = spec ? '<div class="svalues">' + items.map(([l,v]) => '<div><span>' + l + '</span><b>' + v + '</b></div>').join('') +
        '</div><p>点击尺码可返回选码结果，按同一组数据重新核对。</p>' +
        '<div class="ssizes">' + model.sizes.map(s => btn('size',s.size,'data-size="' + s.size + '" aria-pressed="' + (size === s) + '"')).join('') + '</div>' :
        '<h3>板头和站位</h3><p>俯视时鞋尖朝上。切换鞋底时，沿板身长轴翻转，鞋尖朝下，板头方向不变。正角朝板头，负角朝板尾。</p>' +
        '<h3>测量与偏移</h3><p>雪鞋外底长量鞋尖至鞋跟。居中填 0，向鞋尖偏移填正值，向鞋跟填负值。外底未填时由欧码估算，站距未填时使用手册参考值。</p>' +
        '<h3>出界量</h3><p>横线标记脚位处的板刃。橙色表示超出板刃的部分。鞋底视角下被雪板遮挡的鞋底不会显示。鞋底轮廓和孔位为示意，请装靴复核实际余量。</p>';
      popup.innerHTML = '<div role="dialog" aria-modal="true"><div class="sheading"><h2>' +
        (spec ? root.JonesUI.name(model) + ' ' + size.size : '读图说明') + '</h2>' + btn('back',icon('x',20),'aria-label="关闭"') +
        '</div>' + body + btn('back','知道了') + '</div>';
      popup.hidden = false;
      main.setAttribute('aria-hidden','true');
      popup.querySelector('button').focus();
    }
    pane.addEventListener('click', event => {
      if (event.target === popup) return back();
      const b = event.target.closest('button');
      if (!b) return;
      const action = b.dataset.action;
      if (action === 'back') return back();
      if (action === 'help' || action === 'spec') return showHelp(action === 'spec');
      if (action === 'more') { close(false); onApply({more:true}); return; }
      if (action === 'size') return b.dataset.size === size.size ? back() : close(true,b.dataset.size);
      if (action === 'edit') { edit=true; return render(); }
      if (action === 'apply') {
        const invalid = main.querySelector('input:invalid');
        if (invalid) { invalid.focus(); invalid.reportValidity(); return; }
        return close(true);
      }
      if (action === 'reset') { setup=Object.assign({},initial); dir=direction; return render(); }
      if (action === 'regular' || action === 'goofy') dir=action;
      if (action === 'upper' || action === 'sole') view=action;
      if (action === 'angles') { const p=presets[b.dataset.preset]; setup.fa=p[1]; setup.ba=p[2]; }
      if (action === 'minus' || action === 'plus') {
        const key = b.closest('.srange').dataset.field;
        const range = b.parentNode.querySelector('input');
        range.stepUp(action === 'plus' ? 1 : -1);
        setup[key] = +range.value;
      }
      paint();
    });
    pane.addEventListener('input', event => {
      const el = event.target;
      if (el.tagName !== 'INPUT' || !el.validity.valid) return;
      setup[el.closest('.srange').dataset.field] = el.value === '' ? null : +el.value;
      paint(el);
    });
    pane.addEventListener('change', event => {
      const el = event.target;
      if (el.dataset.angle) { setup[el.dataset.angle]=el.value === '' ? null : +el.value; paint(); }
    });
    pane.addEventListener('keydown',event => {
      if (event.key === 'Escape') { event.preventDefault(); back(); return; }
      if (event.key !== 'Tab') return;
      const fields = (popup.hidden ? main : popup).querySelectorAll('button,input,select');
      const first=fields[0], last=fields[fields.length-1];
      if ((event.shiftKey && event.target===first) || (!event.shiftKey && event.target===last)) {
        event.preventDefault();
        (event.shiftKey?last:first).focus();
      }
    });
    render();
  }
  root.JonesStance = {open, profile};
})(window);
