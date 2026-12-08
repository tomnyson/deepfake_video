# Engine Đổi Mặt (kế hoạch 1/4) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Engine Python chạy được bằng dòng lệnh. Engine tự quét video, gom khuôn mặt thành từng người, kiểm tra ảnh nguồn, rồi đổi mặt theo luật "người giống nhất" dùng nhiều mặt mẫu. Mọi tiến độ và kết quả in ra dạng JSON-lines để app Electron (kế hoạch 2) điều khiển.

**Architecture:**
- Package `engine/` nằm cạnh `doi_mat.py`. Phần thuần toán (gom nhóm, luật chọn, đọc tiến độ) không phụ thuộc FaceFusion, nên test được bằng dữ liệu tổng hợp.
- Phần chạm FaceFusion gom vào `ff_ket_noi.py` (quét) và `ff_chay.py` (đổi). Chúng được test tích hợp trên clip thật, tự bỏ qua khi máy không có video.
- `doi_mat.py` và `ff_chay.py` ở thư mục gốc **giữ nguyên** (bản CLI cũ vẫn chạy).

**Tech Stack:** Python 3.12 (`venv/`), FaceFusion 3.9.2 (`facefusion/`), numpy, scipy (đã có trong venv), opencv, pytest (cài thêm vào venv).

**Spec:** `docs/superpowers/specs/2026-12-08-app-doi-mat-design.md` (mục 3, 5, 6.2, 6.3, 6.4, 7, 8)

**Các kế hoạch sau:**
- 2: app Electron chạy trên máy.
- 3: cài đặt lần đầu.
- 4: vast.ai.

## Global Constraints

- Python **3.12**, FaceFusion **3.9.2**. Không sửa mã trong `facefusion/`; chỉ monkeypatch lúc chạy.
- Khoảng cách mặt luôn theo thang FaceFusion: `(1 - dot(a, b)) / 2`, với `a`, `b` là `embedding_norm`.
- Ngưỡng gom nhóm mặc định **0,38**. Nhóm có **< 3** lần xuất hiện vào "người ít".
- Lấy mẫu mặc định **cứ 5 khung lấy 1**. Tối đa **20** exemplars/người, **3–6** cảnh mẫu/người.
- `do_giong` mặc định **0,4**, làm tròn bước **0,05** trong khoảng [0, 1]. `theo_doi` mặc định **0,3**, làm tròn bước 0,05 trong [0, 0,5].
- Luật đổi: chỉ đổi khi người của lượt này là **gần nhất** (so với exemplars của **mọi** nhóm, kể cả nhóm không gán và "người ít") **và** khoảng cách < `do_giong`. Luật này **thay hẳn** `face_selector.find_match_faces`.
- Exemplars và mặt tham chiếu lấy từ **video gốc**, không lấy từ video trung gian.
- Mac/CoreML: biên dịch trước model bằng **đường dẫn tuyệt đối**. Nếu FaceFusion lỗi thì làm nóng lại và thử lại **1 lần**.
- stdout của engine **chỉ** chứa JSON-lines (`ensure_ascii=False`, 1 object/dòng). Output của FaceFusion và log chi tiết ghi vào file log.
- Không bao giờ chép hay sửa video gốc. File kết quả ghi ra `<dau_ra>.dang_ghi.mp4` rồi `os.replace` sang tên cuối.
- `1_ok.mp4` **không** đưa vào git. Test tích hợp đọc đường dẫn từ biến môi trường `DOIMAT_VIDEO_TEST` (và `DOIMAT_ANH_TEST` cho thư mục ảnh mặt), thiếu thì `pytest.skip`.

## Review Focus

1. **Đường dẫn có dấu tiếng Việt hoặc dấu cách** (ví dụ `ảnh mặt/bà nội.png`): `cv2.imread/imwrite` hỏng trên Windows. Phải đọc/ghi qua `numpy.fromfile` + `cv2.imdecode` / `cv2.imencode` + `tofile`. Test ở Task 1.
2. **Video không có khuôn mặt nào:** quét phải trả `nguoi: []`, không crash. Test ở Task 4.
3. **fps lẻ** (`30000/1001`) hoặc ffprobe trả rỗng: số khung tham chiếu phải đúng (làm tròn) hoặc báo lỗi `VIDEO_KHONG_DOC_DUOC`. Test ở Task 1.
4. **Người được gán ảnh nhưng không xuất hiện trong đoạn chạy thử:** vẫn ra video (không đổi gì), không lỗi. Test ở Task 6.
5. **Bị hủy hoặc lỗi giữa chừng:** không để lại file kết quả dở ở tên cuối, thư mục tạm bị xóa. Test ở Task 5.

---

## File Structure

```
Tool_doi_mat/
  .gitignore                 (Task 1)  venv/ facefusion/ *.mp4 mat/ khung_*.jpg __pycache__/ .pytest_cache/
  pytest.ini                 (Task 1)  testpaths = engine/tests ; markers: tich_hop
  engine/
    __init__.py              (Task 1)
    giao_thuc.py             (Task 1)  phát JSON-lines, LoiEngine, mã lỗi
    tien_ich.py              (Task 1)  đọc/ghi ảnh unicode, lay_fps, lam_tron_buoc, ma_video
    gom_nguoi.py             (Task 2)  gom nhóm, chọn đại diện, exemplars, cảnh mẫu (thuần numpy/scipy)
    luat_chon.py             (Task 3)  luật "người giống nhất" (thuần numpy)
    ff_ket_noi.py            (Task 4)  khởi tạo FaceFusion, doc_mat(khung) -> list[MatPhatHien]
    quet.py                  (Task 4)  quet_video(), cache quet.json, ảnh đại diện; kiem_anh()
    tien_do.py               (Task 5)  đọc dòng tqdm của FaceFusion -> (xong, tong)
    ff_chay.py               (Task 5)  chạy FaceFusion, thay find_match_faces bằng luat_chon
    doi.py                   (Task 5)  chay_job(): nhiều lượt, chạy thử, làm nóng CoreML, ghi kết quả an toàn
    cli.py                   (Task 6)  python -m engine.cli {kiem_tra,quet,kiem_anh,doi} --tham-so <json>
    tools/do_tung_khung.py   (Task 6)  sửa thành hàm do_ket_qua() dùng cho test (hiện đã có bản script)
    tools/khoang_cach_mau.py (giữ nguyên, công cụ chẩn đoán)
    tests/
      conftest.py            (Task 1)  fixture duong_dan_video_test, thu_muc_anh_test (skip nếu thiếu)
      test_tien_ich.py  test_giao_thuc.py  test_gom_nguoi.py  test_luat_chon.py
      test_quet.py  test_tien_do.py  test_doi.py  test_cli.py  test_tich_hop.py
```

Chạy test: `venv/bin/python -m pytest -v` (từ `Tool_doi_mat/`).

---

### Task 1: Khung dự án, giao thức JSON-lines, tiện ích

**Files:**
- Create: `.gitignore`, `pytest.ini`, `engine/__init__.py`, `engine/giao_thuc.py`, `engine/tien_ich.py`, `engine/tests/conftest.py`
- Test: `engine/tests/test_giao_thuc.py`, `engine/tests/test_tien_ich.py`

**Interfaces:**
- Produces:
  - `giao_thuc.phat(loai: str, **du_lieu) -> None`: in `json.dumps({"loai": loai, **du_lieu}, ensure_ascii=False)` + `\n` ra `sys.stdout`, rồi flush.
  - `class LoiEngine(Exception)` có thuộc tính `ma: str`, `thong_bao: str`.
  - Hằng số mã lỗi trong `giao_thuc`: `THAM_SO_SAI`, `VIDEO_KHONG_DOC_DUOC`, `KHONG_THAY_MAT_NGUON`, `NHIEU_MAT_NGUON`, `CHUA_CAI_DAT`, `THIEU_FFMPEG`, `FACEFUSION_LOI`.
  - `tien_ich.doc_anh(duong_dan: str) -> numpy.ndarray | None`, `tien_ich.ghi_anh(duong_dan: str, anh: numpy.ndarray) -> None`: an toàn với unicode, theo đuôi file.
  - `tien_ich.lay_fps(video: str) -> float`: ffprobe `r_frame_rate`. Rỗng hoặc lỗi thì raise `LoiEngine(VIDEO_KHONG_DOC_DUOC, ...)`.
  - `tien_ich.lam_tron_buoc(gia_tri: float, thap: float, cao: float, buoc: float = 0.05) -> float`
  - `tien_ich.ma_video(video: str) -> str`: sha1 của `f"{size}:{mtime_ns}:"` + 1MB đầu, lấy 16 ký tự hex.
  - `tien_ich.THU_MUC_FF: str`: `os.environ.get("DOIMAT_FACEFUSION")`, hoặc mặc định `<Tool_doi_mat>/facefusion`.

- [ ] **Step 1: Chuẩn bị**
  - `git init` trong `Tool_doi_mat/`. **Hỏi người dùng trước khi init/commit lần đầu.**
  - Tạo `.gitignore` và `pytest.ini` theo File Structure.
  - `venv/bin/pip install pytest`.
- [ ] **Step 2: Viết test lỗi**
  - `test_phat_mot_dong_json_tieng_viet`: `phat("tien_do", buoc="quet", xong=1, tong=2)` → `capsys` ra đúng 1 dòng; `json.loads` cho `{"loai":"tien_do","buoc":"quet","xong":1,"tong":2}`; chuỗi `"Bà"` giữ nguyên, không bị escape `\u`.
  - `test_doc_ghi_anh_duong_dan_unicode` (tmp_path / `"ảnh mặt"` / `"bà nội.png"`): ghi một mảng 8×8×3 rồi đọc lại, `numpy.array_equal`. `doc_anh` trên file không tồn tại trả `None`.
  - `test_lam_tron_buoc`: `(0.42,0,1)→0.4`, `(0.43,0,1)→0.45`, `(-1,0,1)→0.0`, `(0.7,0,0.5)→0.5`.
  - `test_lay_fps_ntsc`: dùng ffmpeg tạo video 1 giây `-r 30000/1001` trong tmp_path, `lay_fps` ≈ 29.97 (abs < 0.01).
  - `test_lay_fps_file_rac`: một file text đuôi `.mp4` → `LoiEngine` có `ma == VIDEO_KHONG_DOC_DUOC`.
  - `test_ma_video_on_dinh`: hai lần gọi cho cùng kết quả; sửa nội dung file thì kết quả đổi.
- [ ] **Step 3: Chạy test, phải FAIL** (`ModuleNotFoundError: engine`).
- [ ] **Step 4: Viết code** cho đúng các signature trong Interfaces.
- [ ] **Step 5: Chạy test, phải PASS:** `venv/bin/python -m pytest engine/tests/test_giao_thuc.py engine/tests/test_tien_ich.py -v`.
- [ ] **Step 6: `conftest.py`.**
  - Fixture `duong_dan_video_test`: đọc `DOIMAT_VIDEO_TEST`, thiếu thì `pytest.skip`.
  - Fixture `thu_muc_anh_test`: đọc `DOIMAT_ANH_TEST` (thư mục có `ba.png`, `me.png`, `con.png`), thiếu thì `pytest.skip`.
  - Marker `tich_hop`.
- [ ] **Step 7: Commit:** `feat: khung engine, giao thuc JSON-lines, tien ich`.

---

### Task 2: Gom khuôn mặt thành người (thuần toán)

**Files:**
- Create: `engine/gom_nguoi.py`
- Test: `engine/tests/test_gom_nguoi.py`

**Interfaces:**
- Produces (thuần numpy, không import FaceFusion):
  - ```python
    @dataclass(frozen=True)
    class MatPhatHien:
        khung: int
        vi_tri: int                    # thứ tự trái→phải trong khung (giống --face-selector-order left-right)
        bbox: tuple[float, float, float, float]
        diem: float                    # score_set['detector']
        do_nghieng: float              # 0 = chính diện; xem công thức ở Step 3
        embedding: numpy.ndarray       # embedding_norm, shape (512,)
    ```
  - `gom_nhom(embeddings: numpy.ndarray, nguong: float = 0.38) -> list[list[int]]`: chỉ số các mặt theo từng nhóm, sắp theo kích thước nhóm giảm dần.
  - `chon_dai_dien(mat: Sequence[MatPhatHien]) -> int`: chỉ số trong `mat`.
  - `chon_exemplars(embeddings: numpy.ndarray, bat_dau: int, toi_da: int = 20) -> list[int]`
  - `chon_canh_mau(khung: Sequence[int], toi_da: int = 6) -> list[int]`: chỉ số các mặt rải đều theo thời gian (ít nhất `min(3, len)`).

- [ ] **Step 1: Viết test lỗi** với dữ liệu tổng hợp. Helper `tao_nhom(tam, n, nhieu, rng)` tạo vector đơn vị quanh `tam`.
  - `test_tach_ba_nguoi`:
    - 3 tâm ngẫu nhiên trực giao gần nhau, mỗi tâm 40 mặt.
    - Nhiễu chọn sao cho khoảng cách trong nhóm `(1-cos)/2` ≈ 0,1–0,3, giữa các nhóm ≥ 0,45.
    - Kết quả: `len(gom_nhom(E)) == 3` và mỗi nhóm chỉ chứa mặt của đúng một tâm.
  - `test_ngoai_le_thanh_nhom_rieng`: thêm 2 mặt của tâm thứ 4 → có nhóm kích thước 2 (việc đưa vào "người ít" làm ở Task 4).
  - `test_thu_tu_theo_kich_thuoc`: nhóm 50 mặt đứng trước nhóm 10 mặt.
  - `test_nguong_rong_gop_nguoi`: `nguong=0.6` gộp 3 nhóm thành 1.
  - `test_exemplars`: `len ≤ 20`, chỉ số không trùng, `bat_dau` ở vị trí 0. Với nhóm 5 mặt thì trả cả 5.
  - `test_dai_dien_uu_tien_chinh_dien`: hai mặt cùng `diem` và `bbox`, `do_nghieng` 0,05 và 0,8 → chọn mặt 0,05.
  - `test_canh_mau_rai_deu`: `khung = range(0, 1000, 10)` → 6 chỉ số, khung tăng dần, phủ từ đầu tới cuối (đầu < 100, cuối > 900). `len(khung) == 2` → trả 2.
- [ ] **Step 2: Chạy test, phải FAIL.**
- [ ] **Step 3: Viết code.**
  - `gom_nhom`:
    - `scipy.cluster.hierarchy.linkage(E, method="average", metric="cosine")`, rồi `fcluster(Z, t=2*nguong, criterion="distance")`.
    - Metric cosine của scipy = `1 - cos`, nên ngưỡng nhân 2.
    - 1 mặt thì trả `[[0]]`, 0 mặt thì trả `[]`.
  - `chon_dai_dien`: lớn nhất theo `diem * (1 - min(do_nghieng, 1)) * sqrt(diện tích bbox)`.
  - `chon_exemplars`: farthest-point sampling theo khoảng cách cosine, bắt đầu từ `bat_dau`.
  - Công thức `do_nghieng` (dùng ở Task 4, ghi trong docstring): với landmark 5 điểm `[mắt trái, mắt phải, mũi, miệng trái, miệng phải]`, `abs(x_mũi - (x_mắt_trái + x_mắt_phải)/2) / max(khoảng_cách_2_mắt, 1)`.
- [ ] **Step 4: Chạy test, phải PASS:** `venv/bin/python -m pytest engine/tests/test_gom_nguoi.py -v`.
- [ ] **Step 5: Commit:** `feat: gom khuon mat thanh nguoi`.

---

### Task 3: Luật "người giống nhất"

**Files:**
- Create: `engine/luat_chon.py`
- Test: `engine/tests/test_luat_chon.py`

**Interfaces:**
- Produces:
  - `khoang_cach_toi_nguoi(embedding: numpy.ndarray, exemplars: numpy.ndarray) -> float`: `min((1 - exemplars @ embedding) / 2)`.
  - `nguoi_gan_nhat(embedding: numpy.ndarray, nhom: Mapping[str, numpy.ndarray]) -> tuple[str, float]`
  - `duoc_doi(embedding: numpy.ndarray, luot: str, nhom: Mapping[str, numpy.ndarray], do_giong: float) -> bool`: `True` khi và chỉ khi `nguoi_gan_nhat` là `luot` **và** khoảng cách đó `< do_giong`. Nếu hòa với người khác thì không đổi.
  - Quy ước: `nhom` chứa **mọi** nhóm. Nhóm "người ít" có khóa `"_it"`.

- [ ] **Step 1: Viết test lỗi.**
  - `test_doi_khi_gan_minh_nhat`: mặt cách `n1` 0,2, cách `n2` 0,45, `do_giong=0.4` → True.
  - `test_khong_doi_khi_gan_nguoi_khac_hon`: cách `n1` 0,30, cách `n2` 0,25 → False dù 0,30 < 0,4 (đây là lỗi đổi nhầm bé thành bà, xem spec mục 3).
  - `test_khong_doi_khi_qua_nguong`: gần `n1` nhất nhưng cách 0,41 → False.
  - `test_nguoi_la_gan_nhom_it`: gần `"_it"` nhất → False với mọi `luot`.
  - `test_nhieu_exemplars_lay_min`: `n1` có 2 exemplars, mặt cách 0,5 và 0,1 → khoảng cách tới `n1` là 0,1.
  - `test_hoa_khong_doi`: cách đều `n1` và `n2` → False.
- [ ] **Step 2: Chạy test, phải FAIL.**
- [ ] **Step 3: Viết code.** Embedding tạo bằng cách xoay vector đơn vị để ra đúng `cos` mong muốn: `cos = 1 - 2·d`.
- [ ] **Step 4: Chạy test, phải PASS.**
- [ ] **Step 5: Commit:** `feat: luat doi cho nguoi giong nhat theo exemplars`.

---

### Task 4: Quét video, cache, kiểm tra ảnh nguồn

**Files:**
- Create: `engine/ff_ket_noi.py`, `engine/quet.py`
- Test: `engine/tests/test_quet.py` (unit, detector giả) và phần `tich_hop` trong cùng file

**Interfaces:**
- Consumes: `MatPhatHien`, `gom_nhom`, `chon_dai_dien`, `chon_exemplars`, `chon_canh_mau` (Task 2); `doc_anh`, `ghi_anh`, `lay_fps`, `ma_video`, `LoiEngine` (Task 1).
- Produces:
  - `ff_ket_noi.khoi_tao(gpu: str = "") -> None`:
    - Thêm `THU_MUC_FF` vào `sys.path`, `chdir` vào đó.
    - `apply_args` với `['headless-run', '--face-selector-order', 'left-right', '--face-detector-score', '0.5']` (+ `--execution-providers gpu` nếu có).
    - `pre_check` các module detector/landmarker/recognizer/classifier. Thất bại thì `LoiEngine(FACEFUSION_LOI, ...)`.
    - Thiếu `facefusion.py` thì `LoiEngine(CHUA_CAI_DAT, ...)`.
  - `ff_ket_noi.doc_mat(khung_anh: numpy.ndarray, so_khung: int) -> list[MatPhatHien]`:
    - `sort_and_filter_faces([], get_static_faces([khung_anh]))`, đánh `vi_tri` theo thứ tự trả về.
    - `do_nghieng` tính từ `landmark_set['5/68']`.
  - `quet.quet_video(video: str, thu_muc: str, buoc: int = 5, nguong: float = 0.38, toi_thieu: int = 3, doc_mat: Callable[[numpy.ndarray, int], list[MatPhatHien]] | None = None, bao_tien_do: Callable[[int, int], None] = lambda xong, tong: None) -> dict`
    - Trả dict đúng schema `quet.json` bên dưới, đồng thời ghi `thu_muc/quet.json` cùng ảnh `thu_muc/<id>.jpg` và `thu_muc/<id>_c<k>.jpg`.
    - `doc_mat=None` nghĩa là dùng `ff_ket_noi.doc_mat` (sau khi đã `khoi_tao`).
    - Cache: nếu `thu_muc/quet.json` đã có, cùng `ma`, `buoc`, `nguong`, `toi_thieu` thì trả luôn, không quét.
  - `quet.kiem_anh(duong_dan: str, doc_mat=None) -> dict`:
    - Thêm viền xám 25% (như `them_vien` trong `doi_mat.py`).
    - Trả `{"so_mat": n}`. `n == 0` thì `LoiEngine(KHONG_THAY_MAT_NGUON)`, `n > 1` thì `LoiEngine(NHIEU_MAT_NGUON)`.

  Schema `quet.json`:
  ```json
  {"phien_ban": 2,
   "video": {"duong_dan": "...", "ma": "...", "fps": 30.0, "tong_khung": 7602},
   "buoc": 5, "nguong": 0.38, "toi_thieu": 3,
   "nguoi": [{"id": "n1", "so_lan": 450, "anh_dai_dien": "n1.jpg",
              "canh_mau": [{"khung": 4110, "anh": "n1_c0.jpg"}],
              "tham_chieu": {"khung": 4110, "vi_tri": 0},
              "exemplars": [[0.01, "...512 số..."]]}],
   "nguoi_it": {"so_lan": 12, "exemplars": [["..."]]},
   "goi_y_gop": [{"a": "n1", "b": "n4", "khoang_cach": 0.387}]}
  ```
  - `goi_y_gop` (thêm sau review, phiên bản 2): cặp người TB `(1-cos)/2` < 0,41 và không chung khung nào; chỉ gợi ý, app gửi lại qua `gop` khi người dùng xác nhận.
  - `id` đánh `n1`, `n2`… theo `so_lan` giảm dần.
  - `tham_chieu` là mặt đại diện.
  - Ảnh đại diện và cảnh mẫu: cắt bbox nới rộng 60%, cạnh dài tối đa 256px.
  - `nguoi_it.exemplars` gộp mọi nhóm nhỏ, tối đa 20.

- [ ] **Step 1: Viết test lỗi** (unit, dùng `doc_mat` giả và video tổng hợp tạo bằng ffmpeg `testsrc` 2 giây 30fps trong tmp_path).
  - `test_quet_khong_co_mat`: `doc_mat` giả luôn trả `[]` → `nguoi == []`, `nguoi_it["so_lan"] == 0`, có file `quet.json`.
  - `test_quet_gom_va_nhom_it`:
    - `doc_mat` giả trả mặt của 2 người (embedding tổng hợp như Task 2) ở mọi khung được lấy mẫu, cộng 1 mặt người thứ 3 ở đúng 2 khung.
    - Kết quả: `len(nguoi) == 2`, `nguoi_it["so_lan"] == 2`.
    - `nguoi[0]["so_lan"] >= nguoi[1]["so_lan"]`, mỗi người có ≤ 20 exemplars và 3–6 cảnh mẫu, các file ảnh tồn tại.
  - `test_quet_lay_mau_dung_buoc`: `buoc=5` trên 60 khung → `doc_mat` được gọi với `so_khung` = 0, 5, …, 55 (12 lần).
  - `test_quet_dung_cache`: gọi 2 lần, lần 2 `doc_mat` không được gọi. Đổi `nguong` thì quét lại.
  - `test_bao_tien_do`: có ít nhất 1 lần gọi `(xong, tong)` với `tong == 12`, lần cuối `xong == tong`.
  - `test_kiem_anh_0_va_2_mat`: `doc_mat` giả trả 0 mặt → `KHONG_THAY_MAT_NGUON`; trả 2 mặt → `NHIEU_MAT_NGUON`; đường dẫn ảnh có dấu tiếng Việt.
- [ ] **Step 2: Chạy test, phải FAIL.**
- [ ] **Step 3: Viết code.**
  - Đọc khung tuần tự bằng `cv2.VideoCapture` (`read()` liên tục, chỉ xử lý khung `% buoc == 0`, không seek từng khung).
  - Nếu tổng số mặt thu được > 6000 thì gom trên mẫu con 6000 mặt (rải đều), rồi gán phần còn lại vào nhóm có exemplar gần nhất.
- [ ] **Step 4: Chạy test, phải PASS.**
- [ ] **Step 5: Test tích hợp (`@pytest.mark.tich_hop`)**
  - `test_quet_that_clip_135`:
    - Cắt `[135s, 138s]` của `duong_dan_video_test` vào tmp_path bằng ffmpeg.
    - `khoi_tao()`, `quet_video(..., buoc=1)`.
    - Kỳ vọng: đúng 2 người có `so_lan >= 20` (bà và bé, xem spec mục 3 / số liệu đã đo).
  - `test_kiem_anh_that`: `kiem_anh(thu_muc_anh_test/"con.png")["so_mat"] == 1`.
  - Chạy: `DOIMAT_VIDEO_TEST=... DOIMAT_ANH_TEST=... venv/bin/python -m pytest -m tich_hop engine/tests/test_quet.py -v`, phải PASS.
- [ ] **Step 6: Commit:** `feat: quet video, gom nguoi, kiem tra anh nguon`.

---

### Task 5: Chạy FaceFusion với luật mới và pipeline đổi mặt

**Files:**
- Create: `engine/tien_do.py`, `engine/ff_chay.py`, `engine/doi.py`
- Test: `engine/tests/test_tien_do.py`, `engine/tests/test_doi.py`

**Interfaces:**
- Consumes: `duoc_doi` (Task 3); `lam_tron_buoc`, `lay_fps`, `doc_anh`, `ghi_anh`, `LoiEngine`, `THU_MUC_FF` (Task 1); schema `quet.json` (Task 4).
- Produces:
  - `tien_do.doc_dong(dong: str) -> tuple[int, int] | None`: nhận dòng `processing:  45%|====  | 41/92 [...]`, trả `(41, 92)`. Dòng `analysing:` hay dòng khác trả `None`.
  - `engine/ff_chay.py`: chạy với `cwd=THU_MUC_FF`, `python <đường dẫn tuyệt đối>/engine/ff_chay.py headless-run ...`.
    - Đọc biến môi trường `DOIMAT_LUOT` = đường dẫn file JSON `{"luot": "n1", "do_giong": 0.4, "nhom": {"n1": [[...]], "n2": [[...]], "_it": [[...]]}}`.
    - Thay `face_selector.find_match_faces` bằng hàm trả `[f for f in target_faces if duoc_doi(f.embedding_norm, luot, nhom, do_giong)]` (bỏ qua `reference_faces`).
    - Đặt `OMP_NUM_THREADS=1` và `conda.setup()` như `facefusion.py`.
    - Khi kết thúc in ra stderr: `[DOIMAT] giu <n> mat, bo <m> mat`.
  - `doi.chay_job(job: dict, bao_tien_do: Callable[[dict], None], file_log: str) -> str`: trả đường dẫn file kết quả. Schema `job`:
    ```json
    {"quet": "<đường dẫn quet.json>", "video": "...", "dau_ra": "...",
     "gan": {"n1": "/.../ba.png", "n3": "/.../con.png"},
     "gop": [["n2", "n4"]],
     "thu": {"tu": 135.0, "dai": 10.0},
     "lam_net_mat": false, "do_giong": 0.4, "do_giong_rieng": {"n1": 0.45},
     "chat_luong": 90, "so_luong": 4, "gpu": "", "theo_doi": 0.3, "model": "hyperswap_1a_256"}
    ```
    - `thu` có thể `null`.
    - `gop` là tùy chọn (spec 6.3, "gộp 2 thẻ"). Mỗi danh sách gộp thành một người mang id phần tử đầu: exemplars nối lại, `so_lan` cộng lại, `tham_chieu` của phần tử đầu. Gộp làm trước mọi bước khác; `gan` chỉ được dùng id phần tử đầu, dùng id đã bị gộp thì `THAM_SO_SAI`.
    - Thứ tự lượt: các người trong `gan`, theo `so_lan` giảm dần. Làm nét ở mọi lượt (sửa sau review: face_enhancer cũng qua luật chọn).
    - Sự kiện tiến độ: `{"buoc": "lam_nong"}`, và `{"buoc": "doi", "luot": i, "so_luot": N, "nguoi": "n1", "xong": x, "tong": t}`.
    - Chạy thử: giữ mẹo của `doi_mat.py: tao_doan_thu/hoan_thien_thu`. Ghép khung `tham_chieu` của các người được gán vào đầu clip; mặt tham chiếu của lượt i là khung i, vị trí `tham_chieu.vi_tri`. Tên ra: `<goc>_thu_<tu>s<duoi>`.
    - Kết quả ghi `<dau_ra>.dang_ghi.mp4` rồi `os.replace`. Thư mục tạm luôn bị xóa (`finally`).
    - CoreML: dùng lại logic `dung_coreml`, `lam_nong_coreml` (đường dẫn tuyệt đối), và thử lại 1 lần từ `doi_mat.py`, chuyển vào `doi.py`.
    - Tham số FaceFusion giống `doi_mat.goi_facefusion`, cộng `--face-tracker-score lam_tron_buoc(theo_doi, 0, 0.5)`. `--reference-face-distance` vẫn truyền (`lam_tron_buoc(do_giong, 0, 1)`).
    - stdout/stderr của FaceFusion đi vào `file_log`. Đọc stderr theo `\r` và `\n` để gọi `tien_do.doc_dong`.
    - Lỗi:
      - Video không có / không đọc được: `VIDEO_KHONG_DOC_DUOC`.
      - `gan` rỗng, hoặc id không có trong quet.json: `THAM_SO_SAI`.
      - Ảnh nguồn không có: `KHONG_THAY_MAT_NGUON`.
      - FaceFusion lỗi sau khi đã thử lại: `FACEFUSION_LOI`, thông báo kèm đường dẫn log.

- [ ] **Step 1: Viết test lỗi.**
  - `test_tien_do`: dòng `processing:  45%|====      | 41/92 [00:04<00:04, 11.36frame/s, execution_providers=['coreml']]` → `(41, 92)`; dòng `analysing: ... 62/92` → `None`; chuỗi rỗng → `None`.
  - `test_doi_tham_so_sai`: `gan={}` → `LoiEngine` `THAM_SO_SAI`; `gan={"n9": ...}` → `THAM_SO_SAI`.
  - `test_doi_loi_khong_de_file_do` (thay FaceFusion bằng `monkeypatch` hàm chạy subprocess, luôn trả mã lỗi):
    - Kỳ vọng: raise `FACEFUSION_LOI`.
    - Không có file `dau_ra`, không có `*.dang_ghi.mp4`.
    - Thư mục tạm (bắt qua `monkeypatch` `tempfile.mkdtemp`) không còn.
  - `test_doi_thu_tu_luot_va_lam_net` (subprocess giả ghi file output rỗng hợp lệ và ghi lại tham số):
    - 2 người được gán thì có 2 lượt, lượt 1 là người có `so_lan` lớn hơn.
    - Chỉ lượt cuối có `face_enhancer`.
    - `--reference-face-distance` của `n1` là `0.45` khi `do_giong_rieng={"n1":0.45}`.
    - `--face-tracker-score 0.3` có mặt.
    - File `DOIMAT_LUOT` của lượt 1 có `luot == "n1"`, và `nhom` có đủ mọi người trong quet.json cộng `"_it"`.
  - `test_doi_gop_nguoi`: `gop=[["n2","n4"]]`, `gan={"n2": ...}` → file `DOIMAT_LUOT` có `nhom["n2"]` chứa exemplars của cả n2 và n4, và không có khóa `"n4"`. `gan={"n4": ...}` → `THAM_SO_SAI`.
- [ ] **Step 2: Chạy test, phải FAIL.**
- [ ] **Step 3: Viết code** theo Interfaces. Giữ hàm gọi subprocess thành một hàm riêng (`_chay_lenh(lenh, cwd, env, file_log, khi_co_dong)`) để test monkeypatch được.
- [ ] **Step 4: Chạy test, phải PASS:** `venv/bin/python -m pytest engine/tests/test_tien_do.py engine/tests/test_doi.py -v`.
- [ ] **Step 5: Commit:** `feat: pipeline doi mat theo nguoi da quet`.

---

### Task 6: CLI và test đầu-cuối trên clip thật

**Files:**
- Create: `engine/cli.py`
- Modify: `engine/tools/do_tung_khung.py` (biến script thành hàm, giữ phần chạy script)
- Test: `engine/tests/test_cli.py`, `engine/tests/test_tich_hop.py`

**Interfaces:**
- Consumes: `quet_video`, `kiem_anh`, `khoi_tao` (Task 4); `chay_job` (Task 5); `phat`, `LoiEngine` (Task 1).
- Produces (app Electron ở kế hoạch 2 dùng đúng các lệnh này):
  - `python -m engine.cli <lenh> --tham-so <file.json> [--log <file.log>]`, chạy với cwd `Tool_doi_mat/`.
  - `kiem_tra`, tham số `{}`: `ket_qua` gồm `{"facefusion": "3.9.2", "ffmpeg": true, "gpu_co_san": [...]}` (`onnxruntime.get_available_providers()` đổi sang tên FaceFusion: coreml/cuda/directml/cpu).
  - `quet`, tham số `{"video", "thu_muc", "buoc"?, "nguong"?, "toi_thieu"?, "gpu"?}`: các sự kiện `tien_do {"buoc": "quet", "xong", "tong"}`, rồi `ket_qua {"quet_json": "<đường dẫn>", "so_nguoi": n}`.
  - `kiem_anh`, tham số `{"anh", "gpu"?}`: `ket_qua {"so_mat": 1}`.
  - `doi`, tham số là job (Task 5): các sự kiện `tien_do`, rồi `ket_qua {"dau_ra": "<đường dẫn>"}`.
  - Mọi lệnh phát `{"loai": "bat_dau", "lenh": ...}` đầu tiên.
  - `LoiEngine` thì phát `{"loai": "loi", "ma", "thong_bao"}` và exit 1. Exception khác thì `ma: "LOI_KHONG_RO"`, traceback chỉ ghi vào log, exit 1.
  - `tools/do_tung_khung.do_ket_qua(kq: str, goc: str, khung_bat_dau: int, nguon: dict[str, str]) -> dict`:
    - Trả `{"so_khung": n, "mat_con_goc": k, "doi_nham": m, "chi_tiet": [...]}`.
    - Định nghĩa "còn gốc" và "đổi nhầm" theo spec mục 8: độ giống với mặt gốc cùng vị trí (|Δx| < 150px) > 0,8; độ giống với ảnh nguồn của người khác > 0,3.

- [ ] **Step 1: Viết test lỗi.**
  - `test_cli_tham_so_hong`:
    - `subprocess.run([venv python, "-m", "engine.cli", "quet", "--tham-so", <file json hỏng>])`.
    - Dòng đầu stdout là `bat_dau`, dòng cuối là `loai == "loi"` với `ma == "THAM_SO_SAI"`, `returncode == 1`.
    - **Mọi** dòng stdout parse được JSON.
  - `test_cli_lenh_la`: lệnh `xyz` → `loi THAM_SO_SAI`, exit 1.
  - `test_cli_kiem_tra` (`tich_hop`): `ket_qua.facefusion == "3.9.2"`, `"cpu"` nằm trong `gpu_co_san`.
- [ ] **Step 2: Chạy test, phải FAIL.**
- [ ] **Step 3: Viết code** `cli.py` (argparse, mỗi lệnh một hàm nhỏ). Cập nhật `do_tung_khung.py` theo Interfaces.
- [ ] **Step 4: Chạy test, phải PASS:** `venv/bin/python -m pytest engine/tests/test_cli.py -v`.
- [ ] **Step 5: Test đầu-cuối (`tich_hop`): `test_dau_cuoi_clip_135`.**
  - `cli quet` trên cả `duong_dan_video_test` vào tmp_path. Chọn người cho bà và bé bằng cách so exemplars với mặt ở khung 4110: vi_tri 1 là bà, vi_tri 0 là bé (spec mục 3 / `cau_hinh.json`).
  - `cli doi` với `gan` = `{bà: ba.png, bé: con.png}`, `thu: {"tu": 135, "dai": 3}`, `lam_net_mat: false`.
  - `do_ket_qua(kết_quả, video, 135*30, ...)`. Kỳ vọng: `mat_con_goc == 0` với các mặt của bé, `doi_nham == 0`.
  - Thêm: `gan` = `{mẹ: me.png}` với `thu` ở giây 135 (mẹ không xuất hiện). Vẫn ra file, exit 0 (Review Focus 4).
  - Chạy: `DOIMAT_VIDEO_TEST=... DOIMAT_ANH_TEST=... venv/bin/python -m pytest -m tich_hop engine/tests/test_tich_hop.py -v`, phải PASS (≈ 3–5 phút).
- [ ] **Step 6: Chạy toàn bộ:** `venv/bin/python -m pytest -v` (unit) và `-m tich_hop` (trên máy tác giả), tất cả PASS.
- [ ] **Step 7: Commit:** `feat: CLI engine JSON-lines va test dau-cuoi`.
