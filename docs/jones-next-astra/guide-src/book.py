from pathlib import Path
import json,sys,re
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab import rl_config
rl_config.useA85=0
sys.stdout.reconfigure(encoding='utf8')
edition=sys.argv[1] if len(sys.argv)>1 else 'hi'
if edition not in ('hi', 'lite'):
    raise ValueError('Use hi or lite')
src=Path('tmp')/edition
brand=Path('../../../materials/Brand Ressources 2/logos/PNGs')
if not all((brand/f'jones-horizontal-logo-{key}.png').exists() for key in ('white','black')):
    # Reuse the two embedded marks in the published R8 guide on clean checkouts.
    from pypdf import PdfReader
    original=PdfReader('../Jones-Next-Astra-UI-02-R8-Design-Guide.pdf')
    brand=Path('tmp/marks')/edition
    brand.mkdir(parents=True,exist_ok=True)
    for i,key in enumerate(('white','black')):
        mark=next(item.image for item in original.pages[i].images if item.image.size==(2500,1020))
        mark.save(brand/f'jones-horizontal-logo-{key}.png')
    original.close()
chapters=json.loads(Path('pages.json').read_text(encoding='utf8'))
motifs=json.loads(Path('motifs.json').read_text(encoding='utf8'))
W,H=1080,720
out=Path('tmp/pdfs')/('review-'+edition+'.pdf')
out.parent.mkdir(parents=True,exist_ok=True)
for n,file in [('B','C:/Windows/Fonts/msyhbd.ttc'),('R','C:/Windows/Fonts/msyh.ttc'),('A','font/Anton.ttf'),('GR','C:/Windows/Fonts/arial.ttf'),('G','C:/Windows/Fonts/arialbd.ttf')]:
    fm.registerFont(TTFont(n,file,subfontIndex=0))
paper='#EFEFEB';black='#161816';muted='#525753';orange='#FB501C';red='#B83C10';dark='#151819'
white='#FFFFFF';rule='#BEC1B9';soft='#E5E7E0';accentD='#FF8158'
c=canvas.Canvas(str(out),pagesize=(W,H),pageCompression=1,lang='zh-CN')
c.setTitle('JONES 26/27 雪板尺码选择助手 | 小红书小工具 · 功能与设计说明')
c.setSubject('R8 · 选板与雪板详情、尺码推荐、滑手档案、自选对比、分享卡样张、素材说明与反馈')
c.setCreator('Jones Next Astra | UI-02 R8')
c.setAuthor('雪板尺码选择助手项目组')
c.setViewerPreference('DisplayDocTitle','true')
nav={'title':1,'contents':2,'style':3}
page=4
for key,chapter,desc,items in chapters:
    nav[key]=page
    for item in items:
        nav[item[1]]=nav[item[4]]=page
        page+=1
nav['gallery']=page
for i,row in enumerate(motifs):nav[row[0]]=page+1+i
for i,key in enumerate(['formats','assets','media','decision','artvote']):nav[key]=page+1+len(motifs)+i
TOTAL=nav['artvote']
def num(n):return str(n).zfill(2)
def sw(s,f,z):return fm.stringWidth(s,f,z)
def text(s,x,y,z=16,f='R',col=None,align='left',maxw=0):
    if col is None: col=ink
    size=z
    if maxw and sw(s,f,size)>maxw:size*=maxw/sw(s,f,size)
    if size<z*.85:print('tight',pg,s,size)
    width=sw(s,f,size)
    left=x if align=='left' else x-width if align=='right' else x-width*.5
    assert left>=-0.2 and left+width<=W+.2 and 0<=y<=H,(s,left,width,y)
    c.setFont(f,size)
    c.setFillColor(HexColor(col))
    c.drawString(left,H-y,s)
    return width
def wrap(s,w,f,z):
    out=[]
    for p in s.split('\n'):
        buff=''
        for word in re.findall(r"Inter Tight|Big Horn|Freecarver 6000s(?: 158N)?|(?:EU|Stratos|Howler|Flagship) [0-9]+(?:\.[0-9]+)?[NW]?|[0-9]+(?:\.[0-9]+)? (?:cm|mm|kg|px)|[A-Za-z0-9]+(?:[./–+\-°·′’][a-zA-Z0-9]+)*[°+%]?|.",p):
            if not buff and word.isspace():continue
            if sw(buff+word,f,z)>w and word not in '，。、？；！：”）】」’' and buff:
                nxt=''
                if buff[-1] in '（“「【':nxt=buff[-1];buff=buff[:-1]
                out.append(buff.strip());buff=nxt+word.lstrip()
            else:buff+=word
        if buff.strip():out.append(buff.strip())
    return out
def para(s,x,y,w,z=16,f='R',col=None,leading=25,maxlines=3):
    if col is None:col=dim
    lines=wrap(s,w-10,f,z)
    if len(lines)>maxlines:print('overflow',pg,len(lines),maxlines,s)
    for k,t in enumerate(lines):text(t,x,y+leading*k,z,f,col,maxw=w)
    return y+(len(lines)-1)*leading
def box(x,y,w,h,color,opacity=1):
    c.saveState()
    c.setFillColor(HexColor(color))
    if opacity!=1:c.setFillAlpha(opacity)
    c.rect(x,H-y-h,w,h,stroke=0,fill=1);c.restoreState()
def line(x1,y1,x2,y2,color=None,lw=.8):
    c.setLineWidth(lw);c.setStrokeColor(HexColor(color or hair))
    c.line(x1,H-y1,x2,H-y2)
def picture(path,x,y,w,h,alpha=False,keep=False):
    c.drawImage(str(path),x,H-y-h,width=w,height=h,preserveAspectRatio=keep,anchor='c',mask='auto' if alpha else None)
def image(name,x,y,w,h,edge=False):
    if edge:
        box(x-1,y-1,w+2,h+2,white if isdark else '#0A140A',.11 if isdark else .09)
        box(x,y+h+1,w,2,'#111518',.05)
    picture(src/(name.replace('/','-')+'.jpg'),x,y,w,h)
def clip(name,x,y,w,h,pw,ph,px,py):
    c.saveState()
    path=c.beginPath();path.rect(x,H-y-h,w,h);c.clipPath(path,stroke=0,fill=0)
    image(name,x+px,y+py,pw,ph);c.restoreState()
def logo(x,y,w,reverse=False):
    # The supplied transparent mark has a built-in 324 px margin on each side.
    factor=w/1854
    picture(brand/('jones-horizontal-logo-'+('white' if reverse else 'black')+'.png'),x-324*factor,y-324*factor,2500*factor,1020*factor,True)
def link(x,y,w,h,dest):
    target=nav[dest] if isinstance(dest,str) else dest
    c.linkRect('',f'p{target}',(x,H-y-h,x+w,H-y),thickness=0,relative=0)
def arrow(x,y,col=None,sz=8):
    col=col or ink
    line(x,y,x+sz,y-sz,col,1.4);line(x+sz,y-sz,x,y-sz,col,1.4);line(x+sz,y-sz,x+sz,y,col,1.4)
def shortcut(x,y,label,target,size=14,col=None):
    col=col or ink
    w=text(label,x,y,size,'B',col)
    arrow(x+w+8,y-1,col,8);link(x-5,y-21,w+28,30,target)
    return w
def intro(title,sub=None):
    box(42,96,5,30,orange);text(title,61,124,33,'B',ink,maxw=685)
    if sub:text(sub,1038,122,14,'R',dim,'right',430)
def begin(title,label=None,night=False,level=0,head=True,short=None):
    global pg,isdark,bg,ink,dim,hair,accent
    pg=c.getPageNumber()
    isdark=night
    bg=dark if night else paper
    ink=white if night else black
    dim='#CCD0CD' if night else muted
    hair='#525855' if night else rule
    accent=accentD if night else red
    box(0,0,W,H,bg)
    c.bookmarkPage(f'p{pg}',fit='Fit')
    c.addOutlineEntry(num(pg)+'   '+(short or title),f'p{pg}',level,closed=False)
    if head:
        logo(42,20,111,night)
        line(172,23,172,42,hair)
        text('26 / 27',191,39,14,'G')
        text(label or title,268,39,15,'B',maxw=320)
        text('雪板尺码选择助手    /    功能与设计说明',873,39,13,'R',dim,'right')
        line(892,23,892,42,hair)
        text('目录',913,39,13,'B')
        arrow(947,38,accent)
        text(num(pg)+'  /  '+str(TOTAL),1038,39,13,'G',ink,'right')
        link(896,10,145,43,2)
        line(42,63,1038,63)
def finish():c.showPage()
def foot(label,tab='功能与样式反馈',target='decision'):
    line(42,658,1038,658)
    text(label,42,692,14,'R',dim,maxw=791)
    shortcut(1038-sw(tab,'B',14)-18,692,tab,target)
def screenpage(key,chapter,n,row,first):
    title,p1,t1,d1,p2,t2,d2,action,note=row
    begin(title,chapter,key=='xray',0 if first else 1,short=chapter+'  /  '+title if first else title)
    box(42,116,35,3,orange)
    text('UI    /    '+num(n)+' - '+num(n+1),89,123,13,'G')
    text(title,40,186,33,'B',maxw=415)
    for j,(path,title,copy) in enumerate(((p1,t1,d1),(p2,t2,d2))):
        y=229+j*142
        line(42,y,452,y)
        text(num(n+j),42,y+38,24,'A',accent)
        text(title,92,y+37,19.5,'B',maxw=346)
        para(copy,92,y+70,358,16,'R',dim,24,3)
        x=489+j*286;w=263;h=w*844/390
        if path=='gear/trio-scan':
            clip(path,x,86,w,380,w,h,0,0)
            line(x,472,x+w,472,hair)
            text('中缝半剖   /   局部',x,496,13,'B',dim)
            clip('gear/trio-half',x,508,w,147,w,h,0,-160)
        else:
            image(path,x,86,w,h,True)
        text(num(n+j),x,685,16,'A',accent)
        text(title,x+31,684,14,'B',maxw=230)
    line(42,514,452,514)
    box(42,539,4,16,orange)
    text(action,56,554,15,'B',accent)
    para(note,42,587,408,15.5,'R',ink,24,3)
    shortcut(42,683,'素材清单','assets',13,dim)
    shortcut(166,683,'功能与样式反馈','decision',13,dim)
    if p1=='me/lineup-editor':shortcut(330,683,'自选海报样张','air',13,accent)
    if p1=='gear/compare-saved':shortcut(330,683,'编辑分享排名','me/lineup-editor',13,accent)
    finish()
begin('雪板尺码选择助手',night=True,head=False)
clip('ridge',0,0,1080,720,1080,1526,0,-168)
box(0,0,1080,720,'#0c100e',.68)
logo(42,21,130,True)
text('26 / 27     SNOWBOARD FINDER',202,41,13,'G')
text('JONES NEXT ASTRA    /    UI-02    /    R8',1037,41,12,'G',white,'right')
line(42,65,1038,65,'#A0A19E')
text('雪板尺码选择助手',40,132,41,'B')
box(391,101,6,31,orange)
text('小红书小工具',416,128,23,'B')
text('功能与设计说明     /     2026.12',1036,128,17,'B',white,'right')
screenOrder=[entry[pos] for ch in chapters for entry in ch[3] for pos in (1,4)]
for j,(pic,caption) in enumerate([('flow/home','挑选雪板'),('flow/fitResult','查看尺码'),('gear/xray-scan','结构透视'),('me/share-leap','分享选板卡')]):
    x=42+j*255
    image(pic,x,165,231,500,True)
    text(num(screenOrder.index(pic)+1),x,695,16,'A',accentD)
    text(caption,x+32,694,14,'B')
    link(x,163,231,500,pic)
shortcut(936,693,'查看目录',2,15,white)
finish()
begin('目录')
intro('功能与设计导览','点击章节跳转，点右上角「目录」返回。')
listing=[('style','视觉样式','品牌组合标、界面色彩与字体')]+[(k,t,d) for k,t,d,_ in chapters]+[('gallery','14 款分享卡','主题总览、三种版式和长型号示例'),('assets','素材与反馈','素材来源、替换方式与可选反馈表')]
for i,(key,st,copy) in enumerate(listing):
    x=42+518*(i//5);y=160+91*(i%5)
    line(x,y,x+478,y)
    text(num(i+1),x,y+38,21,'A',accent)
    text(st,x+53,y+36,19.5,'B')
    text(copy,x+53,y+65,14.5,'R',dim,maxw=355)
    text('P. '+num(nav[key]),x+449,y+36,14,'G',ink,'right')
    arrow(x+467,y+34,accent)
    link(x,y,478,90,key)
box(42,639,996,54,black)
text('快速跳转',59,673,15,'B',white)
for x,title,key in [(222,'自选对比','gear/compare-saved'),(395,'海报总览','gallery'),(560,'素材清单','assets'),(716,'功能反馈','decision'),(878,'海报反馈','artvote')]:
    shortcut(x,673,title,key,15,white)
finish()
