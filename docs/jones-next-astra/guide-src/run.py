import sys
for file in ('book.py','sections.py','end.py'):
    exec(compile(open(file,'r',encoding='utf-8').read(),file,'exec'))
