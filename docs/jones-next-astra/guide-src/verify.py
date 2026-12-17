from pathlib import Path
from pypdf import PdfReader, PdfWriter
import json,sys,hashlib,re
sys.stdout.reconfigure(encoding='utf-8')
d=Path('tmp/pdfs')
chapters=json.loads(Path('pages.json').read_text('utf-8'))
screens=[r for ch in chapters for r in ch[-1]]
motifs=json.loads(Path('motifs.json').read_text('utf-8'))
def compact(s):return ''.join(s.split())
def verify(path):
    pdf=PdfReader(path)
    assert len(pdf.pages)==63 and not pdf.is_encrypted
    doc=pdf.trailer['/Root']
    assert '/OpenAction' not in doc and '/Names' not in doc and not doc['/AcroForm'].get('/NeedAppearances')
    pids={p.indirect_reference.idnum:i+1 for i,p in enumerate(pdf.pages)}
    def bookmarks(root):
        return [n for e in root for n in (bookmarks(e) if isinstance(e,list) else [pdf.get_destination_page_number(e)+1])]
    assert bookmarks(pdf.outline)==list(range(1,64))
    alltext=[];widgets=0;links={}
    for no,page in enumerate(pdf.pages,1):
        assert float(page.mediabox.width)==1080 and float(page.mediabox.height)==720
        t=compact(page.extract_text());alltext.append(t)
        assert not re.search(r'file:///|Users\\|[A-Z]:[\\/]|\\\\|�|赤峰|undefined|NaN|work/brand|[Tt]est|[Dd]ebug',t),t
        if no>1: assert (str(no).zfill(2)+'/63') in t,(no,t[:50])
        assert not re.search('审阅|确认|核对|复核|审查|审核|请|校对|批准|审批|提报|提供|是否|建议提交|R7|R5|品牌方|当季批准|[？?]', t), (no,t)
        if 4<=no<=43:
            row=screens[no-4]
            for x in [0,2,3,5,6,7,8]:
                assert compact(row[x]) in t,(no,row[x])
        if 45<=no<=58:
            k=motifs[no-45]
            assert k[1] in t and compact(k[4]) in t
            assert ('AI辅助' in t)==(no>=51)
        links[no]=[]
        for ref in page['/Annots']:
            obj=ref.get_object()
            x1,y1,x2,y2=obj['/Rect']
            assert 0<=x1<x2<=1080 and 0<=y1<y2<=720,(no,obj)
            if obj['/Subtype']=='/Link':links[no].append(pids[obj['/Dest'][0].idnum])
            elif obj['/Subtype']=='/Widget':
                assert no in (62,63) and obj['/AS']=='/Off' and '/Off' in obj['/AP']['/N']
                widgets+=1
            else: raise ValueError(obj)
        assert 2 in links[no]
    assert links[2][1:11]==[3,4,9,16,24,29,32,39,44,60],links[2]
    assert links[44][1:15]==links[63][1:15]==list(range(45,59))
    assert links[62][1:9]==[3,4,9,16,24,29,32,39]
    assert 'R8' in alltext[0] and '设计故事' in alltext[7] and '滑行特点' in alltext[7] and '标识' in alltext[2] and '自选组合自动保存' in alltext[24]
    assert '点选操控偏好' in alltext[32] and '自定义LINEUP' in alltext[39]
    terms = ' '.join(str(x.title) for x in pdf.outline if not isinstance(x,list)) + str(pdf.metadata)
    assert not re.search('审阅|核对|确认|复核|R7|R5',terms),terms
    for n in range(1,64):
        if 4<=n<=43: assert links[n]==[2,60,62]+({25:[40],40:[51]}.get(n,[])),(n,links[n])
    fields=pdf.get_fields()
    assert len(fields)==22 and widgets==80
    print(path.name,'63 outlines and pages',sum(map(len,links.values())),'active links, 22 radio groups, 80 radio options.')
    # Test a separate copy including each of the allowable choices.
    tmp=PdfWriter(clone_from=pdf)
    changes={}
    for j,(key,field) in enumerate(fields.items()):
        ops=[op for op in field['/_States_'] if op!='/Off']
        assert len(ops)==(3 if key.startswith('topic_') else 4)
        changes[key]=str(ops[j%len(ops)])
    tmp.update_page_form_field_values(None,changes,auto_regenerate=False)
    sample=d/(path.stem+'-formtest.pdf')
    with sample.open('wb') as stream:tmp.write(stream)
    filled=PdfReader(sample)
    for k,f in filled.get_fields().items():
        assert str(f['/V'])==changes[k],(k,f)
        states=[str(kid.get_object()['/AS']) for kid in f['/Kids']]
        assert states.count(changes[k])==1 and states.count('/Off')==len(states)-1,(k,states)
    print('Passed save / reopen field value and widget appearance test')
    return alltext
assert verify(d/'review-lite.pdf')==verify(d/'review-hi.pdf')
print('Editions have identical text')
