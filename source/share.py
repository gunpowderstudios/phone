# Makes a share page + preview picture for every phone in the SEO list, so links like thebonephone.co.uk/foot/ show that phone on social media.
# Run after `node build.mjs`. Any phone added to the SEO list in src/main.js is picked up automatically.
import re, os, html, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
from playwright.sync_api import sync_playwright
SITE = os.path.dirname(HERE); SRC = open(HERE + '/src/main.js').read()
blk = SRC[SRC.index('const SEO = {'):SRC.index('const BASE_TITLE')]
ents = re.findall(r"^\s*(\w+): \['([^']+)', '((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)'\]", blk, re.M)
page = open(HERE + '/dist/index.html').read()
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={'width':1200,'height':630})
    pg.goto('file://' + HERE + '/dist/index.html'); pg.wait_for_timeout(3000)
    pg.add_style_tag(content='#ui,#tabs,#shapes,#phoneCard,#helpCard,#hint,#blurb,#btnCog,#ver,#total,footer,header .sub,header .about,header .more{display:none!important}')
    urls = []
    for pid, slug, title, desc in ents:
        pg.evaluate("id=>{const t=document.querySelector('#tabs .tab[data-id=\"'+id+'\"]'); if(t) t.click()}", pid); pg.wait_for_timeout(1800)
        shot = f'{SITE}/og-{slug}.png'; pg.screenshot(path=shot)
        url = f'https://thebonephone.co.uk/{slug}/'; full = html.escape(title.replace("\\'", "'") + ' | The Bone Phone', quote=True); d = html.escape(desc.replace("\\'", "'"), quote=True)
        t = page
        def sub(pat, rep):
            global t; t, n = re.subn(pat, lambda m: (m.group(1) if m.re.groups else '') + rep, t, count=1); assert n, pat
        sub(r'<title>.*?</title>', f'<title>{full}</title>')
        sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{d}">')
        sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{url}">')
        for k in ('og:title', 'twitter:title'): sub(rf'(<meta (?:property|name)="{k}" content=")[^"]*', full)
        for k in ('og:description', 'twitter:description'): sub(rf'(<meta (?:property|name)="{k}" content=")[^"]*', d)
        sub(r'(<meta property="og:url" content=")[^"]*', url)
        for k in ('og:image', 'twitter:image'): sub(rf'(<meta (?:property|name)="{k}" content=")[^"]*', f'https://thebonephone.co.uk/og-{slug}.png')
        t = t.replace('href="favicon.png"', 'href="/favicon.png"').replace('href="apple-touch-icon.png"', 'href="/apple-touch-icon.png"')
        os.makedirs(f'{SITE}/{slug}', exist_ok=True); open(f'{SITE}/{slug}/index.html', 'w').write(t); urls.append(url)
    b.close()
sm = open(f'{SITE}/sitemap.xml').read()
for u in urls:
    if u not in sm: sm = sm.replace('</urlset>', f'  <url>\n    <loc>{u}</loc>\n  </url>\n</urlset>')
open(f'{SITE}/sitemap.xml', 'w').write(sm)
print(len(urls), 'share pages')
