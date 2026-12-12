# index.html → en.html (English meta so English link previews never show Korean)
import re,os
d=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s=open(os.path.join(d,'index.html'),encoding='utf-8').read()
s=s.replace('<html lang="ko">','<html lang="en">',1)
s=s.replace('<title>이음마을</title>','<title>Tilevale</title>',1)
desc='Build a storybook land with friends, one tile at a time — an online tile-laying board game'
s=re.sub(r'<meta name="description" content="[^"]*">',f'<meta name="description" content="{desc}">',s,1)
s=re.sub(r'<meta property="og:title" content="[^"]*">','<meta property="og:title" content="Tilevale">',s,1)
s=re.sub(r'<meta property="og:description" content="[^"]*">',f'<meta property="og:description" content="{desc}">',s,1)
open(os.path.join(d,'en.html'),'w',encoding='utf-8').write(s)
print('en.html written')
