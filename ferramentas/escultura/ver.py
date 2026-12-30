import sys,numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
import sdf
def r(a): return sdf.render(getattr(sdf,a[0]),a[1],**a[2])
if __name__=='__main__':
    f=sys.argv[1]; kw=dict(w=330,h=420); 
    if f=='corpo': kw.update(centro=(0,-.2,0),dist=9,fov=.62)
    if len(sys.argv)>2: kw.update(w=440,h=520,centro=(0,-.02,.1),fov=.30)  # zoom
    with ProcessPoolExecutor(4) as ex: ims=list(ex.map(r,[(f,a,kw) for a in (0,.7,1.57)]))
    Image.fromarray(np.concatenate(ims,1)).save(f+'.png')
