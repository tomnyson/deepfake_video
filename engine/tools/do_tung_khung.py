import sys, os, numpy, cv2
T='/Users/tomnyson/Downloads/image_app/Tool_doi_mat'
sys.path.insert(0, T+'/facefusion'); os.chdir(T+'/facefusion')
from facefusion import state_manager
from facefusion.args import apply_args
from facefusion.program import create_program
from facefusion.face_creator import get_many_faces
from facefusion.face_selector import sort_and_filter_faces
ns = create_program().parse_args(['headless-run','-t',T+'/1_ok.mp4','--face-selector-order','left-right','--execution-providers','coreml'])
apply_args(vars(ns), state_manager.init_item)
def emb(img):
    fs = sort_and_filter_faces([], get_many_faces([img])); return fs
def src(p):
    im=cv2.imread(p); v=int(max(im.shape[:2])*.25); im=cv2.copyMakeBorder(im,v,v,v,v,cv2.BORDER_CONSTANT,value=(128,128,128))
    return emb(im)[0].embedding_norm
nguon={'ba':src(T+'/mat/ba.png'),'me':src(T+'/mat/me.png'),'con':src(T+'/mat/con.png')}
def read_all(path, ss=None, n=None):
    cap=cv2.VideoCapture(path)
    if ss: cap.set(cv2.CAP_PROP_POS_FRAMES, ss)
    out=[]
    while n is None or len(out)<n:
        ok,f=cap.read()
        if not ok: break
        out.append(f)
    return out
kq=read_all(sys.argv[1]); goc=read_all(T+'/1_ok.mp4', 135*30, len(kq))
print('frame | per-face: x  sim(ba) sim(con) sim(goc_cung_vi_tri)')
for i,(a,b) in enumerate(zip(kq,goc)):
    fa=emb(a); fb=emb(b); row=[]
    for f in fa:
        e=f.embedding_norm; x=int(f.bounding_box[0])
        g=max([float(numpy.dot(e,h.embedding_norm)) for h in fb if abs(h.bounding_box[0]-x)<150] or [0])
        row.append('x%4d ba%.2f con%.2f goc%.2f'%(x,numpy.dot(e,nguon['ba']),numpy.dot(e,nguon['con']),g))
    print('%3d | %s'%(i,' || '.join(row)))
