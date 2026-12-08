# App Electron Đổi Mặt (kế hoạch 2/4) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App desktop Electron chạy trên máy đã có engine (kế hoạch 1). Người dùng kéo thả video, app quét và hiện từng người, người dùng gán ảnh mặt mới, gộp thẻ theo gợi ý, chạy thử 10 giây hoặc cả video, xem tiến độ, hủy, xem kết quả trước/sau — không mở Terminal, không sửa JSON.

**Architecture:**
- `app/` là dự án electron-vite (React + TypeScript). Main process gọi engine bằng `python -m engine.cli <lệnh> --tham-so <file> --log <file> --huy-qua-stdin`, đọc JSON-lines từ stdout, chuyển sự kiện lên renderer qua IPC.
- Mọi lệnh engine chạy **nối tiếp** qua một hàng đợi trong main (CoreML hỏng khi 2 tiến trình cùng biên dịch model).
- Hủy: main ghi `huy\n` vào stdin của engine; engine giết FaceFusion con, dọn tạm, phát `loi DA_HUY`. Quá 15 giây chưa thoát thì main giết cả cây tiến trình.
- Logic thuần (đọc JSON-lines, gộp thẻ, dựng job, ước tính thời gian, dịch lỗi, range HTTP) tách khỏi Electron/React để test bằng vitest. Luồng giao diện test bằng Playwright với engine giả.
- Đường tới engine ở kế hoạch này: `<Tool_doi_mat>/venv` (máy dev). Kế hoạch 3 đổi sang `userData/runtime/` qua cùng hàm `lenhEngine()`.

**Tech Stack:** Electron (bản mới nhất template cài), electron-vite + React + TypeScript (spec §10), vitest + @testing-library/react + jsdom, @playwright/test (`_electron`). Engine: Python 3.12 + FaceFusion 3.9.2 (kế hoạch 1).

**Spec:** `docs/superpowers/specs/2026-12-08-app-doi-mat-design.md` (mục 2, 5, 6.3, 6.4, 6.5, 7, 8). Không làm ở đây: cài đặt lần đầu (§6.1 → kế hoạch 3), vast.ai (§6.6 → kế hoạch 4), đóng gói electron-builder (kế hoạch 3).

**Nhánh:** `feat/app`, tạo từ `feat/engine` (engine chưa gộp vào `main`).

## Global Constraints

- Chữ trên giao diện: **tiếng Việt có dấu**. Mã lỗi, tên khóa JSON giữ nguyên như engine (không dấu).
- Giao thức engine (kế hoạch 1, `engine/cli.py`): mỗi dòng stdout là 1 object `{"loai": "bat_dau"|"tien_do"|"ket_qua"|"loi", ...}`. Dòng có thể kết thúc bằng `\r\n` (Windows). Dòng không phải JSON thì ghi log, bỏ qua.
- Tham số lệnh (khóa chính xác):
  - `quet`: `{video, thu_muc, buoc?, nguong?, toi_thieu?, gpu?}` → `ket_qua.du_lieu = {quet_json, so_nguoi}`.
  - `kiem_anh`: `{anh, gpu?}` → `{so_mat: 1}`; lỗi `KHONG_THAY_MAT_NGUON` / `NHIEU_MAT_NGUON`.
  - `doi`: `{quet, video, dau_ra, gan: {id: anh}, gop?: string[][], thu?: {tu, dai}, lam_net_mat?, do_giong?, do_giong_rieng?: {id: số}, chat_luong?, so_luong?, gpu?}` → `{dau_ra}`.
  - `kiem_tra`: `{}` → `{facefusion, ffmpeg: bool, gpu_co_san: string[]}`.
- Sự kiện tiến độ: `{buoc:'quet', xong, tong}`, `{buoc:'lam_nong'}`, `{buoc:'doi', luot, so_luot, nguoi, xong, tong}`.
- `quet.json` (phiên bản 2): `nguoi[]` gồm `id, so_lan, anh_dai_dien, canh_mau[{khung, anh}], tham_chieu{khung, vi_tri}, exemplars`; `nguoi_it{so_lan}`; `goi_y_gop[{a, b, khoang_cach}]`; `video{duong_dan, ma, fps, tong_khung}`. Tên ảnh là tương đối với thư mục chứa `quet.json`.
- `gop`: phần tử đầu của mỗi nhóm là id còn lại sau gộp; khóa của `gan` và `do_giong_rieng` phải là id còn lại đó. Không id nào xuất hiện ở 2 nhóm.
- Mặc định: `do_giong` **0,4** (thanh trượt 0,2–0,6 bước 0,05); `chat_luong` **90**; `so_luong` **4**; `nguong` gom **0,38** (0,30–0,45 bước 0,01); chạy thử dài **10** giây; làm nét mặt **tắt**.
- Engine không bao giờ chạy 2 tiến trình cùng lúc. Video gốc không bị chép hay sửa.
- Dữ liệu app: `userData/du_an/<khóa video>/` (kết quả quét, file tham số, kết quả chạy thử), `userData/logs/`, `userData/cai_dat.json`.
- Renderer không có Node (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`). Mọi việc với file/tiến trình đi qua `window.doimat` (preload).
- Tiến trình con: `windowsHide: true`, env thêm `PYTHONUTF8=1`, `PYTHONIOENCODING=utf-8`.

## Review Focus

1. **Bấm Hủy khi FaceFusion đang chạy** (đặc biệt Windows, nơi `kill('SIGTERM')` là giết cứng): engine phải dọn tạm và thoát, UI về trạng thái chọn lại được, không còn `python`/`ffmpeg` chạy ngầm. Test ở Task 1 (engine) và Task 3 (main, engine giả bỏ qua `huy` → giết cây sau thời hạn).
2. **Gộp thẻ khi cả 2 thẻ đã có ảnh, hoặc gộp rồi bỏ gộp:** `gan` phải chuyển sang id còn lại, không mất ảnh, không gửi id đã bị gộp cho engine (engine báo `THAM_SO_SAI`). Test ở Task 5.
3. **Đường dẫn có dấu tiếng Việt / dấu cách** (`D:\Video nhà\bà nội.mp4`): kéo thả, giao thức `doimat://` phát video, tham số gửi engine đều đúng. Test ở Task 4 (mã hóa URL) và Task 7 (E2E dùng thư mục có dấu).
4. **Engine chết không phát `ket_qua`/`loi`** (Python thiếu, crash native): UI phải báo lỗi dễ hiểu kèm nút Mở log, không treo ở "đang chạy". Test ở Task 3 (`ENGINE_KHONG_CHAY`).
5. **Đang chạy mà đóng cửa sổ app:** engine phải bị hủy (stdin đóng → engine tự hủy), không để FaceFusion chạy mồ côi. Test ở Task 1 (EOF stdin = hủy) và Task 4 (`before-quit` gọi hủy).

---

## File Structure

```
Tool_doi_mat/
  .gitignore                          (Task 2) thêm app/node_modules/ app/out/ app/test-results/ app/playwright-report/
  engine/huy.py                       (Task 1) hủy qua stdin
  engine/giao_thuc.py, cli.py, goi_ff.py   (Task 1) mã DA_HUY, cờ --huy-qua-stdin, đăng ký tiến trình con
  engine/tests/test_huy.py            (Task 1)
  app/
    package.json, electron.vite.config.ts, tsconfig*.json      (Task 2, từ template react-ts)
    vitest.config.ts, playwright.config.ts                      (Task 2, Task 7)
    src/shared/kieu.ts                (Task 2) kiểu dữ liệu chung + interface DoiMatApi
    src/main/duong_dan.ts             (Task 2) thư mục gốc, lệnh engine, thư mục dự án, tên kết quả
    src/main/doc_dong.ts              (Task 3) tách JSON-lines
    src/main/giet_cay.ts              (Task 3) giết cây tiến trình
    src/main/chay_engine.ts           (Task 3) chạy 1 lệnh engine, hàng đợi nối tiếp, hủy
    src/main/tep_cuc_bo.ts            (Task 4) giao thức doimat:// (range, danh sách cho phép)
    src/main/giao_tiep.ts             (Task 4) ipcMain.handle cho DoiMatApi, cai_dat.json
    src/main/index.ts                 (Task 4) cửa sổ, đăng ký giao thức, IPC, before-quit
    src/preload/index.ts              (Task 4) contextBridge window.doimat
    src/renderer/src/logic/gop_the.ts       (Task 5) gộp/bỏ gộp, gợi ý cho thẻ
    src/renderer/src/logic/tao_job.ts       (Task 5) dựng tham số doi/quet
    src/renderer/src/logic/uoc_tinh.ts      (Task 5) thời gian còn lại
    src/renderer/src/logic/dich_loi.ts      (Task 5) mã lỗi → lời dễ hiểu
    src/renderer/src/logic/trang_thai.ts    (Task 5) reducer của cả app
    src/renderer/src/App.tsx + components/*.tsx + styles.css (Task 6)
    tests/e2e/engine_gia.mjs, tests/e2e/mau/*.jpg, tests/e2e/*.spec.ts   (Task 7)
  docs/superpowers/specs/2026-12-08-app-doi-mat-design.md   (Task 8) cập nhật cách hủy
  HUONG_DAN.txt                                             (Task 8) mục chạy app
```

Chạy test: engine `venv/bin/python -m pytest -q`; app `cd app && npm test` (vitest) và `npm run test:e2e` (build rồi Playwright).

---

### Task 1: Engine — hủy qua stdin

Node không gửi được CTRL_BREAK, và `kill('SIGTERM')` trên Windows giết cứng (không chạy `finally`, FaceFusion con mồ côi). Kênh hủy dùng chung cho mọi OS: stdin.

**Files:**
- Create: `engine/huy.py`, `engine/tests/test_huy.py`
- Modify: `engine/giao_thuc.py` (thêm `DA_HUY = 'DA_HUY'`), `engine/goi_ff.py` (`_chay_lenh`), `engine/cli.py` (`main`)

**Interfaces:**
- Produces:
  - `huy.da_huy: threading.Event`
  - `huy.yeu_cau_huy() -> None`: set `da_huy`, gọi mọi hàm đã `dang_ky`, rồi `_thread.interrupt_main()`. Gọi lần 2 không làm gì.
  - `huy.dang_ky(ham: Callable[[], None]) -> Callable[[], None]`: trả hàm hủy đăng ký.
  - `huy.theo_doi(luong: TextIO) -> threading.Thread`: luồng daemon đọc từng dòng; dòng `huy` (strip) hoặc EOF → `yeu_cau_huy()`.
  - CLI: cờ `--huy-qua-stdin` bật `theo_doi(sys.stdin)`. Không có cờ thì không đọc stdin (lệnh tay trong Terminal không bị hủy vì EOF).
  - Bị hủy → stdout dòng cuối `{"loai":"loi","ma":"DA_HUY",...}`, mã thoát 1.

- [ ] **Step 1: Viết test lỗi** (`engine/tests/test_huy.py`; fixture tự `huy.da_huy.clear()` sau mỗi test).
  - `test_dong_huy_goi_ham_da_dang_ky`: `dang_ky(cb)`; trong `with pytest.raises(KeyboardInterrupt):` gọi `theo_doi(io.StringIO('huy\n'))` rồi lặp `time.sleep(0.01)` tới khi quá 2 giây thì `raise AssertionError('khong bi ngat')`. Sau khối: `cb` được gọi đúng 1 lần, `da_huy.is_set()`.
  - `test_eof_cung_la_huy`: `io.StringIO('')` → như trên.
  - `test_huy_bo_dang_ky`: `bo = dang_ky(cb); bo()`; hủy → `cb` không được gọi.
  - `test_chay_lenh_giet_con_khi_huy` (test_goi_ff.py): `_chay_lenh([sys.executable, '-c', 'import time; time.sleep(30)'], ...)` trong luồng chính; luồng phụ sau 0,5 s gọi `yeu_cau_huy()`. Kỳ vọng: `KeyboardInterrupt`, thời gian < 5 s, tiến trình con đã chết (`poll() is not None`, lấy qua hàm đã đăng ký).
  - `test_cli_huy_qua_stdin_phat_DA_HUY` (test_cli.py, cần FaceFusion đã cài): monkeypatch không qua được tiến trình con, nên thêm biến môi trường `DOIMAT_FF_CHAY` (mặc định giữ đường dẫn cũ) và trỏ nó tới script tạm `import time; time.sleep(30)`. Chuẩn bị: `quet.json` tối thiểu (1 người `n1`, 1 exemplar 512 chiều, `tham_chieu {khung:0, vi_tri:0}`), video = file bất kỳ, ảnh nguồn = PNG 64×64 ghi bằng `cv2`. Job `doi` với `gpu: 'cpu'` (bỏ làm nóng CoreML), không có `thu`. `Popen([... 'engine.cli','doi','--tham-so',f,'--huy-qua-stdin'], stdin=PIPE, stdout=PIPE)`; chờ dòng `bat_dau`, đợi 2 s, ghi `huy\n`. Kỳ vọng: dòng cuối `ma == 'DA_HUY'`, mã thoát 1, tổng < 15 s, không có thư mục `doimat_*` mới trong `tempfile.gettempdir()` so với trước khi chạy.
- [ ] **Step 2: Chạy, phải FAIL** (`ModuleNotFoundError: engine.huy`).
- [ ] **Step 3: Viết `engine/huy.py`;** sửa `goi_ff._chay_lenh` đăng ký `tien_trinh.kill` ngay sau `Popen` và bỏ đăng ký trong `finally`; sau vòng đọc, nếu `huy.da_huy.is_set()` thì `raise KeyboardInterrupt`. `goi_ff.FF_CHAY = os.environ.get('DOIMAT_FF_CHAY') or <đường dẫn cũ>`. `cli.main`: thêm cờ; nhánh `except (SystemExit, KeyboardInterrupt)` phát `DA_HUY` nếu `huy.da_huy.is_set()`, ngược lại giữ `LOI_KHONG_RO`.
- [ ] **Step 4: Chạy, phải PASS:** `venv/bin/python -m pytest -q` → toàn bộ xanh (56 cũ + mới).
- [ ] **Step 5: Commit:** `feat(engine): huy qua stdin (DA_HUY), dung chung Mac/Windows`.

---

### Task 2: Khung app, kiểu dữ liệu chung, đường dẫn

**Files:**
- Create: `app/` (template), `app/vitest.config.ts`, `app/src/shared/kieu.ts`, `app/src/main/duong_dan.ts`, `app/src/main/duong_dan.test.ts`
- Modify: `.gitignore`

**Interfaces:**
- Produces (`src/shared/kieu.ts`):
  ```ts
  export type Lenh = 'kiem_tra' | 'quet' | 'kiem_anh' | 'doi'
  export type SuKien =
    | { loai: 'bat_dau'; lenh: Lenh }
    | { loai: 'tien_do'; buoc: 'quet'; xong: number; tong: number }
    | { loai: 'tien_do'; buoc: 'lam_nong' }
    | { loai: 'tien_do'; buoc: 'doi'; luot: number; so_luot: number; nguoi: string; xong: number; tong: number }
    | { loai: 'ket_qua'; du_lieu: Record<string, unknown> }
    | { loai: 'loi'; ma: string; thong_bao: string }
  export type KetQuaLenh = { ok: true; du_lieu: any; log: string } | { ok: false; ma: string; thong_bao: string; log: string }
  export interface Nguoi { id: string; so_lan: number; anh_dai_dien: string; canh_mau: { khung: number; anh: string }[]; tham_chieu: { khung: number; vi_tri: number } }
  export interface GoiYGop { a: string; b: string; khoang_cach: number }
  export interface QuetJson { phien_ban: number; video: { duong_dan: string; ma: string; fps: number; tong_khung: number }; nguoi: Nguoi[]; nguoi_it: { so_lan: number }; goi_y_gop: GoiYGop[] }
  export interface DoiMatApi { /* xem Task 4 */ }
  ```
- Produces (`src/main/duong_dan.ts`, thuần Node, tham số hóa để test):
  - `thuMucEngine(appPath: string, env = process.env): string` — `env.DOIMAT_THU_MUC_ENGINE` hoặc `path.dirname(appPath)` (máy dev: `app/` nằm trong `Tool_doi_mat/`).
  - `lenhEngine(thuMuc: string, platform = process.platform, env = process.env): { lenh: string; dau: string[] }` — `env.DOIMAT_ENGINE_LENH` (mảng JSON, vd `["node","/x/engine_gia.mjs"]`, dùng cho E2E) → `{lenh: mang[0], dau: mang.slice(1)}`; ngược lại python của venv (`venv/bin/python`, Windows `venv\Scripts\python.exe`) với `dau = ['-m', 'engine.cli']`.
  - `khoaVideo(duongDan: string, kichThuoc: number, mtimeMs: number): string` — sha1(`${path.resolve(duongDan)}|${kichThuoc}|${mtimeMs}`) 16 ký tự hex.
  - `tenKetQua(video: string): string` — `<thư mục video>/<tên>_doi_mat.mp4`.

- [ ] **Step 1: Dựng khung:** `git checkout -b feat/app feat/engine`; trong `Tool_doi_mat/`: `npm create @quick-start/electron@latest app -- --template react-ts` (không hỏi gì thêm; nếu template hỏi, chọn không cài updater). `cd app && npm install && npm i -D vitest @testing-library/react @testing-library/jest-dom jsdom @playwright/test`. Thêm script `"test": "vitest run"`, `"test:e2e": "electron-vite build && playwright test"`. `vitest.config.ts`: hai `test.projects` — `renderer` (`src/renderer/**/*.test.ts(x)`, `environment: 'jsdom'`) và `node` (còn lại). Thêm dòng vào `.gitignore` gốc.
- [ ] **Step 2: Kiểm tra khung chạy:** `npm run build` → Expected: tạo `app/out/main/index.js`, không lỗi type. `npm run dev` mở cửa sổ mẫu rồi đóng.
- [ ] **Step 3: Viết test lỗi** `duong_dan.test.ts`:
  - `lenhEngine('/a/Tool', 'darwin', {})` → `{lenh: '/a/Tool/venv/bin/python', dau: ['-m','engine.cli']}`; `'win32'` → `lenh` kết thúc `venv\\Scripts\\python.exe` (dùng `path.win32.join`).
  - `lenhEngine(..., {DOIMAT_ENGINE_LENH: '["node","/x/g.mjs"]'})` → `{lenh:'node', dau:['/x/g.mjs']}`; chuỗi JSON hỏng → throw `Error` có chữ `DOIMAT_ENGINE_LENH`.
  - `thuMucEngine('/a/Tool/app', {})` → `/a/Tool`; có env → giá trị env.
  - `khoaVideo('/v/bà nội.mp4', 10, 5)` dài 16, ổn định, đổi khi `mtimeMs` đổi.
  - `tenKetQua('/v/bà nội.mp4')` → `/v/bà nội_doi_mat.mp4`.
- [ ] **Step 4: FAIL → viết code → PASS:** `npm test -- duong_dan`.
- [ ] **Step 5: Commit:** `feat(app): khung electron-vite react-ts, kieu chung, duong dan engine`.

---

### Task 3: Chạy engine — JSON-lines, hàng đợi, hủy

**Files:**
- Create: `app/src/main/doc_dong.ts`, `giet_cay.ts`, `chay_engine.ts` + `*.test.ts`; `app/src/main/__mau__/engine_gia_don_gian.mjs` (script Node nhỏ cho test: hành vi theo `argv[2]`)

**Interfaces:**
- Consumes: `lenhEngine`, kiểu `SuKien`, `KetQuaLenh`, `Lenh`.
- Produces:
  - `taoBoTachDong(): { day(chunk: string): string[]; ket(): string[] }` — trả các dòng hoàn chỉnh, bỏ `\r` cuối, giữ phần dở cho lần sau; `ket()` trả phần còn lại nếu không rỗng.
  - `docSuKien(dong: string): SuKien | null` — JSON hợp lệ có `loai` → object; ngược lại `null`.
  - `gietCay(pid: number, platform = process.platform): void` — Windows: `spawn('taskkill', ['/pid', String(pid), '/T', '/F'], {windowsHide:true})`; khác: `process.kill(-pid, 'SIGKILL')` (engine được spawn `detached: true` nên là trưởng nhóm), lỗi `ESRCH` bỏ qua.
  - `class HangDoiEngine` với constructor `({ lenh, dau, cwd, thuMucTam, thuMucLog, thoiHanHuyMs = 15000 })` và:
    - `chay(lenh: Lenh, thamSo: object, khiCoSuKien: (s: SuKien) => void): Promise<KetQuaLenh>` — xếp hàng, mỗi lúc 1 tiến trình. Ghi `thamSo` ra `<thuMucTam>/<lenh>-<thời gian>.json`, log `<thuMucLog>/<lenh>-<thời gian>.log`. Spawn `[...dau, lenh, '--tham-so', f, '--log', log, '--huy-qua-stdin']`, `stdio: ['pipe','pipe','pipe']`, `detached: platform !== 'win32'`, `windowsHide: true`, env thêm `PYTHONUTF8=1`, `PYTHONIOENCODING=utf-8`. stdout qua bộ tách dòng; dòng không phải sự kiện và toàn bộ stderr nối vào file log. Kết quả: sự kiện `ket_qua` → `ok: true`; `loi` → `ok: false` với `ma`, `thong_bao`; thoát mà không có cả hai, hoặc spawn lỗi (`ENOENT`) → `ok: false, ma: 'ENGINE_KHONG_CHAY'`, `thong_bao` gồm mã thoát và 20 dòng cuối stderr.
    - `huy(): void` — chỉ tác động tiến trình đang chạy: ghi `huy\n` vào stdin; hẹn `thoiHanHuyMs` rồi `gietCay` nếu chưa thoát. Kết quả của lệnh bị giết cứng: `ok:false, ma:'DA_HUY'`. Lệnh đang chờ trong hàng đợi giữ nguyên.
    - `dangChay(): boolean`.

- [ ] **Step 1: Viết test lỗi.**
  - `doc_dong.test.ts`: `day('{"loai":"bat_dau","le')` → `[]`; `day('nh":"quet"}\r\n{"lo')` → 1 dòng không có `\r`; `ket()` → `['{"lo']`; `docSuKien('abc')` → `null`; `docSuKien('{"x":1}')` → `null`; chuỗi tiếng Việt `"Bà"` giữ nguyên khi chunk bị cắt giữa ký tự (bộ tách nhận chuỗi đã decode bằng `StringDecoder('utf8')` trong `chay_engine`; test thêm cho `chay_engine` với output có `Bà` được gửi từng byte).
  - `chay_engine.test.ts` (engine giả `engine_gia_don_gian.mjs`, chạy qua `{lenh: process.execPath, dau: [script]}`; script đọc `--tham-so` và hành xử theo tên lệnh):
    - `ket_qua`: script in `bat_dau`, 2 `tien_do`, `ket_qua` → callback nhận 4 sự kiện theo thứ tự; kết quả `ok:true`; file log tồn tại.
    - `loi`: in `{"loai":"loi","ma":"KHONG_THAY_MAT_NGUON",...}` → `ok:false, ma:'KHONG_THAY_MAT_NGUON'`.
    - `thoát không kết quả`: script `process.exit(3)` sau khi in rác ra stderr → `ma:'ENGINE_KHONG_CHAY'`, `thong_bao` chứa `3`.
    - `không có python`: `lenh: '/khong/co'` → `ENGINE_KHONG_CHAY`, không throw.
    - `nối tiếp`: 2 lệnh `cham` (script ghi thời điểm bắt đầu/kết thúc vào file chung, ngủ 300 ms) gọi cùng lúc → khoảng thời gian không chồng nhau.
    - `hủy hợp tác`: script `cho_huy` đọc stdin, thấy `huy` thì in `loi DA_HUY` và thoát → `huy()` → kết quả `DA_HUY` trong < 2 s.
    - `hủy cứng`: script `bo_qua_huy` (bỏ qua stdin, spawn 1 tiến trình con ngủ 60 s, in pid con ra stderr) với `thoiHanHuyMs: 500` → `huy()` → kết quả `DA_HUY` trong < 5 s; pid con không còn sống (`process.kill(pid, 0)` throw `ESRCH`; chỉ chạy trên POSIX, `it.skipIf(process.platform === 'win32')` cho phần kiểm pid con).
- [ ] **Step 2: Chạy, phải FAIL** (module không tồn tại).
- [ ] **Step 3: Viết code** đúng Interfaces.
- [ ] **Step 4: PASS:** `npm test -- doc_dong chay_engine`.
- [ ] **Step 5: Commit:** `feat(app): chay engine qua JSON-lines, hang doi noi tiep, huy qua stdin`.

---

### Task 4: Main process — IPC, preload, giao thức tệp, cài đặt

**Files:**
- Create: `app/src/main/tep_cuc_bo.ts` (+ test), `app/src/main/giao_tiep.ts`, `app/src/preload/index.ts` (thay bản template), `app/src/preload/index.d.ts`
- Modify: `app/src/main/index.ts`

**Interfaces:**
- Consumes: `HangDoiEngine`, `duong_dan.*`.
- Produces:
  - `tep_cuc_bo.ts`:
    - `urlTep(duongDan: string): string` → `doimat://tep/` + `encodeURIComponent(duongDan)`.
    - `duongDanTuUrl(url: string): string` (ngược lại).
    - `phanTichRange(header: string | null, kichThuoc: number): { dau: number; cuoi: number } | null | 'sai'` — `bytes=a-b`, `bytes=a-`, `bytes=-n`; ngoài khoảng → `'sai'` (trả 416).
    - `class DanhSachChoPhep { them(duongDan: string): void; themThuMuc(thuMuc: string): void; co(duongDan: string): boolean }` — so bằng `path.resolve` (Windows: không phân biệt hoa thường); thư mục cho phép mọi file bên trong, chặn `..`.
    - `dangKyGiaoThuc(danhSach: DanhSachChoPhep): void` — `protocol.handle('doimat', ...)`: không cho phép → 403; có Range → 206 + `Content-Range`, `Accept-Ranges: bytes`, stream `fs.createReadStream({start,end})` qua `Readable.toWeb`; không Range → 200. `Content-Type` theo đuôi (mp4, jpg, png, webp). Trước `app.ready`: `protocol.registerSchemesAsPrivileged([{ scheme: 'doimat', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }])`.
  - `window.doimat: DoiMatApi` (thêm vào `src/shared/kieu.ts`):
    ```ts
    kiemTra(): Promise<KetQuaLenh>
    chonVideo(): Promise<string | null>          // dialog mp4/mov/mkv/avi/webm
    chonAnh(): Promise<string | null>            // dialog jpg/jpeg/png/webp
    chonNoiLuu(macDinh: string): Promise<string | null>
    duongDanCuaTep(file: File): string           // webUtils.getPathForFile, chỉ trong preload
    choPhep(duongDan: string): void              // thêm vào DanhSachChoPhep (video/ảnh người dùng chọn hoặc kéo thả)
    urlTep(duongDan: string): string
    quet(video: string, tuyChon: { nguong?: number; gpu?: string }): Promise<KetQuaLenh>   // main tự đặt thu_muc = du_an/<khoaVideo>
    kiemAnh(anh: string, gpu?: string): Promise<KetQuaLenh>
    doi(thamSo: object): Promise<KetQuaLenh>      // thamSo từ taoThamSoDoi (Task 5)
    huy(): Promise<void>
    docQuet(duongDan: string): Promise<QuetJson>
    thuMucDuAn(video: string): Promise<string>
    tenKetQua(video: string): Promise<string>
    moThuMuc(duongDan: string): Promise<void>     // shell.showItemInFolder
    moLog(duongDan: string): Promise<void>        // shell.openPath
    docCaiDat(): Promise<CaiDat>; ghiCaiDat(c: CaiDat): Promise<void>
    khiCoSuKien(cb: (s: SuKien) => void): () => void   // đăng ký nhận tien_do; trả hàm hủy đăng ký
    ```
    `CaiDat = { dong_y_su_dung: boolean; do_giong: number; chat_luong: number; so_luong: number; gpu: string; nguong: number; lam_net_mat: boolean }` (giá trị mặc định theo Global Constraints, `gpu: ''`).
  - Main: `thuMucDuAn` và mọi kết quả `ket_qua.du_lieu.quet_json`/`dau_ra` được tự thêm vào `DanhSachChoPhep`. `before-quit`: nếu `dangChay()` thì `huy()` và đợi tối đa 3 s.
  - Cửa sổ: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; CSP của template cho phép `img-src 'self' doimat: data:` và `media-src doimat:`.

- [ ] **Step 1: Viết test lỗi** `tep_cuc_bo.test.ts`:
  - `duongDanTuUrl(urlTep('C:\\Video nhà\\bà nội.mp4')) === 'C:\\Video nhà\\bà nội.mp4'`; cùng với `/Users/a/ảnh mặt/x#1.png` (ký tự `#`).
  - `phanTichRange('bytes=0-99', 1000)` → `{dau:0,cuoi:99}`; `'bytes=500-'` → `{500,999}`; `'bytes=-100'` → `{900,999}`; `'bytes=2000-'` → `'sai'`; `null` → `null`.
  - `DanhSachChoPhep`: `themThuMuc('/d/du_an')` → `co('/d/du_an/x/a.jpg')` true, `co('/d/du_an/../bi_mat.txt')` false, `co('/d/khac.jpg')` false; `them('/v/a.mp4')` → `co('/v/a.mp4')` true.
- [ ] **Step 2: FAIL → viết code → PASS:** `npm test -- tep_cuc_bo`.
- [ ] **Step 3: Nối IPC + preload + index.ts** theo Interfaces (không test đơn vị; phủ bởi E2E Task 7). `npm run build` → không lỗi type.
- [ ] **Step 4: Commit:** `feat(app): ipc, preload, giao thuc doimat:// co range va danh sach cho phep`.

---

### Task 5: Logic renderer (thuần TypeScript)

**Files:**
- Create: `app/src/renderer/src/logic/{gop_the,tao_job,uoc_tinh,dich_loi,trang_thai}.ts` + `*.test.ts`

**Interfaces:**
- Consumes: kiểu trong `src/shared/kieu.ts`.
- Produces:
  - `gop_the.ts`:
    - `type Gop = string[][]` (mỗi nhóm: phần tử đầu là id còn lại).
    - `gopThe(quet: QuetJson, gop: Gop, gan: Record<string,string>, a: string, b: string): { gop: Gop; gan: Record<string,string> }` — nhập 2 nhóm chứa `a`, `b` (id lẻ coi như nhóm 1 phần tử). Đầu nhóm mới = id có `so_lan` lớn nhất trong cả hai nhóm. `gan`: nếu đầu mới đã có ảnh thì giữ; ngược lại lấy ảnh của thẻ nào có ảnh (ưu tiên nhóm chứa `a`). Xóa mọi khóa `gan` của id không còn là đầu. `a`, `b` đã cùng nhóm → trả nguyên. Trả object mới, không sửa đầu vào.
    - `boGop(gop, gan, dau: string): { gop; gan }` — tách nhóm có đầu `dau` về từng id lẻ; ảnh giữ ở `dau`.
    - `cacThe(quet, gop): { dau: Nguoi; thanhVien: Nguoi[]; soLan: number }[]` — sắp `soLan` giảm dần.
    - `goiYChoThe(quet, gop, dau: string): { id: string; khoang_cach: number }[]` — từ `goi_y_gop`, cặp có 1 đầu trong nhóm của `dau` và đầu kia ngoài nhóm; trả đầu nhóm của phía kia, không trùng, khoảng cách nhỏ nhất trước.
  - `tao_job.ts`:
    - `taoThamSoDoi(o: { quetJson: string; quet: QuetJson; gop: Gop; gan: Record<string,string>; caiDat: CaiDat; doGiongRieng: Record<string,number>; dauRa: string; thu?: { tu: number; dai: number } }): object` — chỉ đưa vào `gop` các nhóm ≥ 2 phần tử; `do_giong_rieng` chỉ giữ khóa có trong `gan`; `gpu` rỗng thì bỏ khóa; `lam_net_mat` theo `caiDat`.
    - `macDinhTu(quet: QuetJson, gan): number` — giây bắt đầu chạy thử: `tham_chieu.khung / fps` của người được gán có `so_lan` lớn nhất, trừ 2, kẹp trong `[0, max(0, thời lượng - 10)]`, làm tròn xuống số nguyên.
    - `docMmSs(chuoi: string): number | null` (`"02:15"` → 135, `"135"` → 135, rác → null) và `vietMmSs(giay: number): string`.
  - `uoc_tinh.ts`: `conLai(mau: { t: number; luot: number; so_luot: number; xong: number; tong: number }[]): number | null` — giây còn lại. Tốc độ = khung/giây giữa mẫu cũ nhất và mới nhất **trong cùng lượt hiện tại**, chỉ xét 30 giây cuối; < 2 mẫu hoặc tốc độ ≤ 0 → `null`. Còn lại = `(tong - xong) + (so_luot - luot) * tong` chia tốc độ.
  - `dich_loi.ts`: `dichLoi(ma: string): { tieuDe: string; cachXuLy: string }`. Bảng (tiêu đề / cách xử lý):
    - `KHONG_THAY_MAT_NGUON`: Không thấy khuôn mặt trong ảnh / Chọn ảnh chụp rõ mặt, nhìn thẳng.
    - `NHIEU_MAT_NGUON`: Ảnh có nhiều khuôn mặt / Chọn ảnh chỉ có một người, hoặc cắt ảnh lại.
    - `VIDEO_KHONG_DOC_DUOC`: Không đọc được video / Thử video khác hoặc đổi sang MP4.
    - `KHONG_GHI_DUOC_KET_QUA`: Không ghi được file kết quả / Đóng file cũ đang mở trong trình phát rồi thử lại; bản đã làm vẫn ở file .dang_ghi.mp4.
    - `FACEFUSION_LOI`: Bộ đổi mặt gặp lỗi / Thử giảm số luồng hoặc chọn GPU "cpu" trong Nâng cao; xem log để biết chi tiết.
    - `CHUA_CAI_DAT`: Chưa cài bộ xử lý / Chạy cai_dat (bản cài tự động có ở phiên bản sau).
    - `THIEU_FFMPEG`: Thiếu ffmpeg / Cài ffmpeg rồi mở lại app.
    - `THAM_SO_SAI`: Thiết lập không hợp lệ / Xem chi tiết bên dưới.
    - `DA_HUY`: Đã hủy / (rỗng).
    - `ENGINE_KHONG_CHAY`: Không chạy được bộ xử lý / Kiểm tra cài đặt; xem log.
    - mã khác / `LOI_KHONG_RO`: Có lỗi không mong muốn / Xem log và gửi cho người hỗ trợ.
  - `trang_thai.ts`: `type Buoc = 'kiem_tra' | 'chua_cai' | 'chon_video' | 'dang_quet' | 'gan_mat' | 'dang_chay' | 'xong'`; `interface TrangThai { buoc; caiDat; gpuCoSan: string[]; video?; quetJson?; quet?; gop: Gop; gan; kiemAnh: Record<string, 'dang_kiem' | 'ok' | { ma: string; thong_bao: string }>; doGiongRieng; tienDo?: SuKien; mauTienDo: {...}[]; ketQua?: { dauRa: string; thu?: { tu: number; dai: number } }; loi?: { ma; thong_bao; log? } }`; `rutGon(s: TrangThai, h: HanhDong): TrangThai` thuần, trả object mới. Hành động: `KIEM_TRA_XONG`, `CHON_VIDEO`, `QUET_TIEN_DO`, `QUET_XONG`, `GOP`, `BO_GOP`, `CHON_ANH` (đặt `kiemAnh[id]='dang_kiem'`, `gan[id]=anh`), `KIEM_ANH_XONG` (lỗi → xóa `gan[id]`), `BO_ANH`, `DOI_CAI_DAT`, `DO_GIONG_RIENG`, `BAT_DAU_CHAY`, `TIEN_DO`, `CHAY_XONG`, `LOI`, `VE_GAN_MAT`, `VE_CHON_VIDEO`.
    - `coTheChay(s): boolean` — ít nhất 1 `gan` có `kiemAnh === 'ok'` và không thẻ nào `dang_kiem`.
    - `canhBaoTruocKhiChay(s): string[]` — mỗi thẻ có ảnh mà `goiYChoThe` không rỗng: `Thẻ <id> có thể còn ở thẻ khác — chưa gộp thì mặt có thể chớp.`

- [ ] **Step 1: Viết test lỗi** (dữ liệu `quet` tổng hợp: n1 so_lan 100, n2 60, n3 20, n4 10; `goi_y_gop` = `[{a:'n1',b:'n4',0.387},{a:'n2',b:'n3',0.40}]`):
  - `gopThe(..., gan={n4:'x.png'}, 'n4','n1')` → `gop=[['n1','n4']]`, `gan={n1:'x.png'}`.
  - Cả hai có ảnh: `gan={n1:'a.png', n4:'b.png'}` → `gan={n1:'a.png'}`.
  - Gộp nối: sau `[['n1','n4']]`, `gopThe(...,'n3','n4')` → `[['n1','n4','n3']]` (đầu vẫn n1); không id nào lặp.
  - Gộp 2 lần cùng cặp → không đổi. Đầu vào không bị sửa (`Object.freeze` sâu dữ liệu test).
  - `boGop` → về `[]`, ảnh còn ở `n1`.
  - `goiYChoThe(quet, [], 'n1')` → `[{id:'n4', khoang_cach:0.387}]`; sau khi gộp n1+n4 → `[]`; `goiYChoThe(quet, [['n1','n4']], 'n2')` → `[{id:'n3',...}]`.
  - `taoThamSoDoi`: `gop` có nhóm 1 phần tử bị bỏ; `gpu:''` không có khóa `gpu`; `doGiongRieng={n2:0.35, n3:0.3}`, `gan={n2:...}` → `do_giong_rieng={n2:0.35}`; có `thu` → `thu:{tu,dai:10}`.
  - `macDinhTu`: fps 30, tham_chieu.khung 4110 (n1) → 135; khung 30 → 0; video 20 giây, khung 570 → 10.
  - `docMmSs('02:15')=135`, `docMmSs('1:02:03')=3723`, `docMmSs('abc')=null`; `vietMmSs(135)='02:15'`.
  - `conLai`: 2 mẫu cách 10 s, xong 100→200, tong 1000, luot 1/2 → `(800+1000)/10 = 180`; mẫu thuộc lượt trước bị bỏ; 1 mẫu → `null`.
  - `dichLoi('XYZ').tieuDe === dichLoi('LOI_KHONG_RO').tieuDe`.
  - `rutGon`: `KIEM_ANH_XONG` lỗi xóa `gan[id]`; `coTheChay` false khi 1 thẻ `dang_kiem`; `canhBaoTruocKhiChay` có 1 dòng khi `gan={n1}` chưa gộp n4, 0 dòng sau `GOP`.
- [ ] **Step 2: FAIL → viết code → PASS:** `npm test -- logic`.
- [ ] **Step 3: Commit:** `feat(app): logic gop the, dung job, uoc tinh, dich loi, reducer`.

---

### Task 6: Giao diện

**Files:**
- Create: `app/src/renderer/src/components/{DongYSuDung,ChuaCai,ChonVideo,DangQuet,GanMat,TheNguoi,XemCanh,NangCao,DangChay,KetQua,ThongBaoLoi}.tsx`, `styles.css`, `components/TheNguoi.test.tsx`, `components/GanMat.test.tsx`
- Modify: `app/src/renderer/src/App.tsx`, `main.tsx` (bỏ phần mẫu của template)

**Interfaces:**
- Consumes: `window.doimat` (Task 4), `rutGon` + các hàm logic (Task 5).
- Produces: `data-testid` cố định cho E2E: `dong-y`, `chon-video`, `vung-tha`, `tien-do-quet`, `the-<id>`, `chon-anh-<id>`, `trang-thai-anh-<id>`, `goi-y-<id>-<idKhac>` (nút Gộp), `bo-gop-<id>`, `xem-canh-<id>`, `lam-net`, `nang-cao`, `chay-thu`, `o-tu`, `chay-ca`, `tien-do-doi`, `con-lai`, `huy`, `video-ket-qua`, `video-goc`, `mo-thu-muc`, `mo-log`, `loi`.

Màn hình (theo spec §6.5; kiểu dáng tự chọn, chữ to, rõ):
- **Khởi động:** gọi `kiemTra`. `CHUA_CAI_DAT`/`THIEU_FFMPEG`/`ENGINE_KHONG_CHAY` → `ChuaCai` (lời từ `dichLoi`, nút Mở log, nút Thử lại). Ok → lưu `gpu_co_san`.
- **Đồng ý sử dụng** (lần đầu, `caiDat.dong_y_su_dung === false`): hộp chặn với nội dung HUONG_DAN.txt mục VIII viết có dấu: "Chỉ dùng khuôn mặt của bản thân hoặc người đã đồng ý. Không dùng để giả mạo, lừa đảo, bôi nhọ hay tạo nội dung khiêu dâm. Video gốc có bản quyền của nhà sản xuất; đăng lại có thể bị đánh bản quyền dù đã đổi mặt." Nút "Tôi đồng ý" → `ghiCaiDat`.
- **1 Chọn video:** vùng kéo thả (`duongDanCuaTep` → `choPhep`) + nút chọn. Chọn xong tự sang quét.
- **2 Quét:** thanh tiến độ `xong/tong`, nút Hủy. Xong → `docQuet` → Gán mặt. `nguoi` rỗng → thông báo "Không tìm thấy khuôn mặt nào trong video" + nút chọn video khác.
- **3 Gán mặt:** lưới `TheNguoi` theo `cacThe` + ô "Người khác (ít xuất hiện) — N lần (giữ nguyên)". Mỗi thẻ: ảnh đại diện (`urlTep(thuMuc + anh_dai_dien)`), số lần, nút "Chọn ảnh mặt mới" (→ `chonAnh` → `CHON_ANH` → `kiemAnh` → `KIEM_ANH_XONG`), trạng thái (đang kiểm / ✓ / lỗi từ `dichLoi`), nút Bỏ ảnh, Xem cảnh (`XemCanh`: các `canh_mau` của mọi thành viên, kèm thời điểm mm:ss), danh sách gợi ý "Có thể cùng người với [ảnh nhỏ]" + nút Gộp — **nổi bật (viền màu cảnh báo) khi thẻ đã có ảnh**; nhóm đã gộp hiện ảnh nhỏ các thành viên + nút "Bỏ gộp". Dưới lưới: ô "Làm nét mặt (đẹp hơn, chậm hơn ~10 lần)", `NangCao` (thanh trượt `do_giong` chung và theo từng thẻ có ảnh, chất lượng, số luồng, GPU: "Tự động" + `gpuCoSan`, ngưỡng gom + nút "Quét lại"), cảnh báo `canhBaoTruocKhiChay`, ô `o-tu` (mm:ss, mặc định `macDinhTu`), nút "Chạy thử 10 giây" và "Chạy cả video" (`chonNoiLuu(tenKetQua)`), cả hai tắt khi `!coTheChay`. Thay đổi cài đặt → `ghiCaiDat`.
- **4 Chạy:** "Lượt i/N — <id>", thanh %, "còn ~X phút" từ `conLai` (null → "đang ước tính…"), "Đang chuẩn bị GPU…" khi `lam_nong`, nút Hủy (`huy`; kết quả `DA_HUY` → về Gán mặt, giữ nguyên lựa chọn, không hiện lỗi).
- **Kết quả:** `video-ket-qua` phát `urlTep(dauRa)`; nút "So sánh trước/sau" hiện `video-goc` cạnh bên, đồng bộ play/pause/seek, `video-goc.currentTime = (thu?.tu ?? 0) + kq.currentTime`; nút Mở thư mục, "Về bước gán mặt".
- **Lỗi** ở mọi bước: `ThongBaoLoi` (tiêu đề + cách xử lý + `thong_bao` gốc thu gọn + nút Mở log).

- [ ] **Step 1: Viết test lỗi** (vitest + jsdom + testing-library; `window.doimat` giả bằng `vi.fn`):
  - `TheNguoi.test.tsx`: thẻ có ảnh + có gợi ý → nút `goi-y-n1-n4` hiện và có class cảnh báo; bấm → gọi `onGop('n1','n4')`. Thẻ không ảnh → gợi ý vẫn hiện, không có class cảnh báo. `kiemAnh` lỗi `NHIEU_MAT_NGUON` → hiện "Ảnh có nhiều khuôn mặt".
  - `GanMat.test.tsx`: chưa có ảnh ok → `chay-thu` và `chay-ca` bị `disabled`; sau khi 1 thẻ `ok` → bật; có thẻ `dang_kiem` → tắt. Bấm `chay-thu` với `o-tu = "02:15"` → `doimat.doi` nhận `thu: {tu:135, dai:10}`.
- [ ] **Step 2: FAIL → viết code → PASS:** `npm test`.
- [ ] **Step 3: Chạy tay trên máy dev** (`npm run dev`, engine thật, `1_ok.mp4`): quét → thấy thẻ, gợi ý gộp → gán ảnh → chạy thử 10 giây từ 02:15 → xem kết quả, so sánh trước/sau, hủy giữa chừng. Ghi những gì lệch vào ledger.
- [ ] **Step 4: Commit:** `feat(app): giao dien 4 buoc, gan mat, goi y gop, tien do, ket qua`.

---

### Task 7: E2E Playwright

**Files:**
- Create: `app/playwright.config.ts`, `app/tests/e2e/engine_gia.mjs`, `app/tests/e2e/mau/{n1,n2,n3,n1_c0,n2_c0,n3_c0,anh_moi,nhieu_mat}.jpg` (ảnh nhỏ tự tạo, không phải mặt người thật), `app/tests/e2e/luong_chinh.spec.ts`, `app/tests/e2e/engine_that.spec.ts`

**Interfaces:**
- Consumes: `DOIMAT_ENGINE_LENH` (Task 2), `data-testid` (Task 6).
- `engine_gia.mjs` (Node, chạy qua `["node", "<đường dẫn>"]`): đọc `--tham-so`; hành vi theo lệnh:
  - `kiem_tra` → `{facefusion:'3.9.2', ffmpeg:true, gpu_co_san:['cpu']}`.
  - `quet` → 3 `tien_do`, chép ảnh mẫu vào `thu_muc`, ghi `quet.json` (n1 100 lần, n2 60, n3 20; `goi_y_gop:[{a:'n1',b:'n3',khoang_cach:0.39}]`, video fps 30, tong_khung 900), `ket_qua {quet_json, so_nguoi:3}`.
  - `kiem_anh` → tên file chứa `nhieu` thì `loi NHIEU_MAT_NGUON`, ngược lại `{so_mat:1}`.
  - `doi` → ghi toàn bộ tham số nhận được ra `<dau_ra>.thamso.json`; phát `tien_do doi` 10 lần, mỗi lần 200 ms; rồi chép một mp4 mẫu (tạo bằng ffmpeg ở `globalSetup`, 2 giây màu đặc) sang `dau_ra` (thêm `_thu_<tu>s` nếu có `thu`) và `ket_qua {dau_ra}`. Đọc stdin: `huy` → `loi DA_HUY`, thoát.
- Mỗi test chạy với `--user-data-dir=<tmp>` riêng và video mẫu đặt trong thư mục `tmp/Video nhà/bà nội.mp4`.

- [ ] **Step 1: Viết test** `luong_chinh.spec.ts` (`_electron.launch({ args: ['out/main/index.js', '--user-data-dir=...'], env: { ...process.env, DOIMAT_ENGINE_LENH: JSON.stringify(['node', engineGia]) } })`; stub `dialog.showOpenDialog`/`showSaveDialog` bằng `electronApp.evaluate`):
  - `lan_dau_phai_dong_y`: thấy `dong-y`; bấm → mở lại app (cùng user-data-dir) không thấy nữa.
  - `luong_day_du`: chọn video → `tien-do-quet` → 3 thẻ `the-n1..n3`; `goi-y-n1-n3` hiện; chọn `anh_moi.jpg` cho n3 → `trang-thai-anh-n3` = ✓; bấm `goi-y-n3-n1` → còn thẻ `the-n1` có ảnh, `the-n3` biến mất; `o-tu` = `00:05`; `chay-thu` → `tien-do-doi`, `con-lai` có chữ → `video-ket-qua` có `readyState >= 1` (phát được qua `doimat://`, đường dẫn có dấu). Đọc `.thamso.json`: `gan` chỉ có khóa `n1`, `gop = [['n1','n3']]`, `thu = {tu:5, dai:10}`.
  - `anh_nhieu_mat`: chọn `nhieu_mat.jpg` → thẻ hiện "Ảnh có nhiều khuôn mặt", `chay-thu` disabled.
  - `huy_giua_chung`: chạy thử → bấm `huy` khi `tien-do-doi` hiện → về màn gán mặt, ảnh vẫn còn, không có `loi`.
  - `engine_khong_chay`: `DOIMAT_ENGINE_LENH='["/khong/co"]'` → thấy `loi` + `mo-log`.
- [ ] **Step 2: Chạy, phải FAIL** trước khi có `engine_gia.mjs`/mẫu (lỗi rõ ràng, không treo: `timeout` 30 s mỗi test).
- [ ] **Step 3: Viết `engine_gia.mjs`, ảnh mẫu, `globalSetup`.**
- [ ] **Step 4: PASS:** `npm run test:e2e`.
- [ ] **Step 5: `engine_that.spec.ts`** — `test.skip` nếu thiếu `DOIMAT_VIDEO_TEST`/`DOIMAT_ANH_TEST`; engine thật (không đặt `DOIMAT_ENGINE_LENH`); quét → gán `con.png` cho thẻ đầu tiên (nhiều lần xuất hiện nhất) → bấm mọi gợi ý gộp của thẻ đó → đặt `o-tu` = `02:15` → chạy thử (10 giây) → chờ tối đa 10 phút → `video-ket-qua` phát được (`readyState >= 1`, `duration` ≈ 10 ± 1). Chạy: `DOIMAT_VIDEO_TEST=... DOIMAT_ANH_TEST=... npx playwright test engine_that` → PASS.
- [ ] **Step 6: Commit:** `test(app): e2e playwright voi engine gia va engine that`.

---

### Task 8: Tài liệu

**Files:** Modify `docs/superpowers/specs/2026-12-08-app-doi-mat-design.md`, `HUONG_DAN.txt`

- [ ] **Step 1:** Spec §5 và §6.4: hủy = app ghi `huy` vào stdin (`--huy-qua-stdin`), engine giết FaceFusion con, dọn tạm, phát `DA_HUY`; quá 15 s app giết cây tiến trình; đóng stdin (app chết) cũng là hủy. SIGTERM vẫn được xử lý cho trường hợp khác. §7 thêm `DA_HUY`, `ENGINE_KHONG_CHAY`. Ghi: mọi lệnh engine chạy nối tiếp (CoreML). Ghi: "Hết RAM" chưa phát hiện riêng, rơi vào `FACEFUSION_LOI` + gợi ý giảm số luồng.
- [ ] **Step 2:** `HUONG_DAN.txt` thêm mục "Chạy app (bản thử)": cần đã chạy `cai_dat`; `cd app && npm install && npm run dev`; Windows: cùng lệnh trong `cmd`.
- [ ] **Step 3: Commit:** `docs: cach huy qua stdin, chay app ban thu`.
