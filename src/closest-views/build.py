#!/usr/bin/env python3
"""Join the parts into the one self-contained page."""
import os
d=os.path.dirname(os.path.abspath(__file__)); rd=lambda n: open(os.path.join(d,n),encoding='utf-8').read()
page=rd('page.html')
for tag,name in (('/*SHADERS*/','shaders.js'),('/*ENGINE*/','engine.js'),('/*SOUND*/','sound.js'),('/*UI*/','ui.js')):
    assert tag in page; page=page.replace(tag,rd(name))
out=os.path.join(d,'..','..','closest-views-of-the-sun.html'); open(out,'w',encoding='utf-8').write(page); print(len(page.encode()),'bytes')
