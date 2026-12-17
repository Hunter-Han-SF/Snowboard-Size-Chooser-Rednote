begin('品牌识别与界面样式')
intro('品牌标识、配色与字体','R8 采用黑白界面与橙色强调，标识和文字分别排版。')
for j,b in enumerate([white,black]):
    x=42+250*j
    box(x,163,244,113,b)
    logo(x+39,203,166,j==1)
text('组合标与留白',42,320,20,'B')
para('首页使用 Jones 横版组合标。浅色底配黑标，深色底配白标。部分海报的标识随主题着色，也可统一改用黑白版。',42,355,488,16,'R',dim,26,3)
text('界面配色',42,466,20,'B')
for i,(hexv,t) in enumerate([('#171817','文字与按钮'),('#F3F3EF','浅色底'),('#FF501B','交互强调'),('#BA380D','重点文字')]):
    x=42+124*i
    box(x-1,491,119,60,rule,.8);box(x,492,117,58,hexv)
    text(hexv,x,577,14,'G');text(t,x,601,14,'R',dim)
line(566,163,566,617)
text('HOWLER',601,258,89,'A')
text('158',601+sw('HOWLER','A',89)+20,258,89,'A',orange)
text('cm',601+sw('HOWLER158','A',89)+31,258,20,'G',orange)
text('型号和尺码',603,320,20,'B')
para('主要型号与板长采用 Anton，英文及数字正文采用 Inter Tight，中文使用系统黑体。六款主题海报另配展示字体，长名称可自动分行。',603,355,435,16,'R',dim,26,3)
text('可调整的样式',603,466,20,'B')
para('橙色突出操作入口和关键数字。雪板详情中，最高分的地形条与分值同时变为橙色，并列时一同标出。强调色与字体均可调整。',603,505,437,16,'R',dim,26,4)
shortcut(603,612,'查看长型号样张','formats',14,accent)
foot('标识参考 Jones Brand Guidelines（2019 年 8 月版）。本册界面中的滑手资料均为虚构示例。','标识与字体素材','assets')
finish()
screenid=1
for key,ch,desc,items in chapters:
    for j,row in enumerate(items):
        screenpage(key,ch,screenid,row,j==0)
        screenid+=2
assert c.getPageNumber()==nav['gallery']
begin('分享卡总览')
intro('14 款背景，三种分享版式','点选任一主题，可查看单板、隐私和对比三张成图。')
for i,(key,title,*rest) in enumerate(motifs):
    x=42+144*(i%7);y=157+228*(i//7)
    image(key+'-single',x,y,132,176,True)
    text(num(i+1),x,y+202,15.5,'A',accent)
    text(title,x+29,y+201,14,'B')
    link(x,y,132,211,key)
line(42,603,1038,603)
text('01–06',42,635,15,'G',accent)
text('产品册摄影及 Jonestopia 地图',107,635,15,'B')
text('07–14',494,635,15,'G',accent)
text('AI 辅助插画，其中凌空另合成了所选型号的板底图',562,635,15,'B')
foot('三种版式均输出 1080 × 1440 px。可按主题单独换图，也可用整套当季主视觉统一替换。','海报与素材反馈','artvote')
finish()
for j,(key,title,subtitle,source,note,credit) in enumerate(motifs):
    n=num(j+1)
    begin('海报 '+n+'  /  '+title,'分享卡样张',j in [1,3,6,7,11],level=1)
    text(n,42,126,37,'A',accent);text(title,109,126,34,'B')
    text(source,1038,123,16,'B',dim,'right')
    for k,(suffix,caption) in enumerate([('single','单板选码'),('private','隐私模式'),('compare','型号对比')]):
        x=42+k*341
        image(f'{key}-{suffix}',x,151,314,314*4/3,True)
        if suffix=='compare':caption='型号对比 · 自选排名' if key=='air' else '型号对比 · 推荐顺序'
        text(caption,x+157,596,15.2,'B',ink,'center')
    line(42,615,1038,615)
    text('素材说明',42,651,16,'B',accent)
    para(note,134,650,617,15.2,'R',ink,24,2)
    shortcut(807,651,'总览','gallery',14)
    shortcut(909,651,'海报反馈','artvote',14)
    small='滑手 / 摄影    '+credit if j in (0,1) else ('图源    /    '+credit if j<6 else '画面元素    /    '+credit)
    text(small,42,701,11.7,'R',dim,maxw=650)
    text('1080 × 1440 px    /    3:4',1038,701,12,'G',dim,'right')
    finish()
begin('特殊版式与长型号','分享卡样张')
intro('长型号与儿童套装','板图按版式缩放，实际板长以卡片数字为准。')
for j,(pic,t,s) in enumerate([('felt-long','长型号自动分行','保留系列名、版本号和 Split 后缀。'),('cable-long','三款长型号并排','板图编号对应各栏，第二行使用整栏宽度。'),('leap-kid','儿童套装','产品位展示包装，滑手脚下使用盒内板底图。')]):
    x=42+j*341
    image(pic,x,151,314,314*4/3,True)
    text(t,x,602,18,'B');text(s,x,631,13.8,'R',dim,maxw=316)
foot('左图与中图展示分离板型号的换行方式。右图展示儿童套装的包装图和板底图如何分别使用。','查看海报总览','gallery')
finish()
