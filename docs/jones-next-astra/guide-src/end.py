def assetrow(j,key,title,where,what,supply,art,dest):
    y=181+j*115
    line(42,y,1038,y)
    x=42
    box(x,y+13,129,94,'#E1E3DF')
    if art=='logo':
        box(x,y+13,129,94,black)
        logo(x+12,y+49,105,True)
    elif art=='type':
        text('158',x+14,y+83,54,'A',black)
        text('cm',x+95,y+84,16,'G',red)
    elif art=='boards':
        picture(src/'top.png',x+25,y+15,32,90,True,True)
        picture(src/'base.png',x+71,y+15,32,90,True,True)
    elif art=='tech':
        box(x,y+13,129,94,'#141717')
        picture(src/'tech.png',x+14,y+15,101,90,True,True)
    elif art=='data':
        text('HOWLER',x+10,y+46,22,'A')
        text('158',x+10,y+91,37,'A',red)
        text('cm',x+73,y+92,15,'G')
    elif art=='mixed':
        for i,k in enumerate(['air','felt','ibex']):
            image(k+'-single',x+i*43,y+31,42,56)
    else:
        piece=art if art!='quiz' else 'flow/q7On'
        if art=='quiz':clip(piece,x,y+13,129,94,160,346,-15,-22)
        elif art=='map':clip('map',x,y+13,129,94,129,157,0,-28)
        else:clip(piece,x,y+13,129,94,129,182,0,-11)
    text(key,192,y+36,14,'G',accent)
    text(title,192,y+67,18,'B',maxw=193)
    text(where,192,y+94,13,'R',dim,maxw=183)
    link(x,y+3,328,115,dest)
    arrow(365,y+35,accent)
    para(what,400,y+36,288,15.2,'R',ink,23.5,4)
    para(supply,716,y+36,321,15.2,'R',dim,23.5,4)
def assethead(title,small):
    begin(title,'素材说明与替换方式')
    intro(title,small)
    for x,t in [(42,'当前示例'),(192,'素材与使用位置'),(400,'当前使用的内容'),(716,'可替换范围与建议格式')]:
        text(t,x,168,13.2,'B',dim)
assethead('品牌标识和产品资料','01  /  02      左侧示例可跳转至对应页面。')
assetrow(0,'A1','品牌标识','首页、分享卡、工具封面','Jones 横版组合标。界面以黑白两版为主，部分海报沿用主题色。','可换用当季组合标或深浅底版本。矢量原稿或透明 PNG 便于调整尺寸和留白。','logo','style')
assetrow(1,'A2','字体与界面色','界面、海报标题与数字','型号与板长用 Anton，正文用 Inter Tight 和系统中文黑体。','标题、数字和正文可单独换用品牌字体。按钮、选中标记和强调数字的颜色也可分别调整。','type','style')
assetrow(2,'A3','板面、板底与套装','目录、站姿、对比、海报','常规板展示板面与板底。儿童套装用包装图，站姿页用盒内单板。','可按型号和配色更新图像。板头朝上、比例一致的透明正视图可同时用于目录和海报。','boards','find')
assetrow(3,'A4','尺码与产品文案','详情、选码、对比、反查','产品目录收录 48 款产品、276 条尺码规格。详情页按型号展示地形评分、滑行特点和设计故事。','产品清单、尺码表和每款板的中文介绍可分开更新。宽板、窄板等版本保留完整尺码后缀。','data','flow/detailInfo')
foot('产品图与文字可分开更新。匹配结果由工具根据产品规格和滑手输入计算。','摄影与插画','media')
finish()
assethead('结构图、摄影与插画','02  /  02      可按使用位置单独替换，也可整套更新。')
assetrow(0,'B1','结构与装备示意','结构透视、站姿和出界','透视页叠加板芯与构造图。站姿页用装备示意图展示角度和出界量。','可换用同方向的板身分层图、侧视轮廓或装备俯视图。透明图片或分层矢量图便于对齐。','tech','xray')
assetrow(1,'B2','滑手与雪山摄影','首页、档案、问卷、偏好','滑行和雪山照片用于首页横幅、建档页头图、问卷题图和三张操控偏好图卡。','可替换为当季摄影。横幅保留标题留白，图卡保留动作主体，选用无字原片便于多种裁切。','ridge','me/profile-prefs')
assetrow(2,'B3','地图与品牌插画','收藏、历史空页及海报 03','收藏和历史空页使用 Jonestopia 地图。海报「山野地图」使用其中的山脊线稿。','可整图更新，也可只换海报局部。高分辨率插画便于放大查看或制作单色版本。','map','me/favorites-empty')
assetrow(3,'B4','分享卡主视觉','14 款背景，三种版式','01–06 使用产品册摄影或品牌地图。07–14 使用 AI 辅助插画。「凌空」另合成实际板底图。','每款都能换用当季摄影或插画。建议采用至少 1080 × 1440 px 的 3:4 竖版无字原图，留出板图和标题位置。','mixed','gallery')
foot('同一主题的单板卡、隐私卡和对比卡共用背景。更换主题图时可分别调整三种版式的裁切。','功能与样式反馈','decision')
finish()

def choices(xlist,y,group,opts,label):
    for x,(key,cap) in zip(xlist,opts):
        c.acroForm.radio(name=group,value=key,selected=False,tooltip=label,buttonStyle='circle',shape='circle',
            borderWidth=1.05,borderColor=HexColor('#69716C'),fillColor=HexColor('#FFFFFF'),textColor=HexColor('#A3330E'),
            size=17,x=x-8.5,y=H-y-8.5,fieldFlags='radio',annotationFlags='print')
def opthead(xs,y,opts):
    for x,(_,n) in zip(xs,opts):text(n,x,y,14,'B',dim,'center')
begin('功能与样式反馈','可选反馈')
intro('功能与样式反馈','按需记录想法，可勾选、批注或留空。')
opts=[('Keep','保留'),('Revise','调整'),('Discuss','其他想法')]
xs=[788,891,993]
opthead(xs,176,opts)
text('点击项目返回相关章节',42,176,14,'B',dim)
text('界面内容',310,176,14,'B',dim)
topics=[
 ('视觉识别','标识用色、强调色、中文字体和标题样式','style'),
 ('目录与产品资料','搜索方式、产品图样式、板款详情的展开方式','find'),
 ('问卷与推荐','问题顺序、地形图卡、推荐结果的阅读顺序','quiz'),
 ('尺码与装备','选码提示、刻度图和站姿示意的呈现方式','fit'),
 ('对比与反查','对比表的阅读顺序、自动保存和恢复推荐入口','compare'),
 ('结构透视','扫描交互、构造图层、技术说明的阅读体验','xray'),
 ('档案与记录','建档流程、偏好点选、滑手切换与访客模式','rider'),
 ('分享与隐私','自选排名、隐私开关、海报预览和评论入口','share')]
for j,(t,d,key) in enumerate(topics):
    y=193+j*49
    line(42,y,1038,y)
    text(num(j+1),42,y+32,15,'A',accent);text(t,80,y+32,16.4,'B')
    arrow(257,y+29,accent)
    link(42,y+2,235,45,key)
    text(d,310,y+31,15,'R',dim,maxw=417)
    choices(xs,y+24.5,'topic_'+num(j+1),opts,t)
line(42,585,1038,585)
text('批注示例',42,625,15,'B',accent)
text('「首页保留左侧标题和速查入口，背景换为当季滑行照片。」',146,625,15.3,'R')
foot('本页可以留空。支持表单的 PDF 阅读器可将勾选结果另存为副本。','海报与素材反馈','artvote')
finish()
begin('海报与素材反馈','可选反馈')
intro('海报与素材反馈','点击缩略图可看三种版式。选项用于记录偏好，可留空。')
opts=[('Keep','保留'),('Layout','调版'),('Swap','换图'),('Remove','移除')]
for k in range(2):
    x=42+515*k
    text('主题',x,171,14,'B',dim)
    xs=[x+222+74*i for i in range(4)]
    opthead(xs,171,opts)
    for j in range(7):
        i=k*7+j
        key,t=motifs[i][:2]
        y=184+j*57
        line(x,y,x+481,y)
        image(key+'-single',x,y+6,33.75,45)
        text(num(i+1),x+49,y+35,16,'A',accent)
        text(t,x+83,y+35,15.4,'B')
        link(x,y+1,184,54,key)
        choices(xs,y+28,'poster_'+num(i+1),opts,t)
    line(x,583,x+481,583)
text('换图示例',42,625,15,'B',accent)
text('「海报 09 凌空保留蓝黄配色，主图换成队员抓板照，板底图仍随型号变化。」',146,625,15.3,'R')
foot('每个主题可独立调整。勾选只保存在 PDF 副本中，不会更改小工具。','回到目录','contents')
finish()
assert c.getPageNumber()==TOTAL+1
c.save()
print('Saved',out,out.stat().st_size)
