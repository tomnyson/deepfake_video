import sys, os, numpy, cv2
T='/Users/tomnyson/Downloads/image_app/Tool_doi_mat'
sys.path.insert(0, T+'/facefusion'); os.chdir(T+'/facefusion')
from facefusion import state_manager
from facefusion.args import apply_args
from facefusion.program import create_program
from facefusion.face_creator import get_static_faces
from facefusion.face_selector import sort_and_filter_faces
ns = create_program().parse_args(['headless-run','-t',T+'/1_ok.mp4','--face-selector-order','left-right','--execution-providers','coreml'])
apply_args(vars(ns), state_manager.init_item)
cap=cv2.VideoCapture(T+'/1_ok.mp4')
def frame(n):
    cap.set(cv2.CAP_PROP_POS_FRAMES,n); return cap.read()[1]
def faces(img): return sort_and_filter_faces([], get_static_faces([img]))
ref={'Ba':faces(frame(137*30))[1],'Me':faces(frame(30))[0],'Be':faces(frame(137*30))[0]}
d=lambda a,b:(1-float(numpy.dot(a.embedding_norm,b.embedding_norm)))/2
start=int(sys.argv[1]); n=int(sys.argv[2])
for i in range(n):
    fs=faces(frame(start+i))
    print('%3d | '%i + ' || '.join('x%4d '%f.bounding_box[0]+' '.join('%s%.3f%s'%(k,d(f,r),'*' if d(f,r)<0.3 else ' ') for k,r in ref.items()) for f in fs))
