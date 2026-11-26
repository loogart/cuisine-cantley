from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit,unquote
root=Path(__file__).resolve().parents[1]/'dist';errors=[]
class P(HTMLParser):
 def __init__(self):super().__init__();self.links=[];self.ids=[];self.h1=0
 def handle_starttag(self,t,a):
  d=dict(a)
  if t=='h1':self.h1+=1
  if d.get('id'):self.ids.append(d['id'])
  for k in ['href','src']:
   if d.get(k):self.links.append(d[k])
parsed={}
for f in root.rglob('*.html'):
 p=P();p.feed(f.read_text());parsed[f.resolve()]=p
for f,p in parsed.items():
 if p.h1!=1:errors.append(f'{f.name}: {p.h1} main headings')
 for id in set(p.ids):
  if p.ids.count(id)>1:errors.append(f'{f.name}: duplicate {id}')
 for link in p.links:
  u=urlsplit(link)
  if u.scheme or u.netloc:continue
  dest=(f.parent/unquote(u.path)).resolve() if u.path else f
  if not dest.exists():errors.append(f'{f.name}: missing {link}')
  elif u.fragment and dest in parsed and u.fragment not in parsed[dest].ids:errors.append(f'{f.name}: missing anchor {link}')
print('Checked',len(parsed),'pages; local link, heading and asset errors:',len(errors))
print('\n'.join(errors));assert not errors
