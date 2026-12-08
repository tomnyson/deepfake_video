# GPU thuê vast.ai — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chế độ "GPU thuê vast.ai": người dùng dán API key của họ trong ⚙ Cài đặt; Chạy thử / Chạy cả video thì app báo giá, thuê máy, cài FaceFusion, gửi file, chạy `engine.cli doi` trên máy thuê, tải kết quả về và trả máy.

**Architecture:** Toàn bộ phần thuê máy nằm trong main process (`app/src/main/may_thue/`): `VastApi` (REST qua `fetch`), `Kenh` (SSH/SFTP qua `ssh2`, có bản cục bộ cho test), `PhienThue` (máy trạng thái một lần thuê, mọi lỗi → trả máy). Máy thuê chạy hai script bash do app gửi lên: cài đặt và hẹn giờ bảo vệ (tự `vastai destroy instance $CONTAINER_ID`). Renderer chỉ thấy cài đặt, báo giá, sự kiện tiến độ; không bao giờ thấy key.

**Tech Stack:** Electron main (TS, Node `fetch`, `ssh2`), React 19 renderer, bash trên máy thuê (Ubuntu, image CUDA), vitest, pytest (kiểm thử script bash), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-gpu-thue-vastai-design.md` (thay §6.6 của `docs/superpowers/specs/2026-12-08-app-doi-mat-design.md`)

## Global Constraints

- API: `https://console.vast.ai/api/v0`, header `Authorization: Bearer <key>`; base URL đọc từ `DOIMAT_VAST_URL` nếu có (chỉ để test).
- Bộ lọc máy: `verified`, `rentable`, `datacenter` (= `external: {eq:false}`), `reliability >= 0.98`, `num_gpus = 1`, `gpu_ram >= 12000` (MB), `cuda_max_good >= 12.8`, `disk_space >= 40`, `inet_down >= 200`, `inet_up >= 100`, `order: [["dph_total","asc"]]`, `type: "on-demand"`, `limit: 5`.
- Image: `nvidia/cuda:12.8.1-cudnn-runtime-ubuntu24.04`; `runtype: "ssh_direct"`; `label: "doimat-<maJob>"`; `cancel_unavail: true`; `disk: max(40, ceil(3 × dung_luong_video_GB) + 30)`.
- FaceFusion 3.9.2 (`git clone --depth 1 --branch 3.9.2 https://github.com/facefusion/facefusion.git`), `python install.py cuda@12 --skip-conda`, Python 3.12 qua `uv`.
- Giới hạn tiền mặc định `$5`, tính cho cả một lần thuê. Chạm giới hạn → hỏi; 10 phút không trả lời hoặc app đóng → dừng và trả máy. Hẹn giờ trên máy thuê chặn cứng ở `1.5 ×` giới hạn hiện hành.
- Giữ máy sau chạy thử: 15 phút. Job xong chưa `da_tai_ve`: 30 phút. Không khởi động được: 10 phút / máy, tối đa 3 máy.
- Key: `safeStorage` (không dùng được → không lưu, báo lỗi); không vào log, lỗi, IPC về renderer, hay máy thuê. Mọi chuỗi lỗi đi qua `cheKey`.
- Mã lỗi mới (dịch trong `dich_loi.ts`): `VAST_KEY_SAI`, `VAST_HET_TIEN`, `VAST_KHONG_CO_MAY`, `VAST_CAI_LOI`, `VAST_MAT_KET_NOI`, `VUOT_GIOI_HAN_TIEN`, `KHONG_LUU_DUOC_KEY`; câu chữ đúng bảng mục 8 của spec.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không commit `1_ok.mp4`, `mat/`.

## Review Focus

1. Lỗi ở bất kỳ bước nào sau khi thuê (SSH không nối, cài lỗi, SFTP đứt, engine chết, tải về lỗi, app đóng) → `DELETE /instances/{id}/` luôn được gọi đúng 1 lần, trừ khi đang giữ máy sau chạy thử.
2. Key xuất hiện ở đâu đó ngoài header HTTP: log engine, thông báo lỗi (`fetch` lỗi có URL/headers), IPC, file job gửi lên máy thuê, `quet.json`.
3. Bấm Hủy trong từng giai đoạn (đang thuê, đang cài, đang gửi, đang chạy, đang tải) → dừng ngay, trả máy, UI về Gán mặt không báo lỗi.
4. Đường dẫn có dấu tiếng Việt / dấu cách trên Windows → tên file trên máy thuê là ASCII cố định; kết quả tải về đúng tên local.
5. Máy cũ có nhãn `doimat-` còn sống khi mở app (lần trước app bị giết) → người dùng thấy cảnh báo và trả được.

---

### Task 1: Cài đặt + kho key

**Files:**
- Modify: `app/src/shared/kieu.ts`, `app/src/main/giao_tiep.ts` (`chuanCaiDat`)
- Create: `app/src/main/may_thue/kho_key.ts`, `app/src/main/may_thue/che_key.ts`
- Test: `app/src/main/may_thue/kho_key.test.ts`, `app/src/main/giao_tiep.test.ts`

**Interfaces:**
- Produces:
  - `CaiDat` thêm `che_do: 'may_nay' | 'vast'`, `gioi_han_tien: number`, `dong_y_vast: boolean`; mặc định `'may_nay'`, `5`, `false`. `chuanCaiDat` kẹp `gioi_han_tien` vào `[1, 100]`, `che_do` lạ → `'may_nay'`.
  - `interface MaHoa { isEncryptionAvailable(): boolean; encryptString(s: string): Buffer; decryptString(b: Buffer): string }` (khớp `safeStorage`).
  - `class KhoKey { constructor(file: string, maHoa: MaHoa); luu(key: string): void /* nem Error('KHONG_LUU_DUOC_KEY') khi !available */; doc(): string | null; xoa(): void; co(): boolean }` — file ghi mode `0o600`.
  - `cheKey(chu: string, key: string | null): string` — thay mọi lần xuất hiện của key (và `Bearer <key>`) bằng `***`; key rỗng/null → giữ nguyên.

- [ ] **Step 1: Failing tests**
  - `kho_key.test.ts` (MaHoa giả: đảo ngược chuỗi): `luu('abc')` rồi `doc()` = `'abc'`; file trên đĩa không chứa `'abc'`; `xoa()` → `co()` false, `doc()` null; `isEncryptionAvailable` false → `luu` ném `'KHONG_LUU_DUOC_KEY'` và không tạo file; file hỏng → `doc()` null.
  - `cheKey('loi Bearer k123 tai /x?k123', 'k123')` = `'loi Bearer *** tai /x?***'`.
  - `giao_tiep.test.ts`: `chuanCaiDat({che_do:'xyz', gioi_han_tien: 500})` → `che_do 'may_nay'`, `gioi_han_tien 100`; thiếu → mặc định.
- [ ] **Step 2:** `cd app && npx vitest run src/main` → FAIL.
- [ ] **Step 3:** Hiện thực như Interfaces.
- [ ] **Step 4:** `npx vitest run && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(app): cai dat che do xu ly va kho key vast.ai`.

### Task 2: VastApi

**Files:**
- Create: `app/src/main/may_thue/vast_api.ts`, `app/src/main/may_thue/vast_api.test.ts`

**Interfaces:**
- Consumes: `cheKey` (Task 1).
- Produces:
  - `class LoiVast extends Error { ma: string }` — `ma` ∈ mã lỗi Global Constraints.
  - `interface MayChao { id: number; gpu: string; giaGio: number; gpuRamMb: number; inetUp: number; inetDown: number }`
  - `interface MayThue { id: number; trangThai: string /* actual_status */; sshHost?: string; sshPort?: number; giaGio: number; nhan?: string }`
  - `class VastApi { constructor(key: string, o?: { url?: string; fetch?: typeof fetch }); soDu(): Promise<number>; timMay(): Promise<MayChao[]>; thue(id: number, cau: { image: string; disk: number; nhan: string; onstart: string; env?: Record<string,string> }): Promise<number>; ganKhoaSsh(id: number, khoaCongKhai: string): Promise<void>; layMay(id: number): Promise<MayThue>; cacMayDoimat(): Promise<MayThue[]>; traMay(id: number): Promise<void> }`
  - Endpoint: `GET /users/current/` (`credit`), `POST /bundles/` (bộ lọc Global Constraints), `PUT /asks/{id}/` (`new_contract`), `POST /instances/{id}/ssh/`, `GET /instances/{id}/?owner=me` (`instances`), `GET /instances/` (lọc `label` bắt đầu `doimat-`), `DELETE /instances/{id}/`. `ssh_host`/`ssh_port` lấy từ `public_ipaddr` + `ports["22/tcp"][0].HostPort` khi có (ssh_direct), ngược lại `ssh_host`/`ssh_port`.
  - Lỗi: 401/403 → `VAST_KEY_SAI`; mạng lỗi → `VAST_MAT_KET_NOI`; `traMay` 404 coi như thành công; thông điệp lỗi luôn qua `cheKey`.

- [ ] **Step 1: Failing tests** (fetch giả ghi lại request):
  - `soDu` gửi `Authorization: Bearer k1`, trả `credit`.
  - `timMay` gửi body có `cuda_max_good: {gte: 12.8}`, `external: {eq: false}`, `order: [["dph_total","asc"]]`; map `dph_total → giaGio`.
  - `thue` gửi `runtype: 'ssh_direct'`, `cancel_unavail: true`, trả `new_contract`.
  - 401 → `LoiVast` `ma 'VAST_KEY_SAI'`; fetch ném `TypeError('fetch failed https://x?k1')` → `ma 'VAST_MAT_KET_NOI'` và `message` không chứa `k1`.
  - `traMay` 404 → resolve.
  - `cacMayDoimat` chỉ trả máy có nhãn `doimat-…`.
- [ ] **Step 2:** `npx vitest run src/main/may_thue` → FAIL.
- [ ] **Step 3:** Hiện thực.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(app): client REST vast.ai`.

### Task 3: Báo giá và job trên máy thuê

**Files:**
- Create: `app/src/main/may_thue/bao_gia.ts`, `app/src/main/may_thue/job_xa.ts` + tests

**Interfaces:**
- Produces:
  - `TOC_DO_GPU: Record<string, number>` khung/giây đổi mặt (khóa theo `gpu_name` vast: `RTX 3090` 40, `RTX 4090` 70, `RTX A5000` 35, `RTX A6000` 45, `A100` 70, `L40S` 70, mặc định 30); `PHUT_CAI = 7`.
  - `uocTinh(o: { soKhung: number; soLuot: number; may: MayChao; dungLuongMb: number }): { phut: number; tien: number }` — phút = `PHUT_CAI + soKhung × soLuot / toc_do / 60 + 2 × dungLuongMb / min(inetUp, inetDown) / 60 + 1`; tiền = phút/60 × giaGio, làm tròn lên 2 số lẻ.
  - `interface BaoGia { may: MayChao; phut: number; tien: number; soDu: number; daTon: number; gioiHan: number; vuotGioiHan: boolean; thieuTien: boolean }`
  - `taoJobXa(thamSo: Record<string, unknown>, goc: string /* '/doimat/job' */): { thamSoXa: Record<string, unknown>; guiLen: { local: string; xa: string }[]; ketQuaLocal: (xa: string) => string }` — tên trên máy thuê ASCII cố định: `video<.ext>`, `quet.json`, `anh_<i><.ext>`, `ket_qua.mp4`; `gpu: 'cuda'`; giữ nguyên mọi khóa khác; `ketQuaLocal('/doimat/job/ket_qua_thu_135s.mp4')` → `<dir dau_ra local>/<tên dau_ra local bỏ .mp4>_thu_135s.mp4`.
- [ ] **Step 1: Failing tests:**
  - `uocTinh` 6000 khung × 2 lượt, RTX 4090 $0.40/giờ, 500MB, mạng 200 → phút ≈ `7 + 2.857 + 0.083 + 1`, tiền `0.08`.
  - `taoJobXa` với `video 'D:\\Video nhà\\bà nội.mp4'`, `gan {n1:'C:\\a\\mẹ.png'}`, `quet '/u/du_an/k/quet.json'`, `dau_ra 'D:\\kq\\bà_doi_mat.mp4'` → `thamSoXa.video = '/doimat/job/video.mp4'`, `gan.n1 = '/doimat/job/anh_0.png'`, `gpu 'cuda'`; `guiLen` có đúng 3 mục; không có khóa nào chứa đường dẫn local.
  - `JSON.stringify(thamSoXa)` không chứa chữ `key`/`api`.
- [ ] **Step 2–4:** RED → hiện thực → GREEN.
- [ ] **Step 5:** Commit `feat(app): bao gia va job cho may thue`.

### Task 4: Script trên máy thuê

**Files:**
- Create: `may_thue/cai_dat.sh`, `may_thue/canh_gac.sh`, `may_thue/chay_job.sh` (thư mục gốc repo; app đóng gói kèm như `engine/`)
- Test: `engine/tests/test_may_thue_script.py` (chạy bash thật trong tmp, `vastai`/`curl` giả trên PATH)

**Interfaces:**
- Produces (hợp đồng file trong `/doimat/`, mọi giá trị là văn bản một dòng):
  - `trang_thai`: `dang_cai` | `san_sang` | `loi_cai` (do `cai_dat.sh` ghi).
  - `gia_gio`, `gioi_han` (USD), `bat_dau` (epoch giây), `giu_den` (epoch, có thể không có), `xong` (epoch khi job xong), `da_tai_ve` (có file = đã tải).
  - Bố cục máy thuê: `/doimat/app/engine` (app gửi), `/doimat/app/facefusion` (cài; engine tự tìm qua `THU_MUC_TOOL/facefusion`), `/doimat/app/may_thue` (script), `/doimat/venv`, `/doimat/job/`.
  - `chay_job.sh <tham_so.json>`: `cd /doimat/app && nohup ${DOIMAT_PYTHON_XA:-/doimat/venv/bin/python} -m engine.cli doi --tham-so $1 --log /doimat/job/doi.log > /doimat/job/su_kien.jsonl 2>>/doimat/job/loi.txt &` ghi PID vào `/doimat/job/pid`; khi tiến trình kết thúc ghi `xong`.
  - `canh_gac.sh` (vòng lặp 30 s, biến `DOIMAT_THU_MUC` mặc định `/doimat`, `DOIMAT_CHU_KY` mặc định 30): gọi `vastai destroy instance $CONTAINER_ID --api-key $CONTAINER_API_KEY` khi (a) có `xong` và không có `da_tai_ve` và `now - xong > 1800`; (b) `(now - bat_dau)/3600 × gia_gio > 1.5 × gioi_han`; (c) có `giu_den` và `now > giu_den`; (d) `trang_thai = loi_cai`. Ghi lý do vào `canh_gac.log`.
  - `cai_dat.sh`: `apt-get install -y git ffmpeg curl`, cài `uv`, `uv python install 3.12`, venv, clone FaceFusion 3.9.2 vào `/doimat/app/facefusion`, `install.py cuda@12 --skip-conda`, cài `vastai` CLI, `python -m engine.cli kiem_tra` phải có `cuda` trong `gpu_co_san`; thành công `san_sang`, lỗi bất kỳ (`set -e` + trap) `loi_cai`. Ghi log `/doimat/cai_dat.log`.
- [ ] **Step 1: Failing tests** (`canh_gac.sh` với `DOIMAT_CHU_KY=0` chạy một vòng; `vastai` giả ghi tham số ra file):
  - (a) `xong` 1801 s trước, không `da_tai_ve` → gọi destroy; có `da_tai_ve` → không gọi.
  - (b) `gia_gio 1`, `gioi_han 2` (chặn ở $3): `bat_dau` 3.1h trước → gọi; 2.9h trước → không.
  - (c) `giu_den` đã qua → gọi; (d) `loi_cai` → gọi.
  - `chay_job.sh` với `python` giả in 2 dòng JSON → `su_kien.jsonl` có 2 dòng, `xong` được ghi, `pid` tồn tại.
- [ ] **Step 2–4:** `venv/bin/python -m pytest -q engine/tests/test_may_thue_script.py` RED → hiện thực → GREEN. `cai_dat.sh` không chạy được trong test (cần GPU): chỉ kiểm `bash -n`.
- [ ] **Step 5:** Commit `feat: script cai dat, chay job va canh gac tren may thue`.

### Task 5: Kênh truyền (SSH + cục bộ)

**Files:**
- Create: `app/src/main/may_thue/kenh.ts`, `app/src/main/may_thue/kenh_ssh.ts`, `app/src/main/may_thue/kenh_cuc_bo.ts`, `app/src/main/may_thue/kenh_cuc_bo.test.ts`; thêm phụ thuộc `ssh2` + `@types/ssh2`.

**Interfaces:**
- Produces:
  - `interface Kenh { chay(lenh: string): Promise<{ ma: number; ra: string }>; guiTep(local: string, xa: string, tienDo?: (xong: number, tong: number) => void): Promise<void>; guiThuMuc(local: string, xa: string): Promise<void>; layTep(xa: string, local: string, tienDo?: (xong: number, tong: number) => void): Promise<void>; docTu(xa: string, viTri: number): Promise<{ noiDung: string; viTri: number }>; dong(): void }`
  - `taoKhoaSsh(thuMuc: string): { rieng: string; congKhai: string }` — ed25519 qua `ssh2.utils.generateKeyPairSync`, lưu `thuMuc/ssh_vast` (0o600) + `.pub`, tạo một lần rồi dùng lại.
  - `class KenhSsh implements Kenh { static async noi(o: { host: string; port: number; khoaRieng: string; thuLai?: number }): Promise<KenhSsh> }` — user `root`; chấp nhận host key lần đầu và ghim cho kết nối lại trong cùng phiên; `noi` thử lại mỗi 10 s tới `thuLai` lần (mặc định 30).
  - `class KenhCucBo implements Kenh { constructor(goc: string) }` — "máy thuê" là thư mục `goc` trên máy này: đường dẫn xa `/doimat/...` ánh xạ vào `goc/doimat/...`; `chay` chạy `bash -c` với `DOIMAT_THU_MUC=goc/doimat` và thay chuỗi `/doimat` trong lệnh bằng `goc/doimat`. Chỉ dùng cho test/E2E (bật bằng `DOIMAT_KENH_CUC_BO=<thư mục>`).
- [ ] **Step 1: Failing tests** cho `KenhCucBo`: `guiTep` + `layTep` khứ hồi giữ nội dung và gọi `tienDo` lần cuối với `xong === tong`; `docTu` đọc phần nối thêm từ `viTri`; `chay('echo $DOIMAT_THU_MUC')` in đúng thư mục; `guiThuMuc` chép cả cây. `taoKhoaSsh` gọi hai lần trả cùng khóa, file riêng mode 600.
- [ ] **Step 2–4:** RED → hiện thực → GREEN. `KenhSsh` không có unit test (xem Task 9 bước thật).
- [ ] **Step 5:** Commit `feat(app): kenh ssh/sftp toi may thue`.

### Task 6: PhienThue (máy trạng thái một lần thuê)

**Files:**
- Create: `app/src/main/may_thue/phien_thue.ts`, `app/src/main/may_thue/phien_thue.test.ts`

**Interfaces:**
- Consumes: `VastApi`, `MayChao`, `LoiVast` (Task 2); `uocTinh`, `BaoGia`, `taoJobXa` (Task 3); hợp đồng file Task 4; `Kenh`, `taoKhoaSsh` (Task 5).
- Produces:
  - Sự kiện tiến độ mới trong `SuKien` (`kieu.ts`): `{ loai: 'tien_do'; buoc: 'may_thue'; giai_doan: 'thue' | 'cai' | 'gui' | 'tai'; xong?: number; tong?: number; da_ton: number }`; sự kiện `doi` từ máy thuê đi qua nguyên, thêm `da_ton?: number`.
  - `class PhienThue { constructor(o: { api: VastApi; moKenh: (host: string, port: number) => Promise<Kenh>; thuMucScript: string /* may_thue/ */; thuMucEngine: string; khoaSsh: { rieng: string; congKhai: string }; gioiHan: number; hoiVuotTien: (t: { daTon: number; conPhut: number; them: number }) => Promise<boolean>; bayGio?: () => number; choMs?: number }); baoGia(thamSo, soKhung: number, soLuot: number, dungLuongMb: number): Promise<BaoGia>; chay(thamSo, baoGia: BaoGia, laChayThu: boolean, cb: (s: SuKien) => void): Promise<KetQuaLenh>; huy(): Promise<void>; traMay(): Promise<void>; dangGiu(): { den: number } | null }`
  - Luồng `chay`: (máy đang giữ → bỏ qua 1–4) 1 `thue` (thử ≤3 máy rẻ nhất, mỗi máy chờ `running` ≤ 10 phút, hỏng → `traMay` rồi máy kế) → 2 `ganKhoaSsh` + `moKenh` → 3 `guiThuMuc(thuMucEngine, '/doimat/app/engine')`, `guiThuMuc(thuMucScript, '/doimat/app/may_thue')`, ghi `gia_gio`, `gioi_han`, `bat_dau`, khởi `canh_gac.sh` (nohup), chạy `cai_dat.sh`, đọc `trang_thai` mỗi 10 s tới `san_sang`/`loi_cai` → 4 `gui` (`guiLen` có tiến độ, ghi `tham_so.json`) → 5 `chay_job.sh`, đọc `su_kien.jsonl` qua `docTu` mỗi 2 s, chuyển sự kiện, tính `da_ton`; `da_ton ≥ gioiHan` → `hoiVuotTien` (chờ ≤ 10 phút, hết giờ = false): true → `gioiHan += them`, ghi lại file `gioi_han`; false → `huy` → `VUOT_GIOI_HAN_TIEN` → 6 `tai` (`layTep` về `ketQuaLocal`), ghi `da_tai_ve` → 7 chạy thử: ghi `giu_den = now + 900`, giữ máy; chạy cả: `traMay`.
  - Mọi lỗi/hủy sau khi có `id` → `traMay` đúng 1 lần (trừ trạng thái giữ); `huy()` gửi `kill -TERM $(cat /doimat/job/pid)` nếu đang chạy job. Kết quả lỗi dùng mã Global Constraints; `loi_cai` kèm nội dung cuối `cai_dat.log` vào log local.
- [ ] **Step 1: Failing tests** (VastApi giả đếm `traMay`; `KenhCucBo`; `chay_job.sh` chạy engine giả qua `DOIMAT_PYTHON_XA` = script bash nhỏ trong tmp gọi `node app/tests/e2e/engine_gia.mjs`; `choMs` 1):
  - Thành công chạy cả: sự kiện theo thứ tự `thue → cai → gui → doi… → tai`; file kết quả tồn tại ở `ketQuaLocal`; `traMay` 1 lần.
  - Chạy thử: `traMay` 0 lần, `dangGiu()` có `den`; lần `chay` tiếp theo không gọi `thue` lần nữa; sau đó `traMay()` → 1 lần.
  - Lỗi ở từng giai đoạn (`ganKhoaSsh` ném, `trang_thai = loi_cai`, `guiTep` ném, engine phát `loi`, `layTep` ném) → `traMay` 1 lần, mã đúng (`VAST_CAI_LOI` cho cài).
  - Máy đầu không lên `running` → trả máy đó, thuê máy thứ hai.
  - `huy()` giữa lúc `doi` → `DA_HUY`, `traMay` 1 lần.
  - Vượt tiền: `hoiVuotTien` trả false → `VUOT_GIOI_HAN_TIEN`, `traMay`; trả true → chạy tiếp, file `gioi_han` cập nhật.
  - Không sự kiện/lỗi nào chứa key.
- [ ] **Step 2–4:** RED → hiện thực → GREEN.
- [ ] **Step 5:** Commit `feat(app): phien thue may vast.ai`.

### Task 7: Nối vào main process + IPC

**Files:**
- Modify: `app/src/main/giao_tiep.ts`, `app/src/main/index.ts`, `app/src/preload/index.ts`, `app/src/shared/kieu.ts`, `app/electron-builder.yml` (extraResources `may_thue/`)
- Test: `app/src/main/giao_tiep.test.ts`

**Interfaces:**
- Produces (thêm vào `DoiMatApi`):
  - `luuKeyVast(key: string): Promise<{ ok: true; soDu: number } | { ok: false; ma: string; thong_bao: string }>` — kiểm `soDu` trước, đúng mới lưu.
  - `trangThaiVast(): Promise<{ coKey: boolean; soDu?: number; loi?: string }>`; `xoaKeyVast(): Promise<void>`.
  - `baoGiaVast(thamSo: object): Promise<{ ok: true; baoGia: BaoGia } | { ok: false; ma: string; thong_bao: string }>`.
  - `doi(thamSo, baoGia?)`: `caiDat.che_do === 'vast'` → `PhienThue.chay`; ngược lại như cũ. `huy()` hủy cả phiên thuê.
  - `traMayThue(): Promise<void>`; `traLoiVuotTien(dongY: boolean): Promise<void>`.
  - Sự kiện mới qua `doimat:suKien`: `{ loai: 'hoi_vuot_tien'; da_ton; con_phut; them }`, `{ loai: 'may_giu'; den: number | null }`, `{ loai: 'may_bo_quen'; may: { id: number; gia_gio: number }[] }`.
  - Khởi động: nếu có key → `cacMayDoimat()` → máy không thuộc phiên hiện tại → `may_bo_quen`; lặp lại mỗi 10 phút. `traMayBoQuen(id: number)`.
  - `before-quit` khi phiên thuê đang chạy/giữ: `dialog.showMessageBox` "Đang chạy trên máy thuê. Đóng app sẽ hủy và trả máy (đã tốn khoảng $x). Đóng?" [Ở lại] [Hủy và đóng] → hủy + trả máy, chờ tối đa 15 s.
  - `DOIMAT_KENH_CUC_BO` (E2E): `moKenh` trả `KenhCucBo`.
- [ ] **Step 1: Failing tests** (`giao_tiep.test.ts`, mock electron như hiện có): `luuKeyVast` với VastApi giả 401 → `{ok:false, ma:'VAST_KEY_SAI'}`, không lưu; `trangThaiVast` không bao giờ trả chuỗi key; handler `doi` với `che_do 'vast'` gọi `PhienThue.chay`.
- [ ] **Step 2–4:** RED → hiện thực → GREEN; `npm run typecheck`.
- [ ] **Step 5:** Commit `feat(app): noi che do vast.ai vao main va IPC`.

### Task 8: Giao diện

**Files:**
- Create: `app/src/renderer/src/components/CaiDatHop.tsx`, `components/BaoGiaHop.tsx`, `components/MayThue.tsx` (hộp vượt tiền, băng máy bỏ quên, đếm ngược giữ máy) + tests
- Modify: `App.tsx`, `logic/trang_thai.ts` (`baoGia?`, `hoiVuotTien?`, `mayGiu?`, `mayBoQuen`), `logic/dieu_khien.ts` (`chay` ở chế độ vast: `baoGiaVast` → chờ người dùng đồng ý → `doi(thamSo, baoGia)`), `components/DangChay.tsx`, `components/KetQua.tsx`, `logic/dich_loi.ts`, `styles.css`

**Interfaces:**
- testid: `mo-cai-dat`, `che-do-may-nay`, `che-do-vast`, `o-key`, `kiem-tra-key`, `so-du`, `xoa-key`, `gioi-han-tien`, `dong-y-vast`, `bao-gia`, `thue-va-chay`, `huy-bao-gia`, `giai-doan-<thue|cai|gui|doi|tai>`, `da-ton`, `hoi-vuot-tien`, `chay-tiep`, `dung-lai`, `may-giu`, `tra-may`, `may-bo-quen`, `tra-may-bo-quen-<id>`.
- Câu chữ: theo mục 5 và 8 của spec; ô key là `type="password"`, sau khi lưu chỉ hiện `••••` + "Đã lưu".

- [ ] **Step 1: Failing tests:**
  - `CaiDatHop`: chọn `che-do-vast` lần đầu → hiện lời báo quyền riêng tư, chưa đồng ý thì không lưu `che_do`; nhập key + `kiem-tra-key` → gọi `luuKeyVast`, hiện `so-du` "$12.40"; lỗi `VAST_KEY_SAI` → câu chữ đúng bảng; DOM không bao giờ chứa key sau khi lưu.
  - `BaoGiaHop`: `vuotGioiHan` → `thue-va-chay` bị tắt, hiện câu `VUOT_GIOI_HAN_TIEN`; `thieuTien` → câu `VAST_HET_TIEN`.
  - `DangChay` với sự kiện `may_thue` `giai_doan 'cai'` → `giai-doan-cai` đang sáng, `da-ton` "$0.03".
  - `dieu_khien.chay` chế độ vast: `baoGiaVast` → `BAO_GIA` → người dùng đồng ý → `doi` nhận `baoGia`; từ chối → không gọi `doi`.
  - `KetQua` với `mayGiu` → `may-giu` đếm ngược, `tra-may` gọi `traMayThue`.
- [ ] **Step 2–4:** RED → hiện thực → GREEN; `npm run typecheck && npm run lint`.
- [ ] **Step 5:** Commit `feat(app): giao dien cai dat va chay tren GPU thue`.

### Task 9: E2E + chạy thật

**Files:**
- Create: `app/tests/e2e/vast_gia.mjs` (server HTTP giả vast trên cổng ngẫu nhiên: `users/current`, `bundles`, `asks`, `instances`, ghi lại các lần `DELETE`), `app/tests/e2e/vast.spec.ts`
- Modify: `app/tests/e2e/chung.ts` (`moApp` nhận env vast)
- Docs: `HUONG_DAN.txt` (mục "Dùng GPU thuê vast.ai": lấy key ở đâu, nạp tiền, giới hạn tiền)

- [ ] **Step 1:** E2E (`DOIMAT_VAST_URL` → server giả, `DOIMAT_KENH_CUC_BO` → tmp, `DOIMAT_PYTHON_XA` → engine giả, `cai_dat.sh` thay bằng script giả ghi `san_sang` qua `DOIMAT_CAI_DAT_GIA`):
  - Nhập key sai → thông báo `VAST_KEY_SAI`; key đúng → số dư.
  - Chạy thử ở chế độ vast: báo giá → thuê và chạy → các giai đoạn → video kết quả hiện → `may-giu` hiện → `tra-may` → server giả nhận đúng 1 `DELETE`.
  - Hủy giữa lúc `doi` → về Gán mặt, server nhận 1 `DELETE`.
- [ ] **Step 2:** `cd app && npm run test:e2e` → PASS (toàn bộ, cả các bài cũ).
- [ ] **Step 3: Chạy thật (tốn vài xu, cần key thật trong `DOIMAT_VAST_KEY_TEST`):** script `app/tests/thu_that_vast.mjs` chạy `PhienThue` thật với `KenhSsh` trên `1_ok.mp4` chạy thử 10 giây từ 02:15 → kết quả dài 10 ± 1 s; sau `traMay`, `cacMayDoimat()` rỗng. Bỏ qua nếu không có key, ghi ledger.
- [ ] **Step 4:** Commit `test(app): e2e va chay that GPU thue vast.ai`.
