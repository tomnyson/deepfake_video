# App Đổi Mặt (Electron) — Thiết kế

Ngày: 2026-12-08
Trạng thái: đã duyệt (2026-12-08)

## 1. Mục đích

Hiện tại tool đổi mặt (`doi_mat.py` + FaceFusion 3.9.2) bắt người dùng tự dò "giây" và "vi_tri" của từng nhân vật bằng lệnh `xem`, sửa `cau_hinh.json`, rồi gõ lệnh trong Terminal. Việc này khó với người không rành kỹ thuật và dễ sai.

Mục tiêu: một app desktop (Electron) mà người dùng chỉ cần **chọn video**. App tự tìm mọi khuôn mặt trong video, gom thành từng người, hiển thị lên màn hình. Người dùng chọn ảnh mặt mới cho người nào muốn đổi, rồi bấm chạy. App phải đưa được cho người khác cài trên Mac và Windows.

Người dùng: người không rành kỹ thuật, có video và vài ảnh chân dung (ảnh thật của người đã đồng ý, hoặc ảnh do AI tạo).

## 2. Mục tiêu / Không làm / Thất bại nếu

**Mục tiêu (v1)**
- Kéo thả 1 video, app tự quét và gom khuôn mặt thành danh sách người (ảnh đại diện + số lần xuất hiện + vài cảnh mẫu).
- Gán ảnh mặt mới cho từng người. Người không được gán thì giữ nguyên.
- Chạy thử 10 giây (chọn đoạn) và chạy cả video, có tiến độ, thời gian ước tính, nút hủy, xem kết quả ngay trong app.
- Cài lần đầu tự động: app tự chuẩn bị Python, FaceFusion, model. Người dùng không mở Terminal.
- Chạy trên macOS (Apple Silicon) và Windows 10/11 (NVIDIA hoặc card khác).
- **Chạy trên GPU NVIDIA thuê ở vast.ai** (mục 6.6): máy yếu/AMD vẫn xử lý nhanh; người dùng dùng API key vast.ai của chính họ.

**Không làm trong v1**
- Tự cập nhật app, ký số/notarize (chỉ ghi nhận rủi ro, xem mục 9).
- Linux, xử lý hàng loạt nhiều video, sửa tay từng khung, đổi giọng nói.
- Tự đoán ai là ai (ví dụ tự gán "bà" cho người lớn tuổi): người dùng luôn là người gán.

**Thất bại nếu** (dù chạy được về mặt kỹ thuật)
- Đổi nhầm người: mặt người này bị thay bằng ảnh của người khác, hoặc người lạ không được gán vẫn bị đổi.
- Mặt chớp/giật: cùng một người, khung đổi khung không (đúng lỗi đã gặp và sửa ở bản CLI).
- App treo hoặc chết mà không nói lý do bằng lời dễ hiểu.
- Người dùng phải mở Terminal hoặc sửa file JSON.
- Máy thuê vast.ai bị bỏ quên và tiếp tục tính tiền, hoặc API key của người dùng bị lộ.

## 3. Ràng buộc đã biết (từ bản CLI)

- FaceFusion 3.9.2 cần **Python 3.12**. Python 3.13/3.14 hay gây lỗi onnxruntime.
- **CoreML trên Mac:** nhiều luồng cùng biên dịch một model vào `.caches` sẽ lỗi (`Error copying compiled model to cache path`). Phải biên dịch trước từng model một, dùng **đường dẫn tuyệt đối** của model (cache key phụ thuộc đường dẫn). Đã có trong `doi_mat.py: lam_nong_coreml()`.
- `--reference-face-distance` chỉ nhận bước 0.05.
- Mặt nghiêng/cúi có độ giống dao động quanh ngưỡng. Dùng luật "chỉ đổi cho người giống nhất" (`ff_chay.py`), ngưỡng khoảng 0.4, và `--face-tracker-score 0.3`. Trên clip test, số khung bé không được đổi giảm từ 12/32 xuống 0/32, không có đổi nhầm.
- Số liệu thực tế (video 1080p, 253 giây, M1 Pro): phát hiện + nhận diện khoảng 20 khung/giây; đổi mặt 10–40 khung/giây; GFPGAN khoảng 1,4 giây/khung. Khoảng cách giữa người khác nhau ≈ 0,44–0,46; cùng người phần lớn < 0,35 (thang `(1-cos)/2`).
- Model FaceFusion tự tải lần đầu (≈ 1GB+), cần mạng.
- ffmpeg/ffprobe phải có trong PATH của FaceFusion.

## 4. Các cách đã cân nhắc (đã chọn B)

| | Cách | Được | Mất |
|---|---|---|---|
| A | App chỉ chạy trên máy đã cài sẵn venv/FaceFusion | Nhanh làm nhất | Không đưa cho người khác được |
| **B** | **File cài nhẹ (~100–150MB). Lần đầu mở, app tự tải Python 3.12, FaceFusion, model** | Đưa cho người khác được, file cài nhỏ, dùng lại logic cài đặt đã chạy được | Lần đầu cần mạng và chờ 5–15 phút |
| C | Gói trọn Python + FaceFusion + model vào file cài | Không cần mạng lúc cài | File 2–3GB, đóng gói riêng từng OS, khó cập nhật |

Người dùng chọn **B**.

## 5. Kiến trúc

```
┌──────────── Electron app ─────────────┐        ┌──────── Engine (Python 3.12) ───────┐
│ Renderer (giao diện)                  │        │ engine/cli.py  (lệnh: kiem_tra,     │
│   ↕ IPC                               │ spawn  │   quet, kiem_anh, doi)              │
│ Main process ── quản lý tiến trình ───┼──────▶ │ engine/quet.py  (quét + gom người)  │
│   - đọc JSON-lines từ stdout          │ ◀───── │ engine/doi.py   (pipeline đổi mặt,  │
│   - hủy = ghi "huy" vào stdin       │ stdout │   từ doi_mat.py)                    │
│   - cài đặt lần đầu                   │        │ engine/ff_chay.py (FaceFusion +     │
└───────────────────────────────────────┘        │   luật người giống nhất)            │
                                                 └─────────────────────────────────────┘
```

**Giao tiếp:** main process chạy `python -m engine.cli <lệnh> --json <file tham số>`. Engine in **mỗi dòng 1 JSON** ra stdout, ví dụ:
- `{"loai":"tien_do","buoc":"quet","xong":120,"tong":1520}`
- `{"loai":"ket_qua","du_lieu":{...}}`
- `{"loai":"loi","ma":"KHONG_THAY_MAT_NGUON","thong_bao":"..."}`

Log chi tiết (kể cả output của FaceFusion) ghi vào file log, không lẫn vào stdout JSON.

*(Quyết định của Claude, kế hoạch 2)* **Hủy qua stdin, dùng chung mọi OS:** app chạy engine với `--huy-qua-stdin` và ghi `huy` vào stdin. Engine giết FaceFusion con, dọn thư mục tạm, phát `loi DA_HUY`. Stdin đóng (app chết) cũng là hủy, nên không bao giờ có FaceFusion chạy mồ côi. Quá 15 giây mà engine chưa thoát thì app giết cả cây tiến trình (POSIX: nhóm tiến trình; Windows: `taskkill /T /F`). Lý do: Node không gửi được CTRL_BREAK, và `kill('SIGTERM')` trên Windows là giết cứng (không chạy `finally`).

*(Quyết định của Claude, kế hoạch 2)* **Mọi lệnh engine chạy nối tiếp** qua một hàng đợi trong main process: CoreML hỏng khi hai tiến trình cùng biên dịch một model.

**Dữ liệu:** mọi thứ nằm trong thư mục dữ liệu của app (`app.getPath('userData')`): `runtime/` (Python, venv, facefusion, ffmpeg), `du_an/<mã video>/` (kết quả quét, ảnh đại diện, file tạm), `logs/`. Video gốc **không** bị chép hay sửa.

**Mã nguồn:** `Tool_doi_mat/app/` (Electron), `Tool_doi_mat/engine/` (Python, tách từ `doi_mat.py` + `ff_chay.py`). Bản CLI hiện tại giữ chạy được trong lúc chuyển.

## 6. Từng phần

### 6.1 Cài đặt lần đầu
- Kèm sẵn trong app: binary **uv** (cài Python 3.12, tạo venv) và **ffmpeg/ffprobe** bản tĩnh cho từng OS. Như vậy không cần git, Python hay Homebrew trên máy người dùng.
- Tải mã FaceFusion 3.9.2 dạng zip theo tag (không dùng git), rồi chạy `install.py` với onnxruntime phù hợp:
  - Mac: mặc định (CoreML).
  - Windows: mặc định **`directml`** cho mọi card. *(Quyết định của Claude)* App **không** tải CUDA/cuDNN (thêm vài GB, phá ước tính thời gian và dung lượng). Nếu máy có NVIDIA và đã cài sẵn CUDA 12 + cuDNN 9, `kiem_tra` thử tạo session `cuda` thật trên một model nhỏ. Chạy được thì cho chọn CUDA trong Nâng cao (kèm gợi ý "nhanh hơn"); không chạy được thì ẩn lựa chọn đó. Không bao giờ tự rơi xuống CPU mà không báo.
- Biên dịch trước model CoreML trên Mac (như `lam_nong_coreml`).
- Màn hình cài đặt: các bước, %, dung lượng cần (kiểm tra ổ trống ≥ 10GB trước khi bắt đầu), nút thử lại khi mất mạng. Cài xong lưu đánh dấu phiên bản; lần sau mở thì chạy `kiem_tra` (vài giây) thay vì cài lại.

### 6.2 Quét và gom người (`engine/quet.py`) — phần mới chính
1. Lấy mẫu khung: mặc định cứ **5 khung lấy 1** (≈ 6 khung/giây ở 30fps; video 253 giây ≈ 1.520 khung ≈ 1,5 phút).
2. Mỗi khung: phát hiện mặt bằng FaceFusion (cùng detector/landmarker/recognizer khi đổi), lưu embedding, khung, bbox, điểm phát hiện, góc mặt.
3. Gom nhóm: agglomerative clustering, khoảng cách `(1-cos)/2`, liên kết average, ngưỡng cắt **0,38** (giữa "cùng người < 0,35" và "khác người ≈ 0,44"). Có thể chỉnh trong phần nâng cao.
4. Nhóm có < 3 lần xuất hiện gộp vào "Người khác (ít xuất hiện)", mặc định không đổi.
5. Mỗi người lưu:
   - **Ảnh đại diện:** mặt có điểm phát hiện cao và gần chính diện nhất, cắt rộng.
   - **3–6 cảnh mẫu** rải theo thời gian.
   - **Danh sách embedding mẫu (exemplars):** tối đa 20, chọn đa dạng góc mặt, phục vụ so khớp lúc đổi.
   - **Mặt tham chiếu** (khung + vi_tri theo thứ tự trái→phải) cho tham số `--reference-frame-number` / `--reference-face-position` của FaceFusion.
6. Kết quả quét lưu cache theo mã video (kích thước + thời gian sửa + hash 1MB đầu). Mở lại cùng video thì không quét lại.

### 6.3 Gán mặt
- Mỗi thẻ người có nút "Chọn ảnh mặt mới". Ngay khi chọn, chạy `kiem_anh`: phải tìm thấy **đúng 1 khuôn mặt** (có thêm viền 25% như `them_vien`). Không thấy mặt hoặc thấy nhiều mặt thì báo ngay trên thẻ.
- Người dùng có thể **gộp 2 thẻ** (máy tách nhầm 1 người thành 2) và **xem các cảnh** của một người. Tách thẻ để dành bản sau.
- *(Quyết định của Claude, sau test đầu–cuối)* Máy **thường tách 1 người theo góc mặt** (vd bé nhìn thẳng / bé cúi nghiêng: TB 0,387, không bao giờ cùng khung). Nếu chỉ gán ảnh cho thẻ nhìn thẳng thì khung nghiêng không được đổi → chớp. `quet.json` có thêm `goi_y_gop`: cặp thẻ có khoảng cách trung bình < 0,41 **và** không bao giờ xuất hiện cùng khung, gần nhất trước. UI **phải** hiện rõ các gợi ý này (vd "Có thể cùng người với …" kèm nút Gộp) trên thẻ được gán ảnh. Engine **không tự gộp**: gộp nhầm → đổi nhầm mặt, tệ hơn sót.

### 6.4 Đổi mặt (`engine/doi.py`)
- Giữ pipeline nhiều lượt hiện có (mỗi người được gán là 1 lượt; làm nét GFPGAN **ở mọi lượt** nếu bật — face_enhancer cũng đi qua luật chọn nên mỗi lượt chỉ làm nét mặt của chính người đó; tổng công GFPGAN không đổi), chế độ chạy thử (ghép mặt mẫu vào đầu clip rồi cắt bỏ) và cơ chế CoreML warm-up/thử lại.
- **Nâng cấp luật "người giống nhất":** thay vì 1 mặt mẫu/người, so khuôn mặt với **exemplars của mọi nhóm, kể cả nhóm không được gán**. Khoảng cách tới một người = khoảng cách nhỏ nhất tới các exemplars của người đó. Chỉ đổi khi người của lượt này là gần nhất **và** khoảng cách < `do_giong` (mặc định 0,4). Nhờ có nhóm không gán, người lạ gần với chính nhóm của họ sẽ không bị đổi.
- *(Quyết định của Claude)* Luật này **thay hẳn** `find_match_faces` của FaceFusion, không lọc sau nó như `ff_chay.py` hiện tại. Lọc sau thì mặt nghiêng, vốn đã bị loại bởi so sánh với 1 mặt mẫu, sẽ không bao giờ tới được bước so exemplars, và mặt lại chớp. Tham số `--reference-frame-number/--reference-face-position` vẫn truyền (FaceFusion cần một mặt tham chiếu hợp lệ mới gọi tới bước khớp), nhưng không còn quyết định ai được đổi. Mẹo chạy thử (ghép khung mẫu vào đầu clip) giữ lại chỉ để có khung tham chiếu đó.
- Exemplars lấy từ video gốc (không phải video trung gian sau các lượt trước), giống bản CLI.
- Bộ theo dõi mặt: `--face-tracker-score 0.3` + `--target-frame-amount 5` (cửa sổ ±5 khung; mặc định ±2 không nối được khi detector bỏ sót 5 khung liền → chớp). `get_one_face` của FaceFusion được bọc để khung tham chiếu không có mặt cũng không làm lượt bỏ qua luật.
- Khung PNG tạm của FaceFusion đặt trong thư mục tạm của job (`--temp-path`), xóa cùng job. Hủy = `huy` qua stdin (xem mục 5; SIGTERM vẫn được xử lý cho trường hợp chạy tay) → engine dọn tạm rồi thoát; bị giết cứng thì lần chạy sau dọn thư mục `doimat_*` cũ hơn 12 giờ.
- Tiến độ gửi lên UI: lượt i/N, % khung, thời gian ước tính, phân tích từ output FaceFusion.

### 6.5 Giao diện

```
[1 Chọn video] → [2 Quét] → [3 Gán mặt] → [4 Chạy]

3. Gán mặt
 ┌──────────┬──────────┬──────────┬───────────────────┐
 │ [mặt A]  │ [mặt B]  │ [mặt C]  │ Người khác (ít)   │
 │ 450 lần  │ 140 lần  │ 50 lần   │ 12 lần            │
 │ [ảnh mới]│ [ảnh mới]│ (giữ)    │ (giữ)             │
 │ Xem cảnh │ Xem cảnh │ Xem cảnh │                   │
 └──────────┴──────────┴──────────┴───────────────────┘
 [ ] Làm nét mặt (đẹp hơn, chậm hơn ~10 lần)   Nâng cao ▸
 [Chạy thử 10 giây từ: 02:15]   [Chạy cả video]

4. Chạy:  Lượt 2/3 — Mẹ   ███████░░░  68%   còn ~6 phút   [Hủy]
          → xong: trình phát video kết quả + [Mở thư mục] + [So sánh trước/sau]
```

Nâng cao: `do_giong` (chung và theo từng người), chất lượng, số luồng, GPU (tự động / coreml / cuda / directml / cpu), ngưỡng gom nhóm.

Lần mở đầu tiên: hiện thông báo sử dụng có trách nhiệm (chỉ dùng mặt của người đã đồng ý; không giả mạo, lừa đảo, bôi nhọ, nội dung khiêu dâm), lấy từ `HUONG_DAN.txt` mục VIII. Người dùng phải bấm đồng ý mới dùng được. Bộ lọc NSFW sẵn có của FaceFusion giữ nguyên.

### 6.6 Chạy trên GPU thuê (vast.ai)

Người dùng chọn ở bước 4: **[Chạy trên máy này]** hoặc **[Chạy trên GPU thuê (vast.ai)]**. Quét và gán mặt vẫn làm trên máy người dùng (CPU/GPU nào cũng đủ nhanh).

**Tài khoản:** mỗi người dùng nhập **API key vast.ai của chính họ** trong Cài đặt và tự trả tiền (người dùng đã chọn). Không có server trung gian.
- Key lưu bằng `safeStorage` của Electron (mã hóa bằng keychain của OS).
- Key chỉ truyền cho engine qua biến môi trường, không qua dòng lệnh, và không bao giờ ghi vào log.

**Luồng chạy** (module `engine/may_thue.py`, dùng thư viện Python `vastai`):
1. **Tìm máy:** lọc `datacenter=True verified=True reliability>0.98 num_gpus=1 gpu_ram>=12 cuda_vers>=12.4 disk_space>=40`, sắp theo giá. **Mặc định chỉ máy trong trung tâm dữ liệu** (quyền riêng tư: video có mặt người thật). Có tùy chọn mở rộng sang máy cá nhân, kèm cảnh báo.
2. **Báo giá trước khi thuê:** hiện loại GPU, giá $/giờ và **ước tính tổng tiền** (theo số khung và tốc độ đo được, cộng thời gian khởi động và truyền file). Người dùng bấm xác nhận mới thuê.
3. **Thuê:** `create_instance` với image Docker dựng sẵn (Python 3.12 + FaceFusion 3.9.2 + onnxruntime-gpu + model + engine), `--ssh`, nhãn `doimat-<mã job>`, `--cancel-unavail`.
   - *(Quyết định của Claude)* Image dựng sẵn thay vì cài khi khởi động: cài lúc thuê tốn 5–10 phút mỗi lần, mà thời gian đó người dùng vẫn bị tính tiền.
   - Cần một registry công khai (Docker Hub/GHCR) dưới tài khoản của tác giả, có CI build theo tag phiên bản app.
4. **Kết nối:** app tạo cặp khóa SSH riêng cho mỗi người dùng (lưu trong userData) và gắn vào tài khoản vast.ai của họ qua API. Upload video + ảnh mặt + file job (danh sách người, exemplars, tùy chọn) bằng SFTP, có hiện tiến độ.
5. **Chạy:** engine trên máy thuê chạy lệnh `doi` dưới `nohup`, ghi JSON-lines ra file. App đọc file đó qua SSH để hiện tiến độ. Mất kết nối thì kết nối lại và đọc tiếp; job không bị dừng.
6. **Tải kết quả về**, kiểm tra kích thước/thời lượng, rồi **`destroy_instance` ngay**. Lỗi ở bất kỳ bước nào sau bước 3 cũng phải hủy máy (khối `finally`), trừ khi người dùng chọn "giữ máy để thử lại".

**Chống tốn tiền ngoài ý muốn:**
- Mỗi lần mở app và mỗi 10 phút khi đang chạy: liệt kê instance có nhãn `doimat-`. Máy nào không gắn với job đang chạy thì hiện cảnh báo kèm nút **Hủy máy** (mặc định tự hủy nếu job đã tải kết quả về).
- Giới hạn chi tiêu mỗi job (mặc định $5, chỉnh được). Vượt ngưỡng thì dừng và hủy máy.
- Trên máy thuê có hẹn giờ bảo vệ: job xong mà app không tải về trong 30 phút thì container tự tắt, GPU ngừng tính tiền và chỉ còn phí lưu trữ. Người xây cần kiểm tra cơ chế tắt này với vast.ai thực tế, vì tắt container khác với hủy instance.

**Dọn dữ liệu:** sau khi tải về, hủy instance (xóa ổ đĩa của máy thuê). App không giữ bản sao nào trên dịch vụ khác.

## 7. Lỗi và thông báo
Mọi lỗi từ engine có `ma` cố định, UI dịch sang lời dễ hiểu kèm cách xử lý:
- Không thấy mặt trong ảnh nguồn.
- Thiếu dung lượng.
- Mất mạng khi tải model.
- vast.ai: key sai, hết tiền, không có máy phù hợp, mất kết nối SSH, vượt giới hạn chi tiêu.
- Hết RAM (gợi ý giảm số luồng).
- FaceFusion lỗi model (Mac: đã tự thử lại; gợi ý chọn GPU "cpu").
- Video không đọc được.
- Không ghi được file kết quả (`KHONG_GHI_DUOC_KET_QUA`, vd file cũ đang mở trong trình phát): kết quả vẫn giữ ở `<tên>.dang_ghi.mp4`, thông báo kèm đường dẫn.
- GPU chọn không có trên máy: `THAM_SO_SAI` kèm danh sách GPU có sẵn.
- Người dùng bấm Hủy: `DA_HUY` (UI quay về bước trước, giữ lựa chọn, không hiện lỗi).
- Engine không chạy được hoặc chết mà không báo kết quả (thiếu Python, crash): `ENGINE_KHONG_CHAY` (app tự sinh) kèm mã thoát và 20 dòng stderr cuối.
- *(Chưa làm)* Hết RAM chưa được phát hiện riêng: rơi vào `FACEFUSION_LOI`, lời nhắn gợi ý giảm số luồng.

Nút "Mở log" luôn có.

## 8. Kiểm thử
- **Engine (pytest):** gom nhóm trên embedding tổng hợp (tách đúng, gộp đúng, nhóm nhỏ vào "người khác"); luật người giống nhất (bao gồm trường hợp người lạ); giao thức JSON-lines; làm tròn `do_giong`.
- **Tích hợp:** clip 3 giây từ `1_ok.mp4` (giây 135). Kiểm tra quét ra đúng 2 người chính; đổi xong thì 0 khung mặt bé còn mặt gốc, 0 lần đổi nhầm.
  - Công cụ đo: `engine/tools/do_tung_khung.py`. Với mỗi khung của video kết quả, phát hiện mặt và tính độ giống (cos của embedding) với: ảnh nguồn của từng người, và mặt gốc cùng vị trí (|Δx| < 150px) ở khung tương ứng của video gốc.
  - "Còn mặt gốc" = độ giống với mặt gốc > 0,8.
  - "Đổi nhầm" = độ giống với ảnh nguồn của **người khác** > 0,3 (mặt không bị đổi chỉ ≈ 0,0–0,1 với ảnh nguồn; mặt đổi đúng ≈ 0,4–0,7).
  - `engine/tools/khoang_cach_mau.py` in khoảng cách `(1-cos)/2` từ mặt gốc từng khung tới từng mặt mẫu.
  - *(Quyết định của Claude)* `1_ok.mp4` có bản quyền và có người thật: **không** đưa vào repo hay CI. Bài tích hợp đọc đường dẫn video từ biến môi trường và tự bỏ qua nếu thiếu; chỉ chạy trên máy tác giả.
- **vast.ai:** unit test với client vast.ai giả: luồng thuê → chạy → hủy; hủy khi lỗi ở từng bước; dọn máy mồ côi; giới hạn chi tiêu. 1 bài chạy thật trên vast.ai, chạy tay vì tốn tiền (~vài cent), dùng clip 3 giây. **Đây cũng là nơi test đường CUDA.**
- **Phần cứng test:** Mac M1 Pro (CoreML), Windows của tác giả với card AMD (DirectML), NVIDIA CUDA qua vast.ai (Linux). Windows + NVIDIA chạy CUDA cục bộ **chưa có máy test**: ghi là "best-effort" trong v1.
- **E2E:** Playwright điều khiển Electron chạy luồng chọn video → quét → gán → chạy thử với engine giả (fake) để chạy nhanh; 1 bài chạy engine thật trên clip ngắn.

## 9. Rủi ro / để sau
- **Ký số:** app Mac chưa ký/notarize sẽ bị Gatekeeper chặn (phải chuột phải → Open). Windows SmartScreen cảnh báo. v1 ghi hướng dẫn; ký số cần tài khoản Apple Developer, để sau.
- Chất lượng gom nhóm với video đông người hoặc ánh sáng tối chưa đo; có nút gộp thẻ để chữa.
- Thời gian GFPGAN rất dài với video dài. Mặc định **tắt** làm nét, cảnh báo thời gian ước tính trước khi bật.

## 10. Phần để người xây quyết định
- Khung UI: tôi chọn **Electron + React + TypeScript + Vite (electron-vite)**, đóng gói bằng **electron-builder**. Người xây có thể đổi nếu có lý do.
- Thư viện clustering (scikit-learn hoặc scipy) và chi tiết chọn exemplars.
- Kiểu dáng giao diện, tên app, icon.
