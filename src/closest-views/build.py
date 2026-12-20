#!/usr/bin/env python3
"""Join the parts into the one self-contained page."""
import os
d=os.path.dirname(os.path.abspath(__file__)); rd=lambda n: open(os.path.join(d,n),encoding='utf-8').read()
page=rd('page.html')
for tag,name in (('/*SHADERS*/','shaders.js'),('/*ENGINE*/','engine.js'),('/*SOUND*/','sound.js'),('/*UI*/','ui.js')):
    assert tag in page; page=page.replace(tag,rd(name))

# Two variants from the same parts. They differ only in the tokens below. See README.md.
CANON='https://www.temporalgrammar.ai/closest-views-of-the-sun.html'
BALL='<img src="%s" alt="©" title="Copyright" width="14" height="14" style="display:inline-block;width:1.05em;height:1.05em;vertical-align:-.2em;margin-right:.35em">'
def social(url,img): return '\n'.join((
    '<meta property="og:type" content="website">',
    '<meta property="og:title" content="Closest Views of the Sun">',
    '<meta property="og:description" content="The edge of the Sun, built from mathematics and drawn live on your device.">',
    '<meta property="og:url" content="%s">'%url,
    '<meta property="og:image" content="%s">'%img,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="The edge of the Sun in orange light, drawn from mathematics. It is not a photograph.">',
    '<meta property="og:locale" content="en_GB">',
    '<meta name="twitter:card" content="summary_large_image">'))
VARIANTS={
 'temporalgrammar':{
  'out':os.path.join(d,'..','..','closest-views-of-the-sun.html'),
  'SOCIAL':social(CANON,'https://www.temporalgrammar.ai/museum/img/closest-views-of-the-sun.jpg'),
  'ICONS':'<link rel="icon" type="image/x-icon" href="favicon.ico">',
  'GOLD':'#8a6410',
  'HOME_HREF':'workshop.html','HOME_TEXT':'The workshop',
  'FOOT_LINKS':'<a class="back" href="workshop.html">Back to the Workshop</a>',
  'SITE_MARK':'<p><span data-mark="vadavapama431">'+BALL%'museum/img/ball.png'+'2026 Alexander Sabine</span> · The cost of making this site is set out in <a href="half-a-square-metre.html#cost">Half a Square Metre</a>.</p>'},
 'albionrose':{
  'out':os.path.join(d,'..','..','..','albionrose','closest-views-of-the-sun','index.html'),
  'SOCIAL':social('https://albionrose.ai/closest-views-of-the-sun/','https://albionrose.ai/closest-views-of-the-sun/og.jpg'),
  'ICONS':'<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">\n<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
  'GOLD':'#9a6b1c',
  'HOME_HREF':'/','HOME_TEXT':'Albion Rose',
  'FOOT_LINKS':'<a class="back" href="/">&larr; Albion Rose</a> · <a href="https://www.temporalgrammar.ai/workshop.html">More simulations at temporalgrammar.ai</a>',
  'SITE_MARK':'<p><i style="font-family:var(--fell);font-size:1.15em;color:var(--ink)">Albion Rose</i> · <span data-mark="zelijaguka221">'+BALL%'/img/ball.png'+'2026 Albion Rose · all rights reserved</span></p>'},
 'honami':{
  'out':os.path.join(d,'..','..','..','honami','closest-views-of-the-sun','index.html'),
  'SOCIAL':social('https://www.honami.co.uk/closest-views-of-the-sun/','https://www.honami.co.uk/closest-views-of-the-sun/og.jpg'),
  'ICONS':'<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="icon" type="image/png" sizes="32x32" href="/icon-32.png">\n<link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">',
  'GOLD':'#8f6610',
  'HOME_HREF':'/','HOME_TEXT':'Honami',
  'FOOT_LINKS':'<a class="back" href="/">&larr; Honami</a> · <a href="https://www.temporalgrammar.ai/workshop.html">More simulations at temporalgrammar.ai</a>',
  'SITE_MARK':'<p><i style="font-family:var(--fell);font-size:1.15em;color:var(--ink)">Honami</i> · Meaning through change · <span data-mark="pazuvanibo312">'+BALL%'/ball.png'+'2026 Alexander Sabine, trading as Honami</span> · Ventnor, Isle of Wight, UK</p>'},
}
assert page.count(CANON)==1
for name,v in VARIANTS.items():
    html=page
    for k,val in v.items():
        if k=='out': continue
        assert '{{'+k+'}}' in html,k; html=html.replace('{{'+k+'}}',val)
    assert '{{' not in html, html[html.index('{{'):][:40]
    os.makedirs(os.path.dirname(v['out']),exist_ok=True)
    open(v['out'],'w',encoding='utf-8').write(html); print(name,os.path.normpath(v['out']),len(html.encode()),'bytes')
