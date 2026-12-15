import zipfile,re,io,hashlib,difflib
from pathlib import Path
from PIL import Image
from xml.etree import ElementTree as ET
o=Path(__file__).parent
z=zipfile.ZipFile('docs/How-to-run-Pulse.docx')
for f in z.namelist():
 if f.endswith(('.xml','.rels')):
  t=z.read(f).decode()
  lines=[''.join(x.itertext()) for x in ET.fromstring(t).iter() if x.tag.endswith('}p')]
  if lines:print(f, [l[:130] for l in lines if re.search('Pulse|CandidateTracker|Stuck Candidates',l)][:8])
  for a in re.findall(r'Target="(https?[^"]+)"',t):print(a)
  if 'CandidateTracker' in t or 'Stuck Candidates' in t:print('old',f,re.findall('.{0,35}(?:CandidateTracker|Stuck Candidates).{0,40}',t)[:5])
imgs=[Image.open(io.BytesIO(z.read(f))) for f in z.namelist() if f.startswith('word/media/')]
sheet=Image.new('RGB',(880,((len(imgs)+1)//2)*62),'white')
for i,x in enumerate(imgs):
 sheet.paste(x.crop((0,0,min(440,x.width),min(60,x.height))),((i%2)*440,(i//2)*62))
sheet.save(o/'guide.png')
for width in [1280,420]:
 x=Image.open(o/f'home{width}.png')
 if width==1280:x.thumbnail((850,540))
 x.save(o/f'view{width}.png')
hashes=re.findall(r'\| \x60([^\x60]+)\x60 \| \x60([a-f0-9]{12})\x60',Path('docs/SUBMISSION-CHECKLIST.md').read_text(encoding='utf8'))
print('hashes',len(hashes),'mismatch',[f for f,h in hashes if hashlib.sha256(Path(f).read_bytes()).hexdigest()[:12]!=h])
for f in ['README.md','HOW-TO-RUN.md','docs/SUBMISSION-CHECKLIST.md','docs/KNOWN-LIMITATIONS.md']:
 print(f,'missing', [s for s in re.findall(r'\]\(([^)]+)\)',Path(f).read_text(encoding='utf8')) if not s.startswith(('http','#')) and not (Path(f).parent/s.split('#')[0]).exists()])
z=zipfile.ZipFile('../CandidateTracker-submission.zip')
for f in ['index.html','src/core.js','src/app.js','src/export.js','package.json']:
 name=next(n for n in z.namelist() if n==f or n.endswith('/'+f))
 a=z.read(name).decode('utf8').splitlines()
 b=Path(f).read_text(encoding='utf8').splitlines()
 print(f,hashlib.sha256(z.read(name)).hexdigest()[:12], [s[:70] for s in difflib.unified_diff(a,b,n=0) if s.startswith(('+','-'))][:18])
