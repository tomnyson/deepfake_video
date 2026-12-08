# Chạy đổi mặt trên GPU thuê (vast.ai) — Thiết kế

Bổ sung và thay thế mục §6.6 của `2026-12-08-app-doi-mat-design.md`. Chỗ nào khác §6.6 đều ghi rõ.

## 1. Ý định

Người dùng có máy yếu, hoặc không có card NVIDIA, vẫn đổi mặt nhanh được: app tự thuê GPU NVIDIA trên vast.ai, chạy bước đổi mặt ở đó, tải kết quả về rồi trả máy. Người dùng không rành CNTT: họ chỉ dán API key vast.ai **của chính họ** (họ tự đăng ký, tự nạp tiền) một lần vào app, chọn chế độ "GPU thuê", rồi bấm Chạy như bình thường.

## 2. Mục tiêu / Không làm / Thất bại nếu

**Mục tiêu**
- Cài đặt có chỗ chọn chế độ xử lý (Máy này / GPU thuê vast.ai) và ô nhập API key, nút Kiểm tra hiện số dư.
- Chạy thử 10 giây và chạy cả video đều chạy được trên máy thuê, có báo giá trước, tiến độ, nút Hủy.
- Máy thuê luôn được trả (destroy), kể cả khi app hay máy người dùng chết giữa chừng.

**Không làm (v1)**
- Quét và gán mặt trên máy thuê (vẫn chạy trên máy người dùng, như §6.6).
- Server trung gian, tác giả trả tiền hộ, thanh toán trong app.
- Image Docker dựng sẵn (người dùng chọn cài lúc khởi động, xem mục 4).
- Máy cá nhân (không phải trung tâm dữ liệu) — để sau.

**Thất bại nếu** (dù chạy được)
- Máy thuê bị bỏ quên và tiếp tục tính tiền.
- API key lộ: xuất hiện trong log, trong renderer, trong file job gửi lên máy thuê, hay trong lỗi hiện ra màn hình.
- Người dùng bị trừ tiền mà không được báo giá và đồng ý trước.
- Video/ảnh còn nằm lại trên máy thuê sau khi xong.

## 3. Ràng buộc đã biết

- API vast.ai (REST, `https://console.vast.ai/api/v0`, header `Authorization: Bearer <key>`):
  - Tìm máy: search offers (bundles) theo bộ lọc.
  - Thuê: `PUT /asks/{offer_id}/` với `image`, `disk`, `runtype: "ssh_direct"`, `label`, `env`, `onstart`, `cancel_unavail`.
  - Gắn khóa SSH vào máy: `POST /instances/{id}/ssh` `{ssh_key}`.
  - Trả máy: `DELETE /instances/{id}/`.
  - Số dư: thông tin user (`credit`).
- Trong mỗi máy thuê có sẵn `CONTAINER_ID` và `CONTAINER_API_KEY` (key riêng của máy đó): máy **tự hủy chính nó** được bằng `vastai destroy instance $CONTAINER_ID`. Dùng cho hẹn giờ bảo vệ (mục 6.5) — giải quyết câu hỏi "tắt container khác hủy instance" mà §6.6 để ngỏ.
- `onnxruntime-gpu` dùng cho FaceFusion 3.9.2 (`cuda@12` → 1.24.4) build với CUDA 12.8: máy thuê phải có driver hỗ trợ CUDA ≥ 12.8 (§6.6 ghi 12.4 — sửa thành 12.8).
- Repo `github.com/tomnyson/deepfake_video` là public; FaceFusion cài từ `github.com/facefusion/facefusion` tag `3.9.2` (giống `cai_dat.sh`).
- Model FaceFusion tự tải khi chạy lần đầu (~1GB+).

## 4. Các cách đã cân nhắc

| | Cách | Được | Mất |
|---|---|---|---|
| A | Image Docker dựng sẵn (FaceFusion + model + engine) | Khởi động nhanh hơn vài phút | Tác giả cần tài khoản Docker Hub/GHCR + CI build mỗi lần đổi engine; image ~8GB vẫn phải kéo về |
| **B** | **Image CUDA có sẵn + script cài lúc khởi động** (clone repo app theo đúng phiên bản, clone FaceFusion 3.9.2, cài onnxruntime-gpu, tải model) | Không cần tài khoản/CI; luôn khớp phiên bản app | Mỗi lần thuê thêm ~5–8 phút cài (khoảng vài xu với GPU ~$0,3/giờ — ước tính, chưa đo) |
| C | Người dùng tự thuê trên web vast.ai rồi dán địa chỉ máy vào app | Ít code | Người dùng tự tắt máy → dễ quên, tốn tiền; khó với người không rành |

Người dùng chọn **B**.

*(Quyết định của Claude)* Gọi API vast.ai và SSH/SFTP từ **main process của Electron** (TypeScript, `fetch` + thư viện `ssh2`), thay vì module Python `engine/may_thue.py` dùng thư viện `vastai` như §6.6. Lý do: key chỉ nằm trong một tiến trình (main), không phải truyền sang Python; engine trên máy thuê vẫn là đúng `engine.cli doi` như ở máy người dùng.

## 5. Giao diện

**Cài đặt** (mục mới trong phần Nâng cao, hoặc màn Cài đặt riêng — người xây chọn):

```
Xử lý video bằng:  (•) Máy này   ( ) GPU thuê vast.ai
API key vast.ai:   [••••••••••••••••]  [Kiểm tra]   ✓ Số dư: $12.40
                   Lấy key ở đâu? (mở trang tài khoản vast.ai)
Giới hạn tiền mỗi lần chạy: [$5]
```

- Lần đầu chọn "GPU thuê": hiện lời báo quyền riêng tư (video và ảnh mặt sẽ được gửi tới máy thuê ở trung tâm dữ liệu, xóa khi xong) — đồng ý một lần, lưu trong cài đặt.
- Key sai / hết tiền: báo bằng lời dễ hiểu ngay khi bấm Kiểm tra.
- Renderer không bao giờ nhận lại key: chỉ biết "đã có key" và số dư.

**Bước chạy** (chế độ GPU thuê): bấm Chạy thử / Chạy cả video →
1. Hộp báo giá: loại GPU, giá $/giờ, ước tính tổng (cài đặt + chạy + truyền file), số dư hiện có. Nút [Thuê và chạy] / [Hủy]. Ước tính vượt giới hạn tiền thì không cho chạy.
2. Màn tiến độ có các bước: Đang thuê máy → Đang cài đặt trên máy thuê → Đang gửi video → Đang đổi mặt (lượt, %, còn lại) → Đang tải kết quả về → Đã trả máy. Luôn hiện "Đã tốn khoảng $x" và nút Hủy.
3. Kết quả hiện như chạy trên máy này.

*(Quyết định của Claude)* **Giới hạn tiền tính cho cả một lần thuê máy** (cài đặt + chạy thử + thời gian giữ + chạy cả). Chạy cả video trên máy đang giữ vẫn có hộp báo giá riêng: "Đã tốn $a + ước tính $b = $c / giới hạn $5".

*(Quyết định của Claude)* **Giữ máy sau chạy thử:** sau khi chạy thử xong, máy được giữ tối đa 15 phút để chạy cả video ngay không phải cài lại; màn kết quả hiện "Máy thuê còn giữ 14:32 — [Trả máy ngay]". Hết giờ hoặc bấm trả → destroy. Lý do: mỗi lần cài 5–8 phút; người dùng gần như luôn chạy thử rồi chạy cả. Chạy cả video xong thì trả máy ngay.

## 6. Luồng chạy (main process, module mới `app/src/main/may_thue/`)

1. **Tìm máy:** lọc `verified`, trung tâm dữ liệu, `reliability > 0.98`, `num_gpus = 1`, `gpu_ram >= 12GB`, CUDA ≥ 12.8, `disk_space >= 40GB`, băng thông mạng đủ; sắp theo giá. Lấy vài máy rẻ nhất để thử lần lượt.
2. **Báo giá → người dùng đồng ý.**
3. **Thuê:** `PUT /asks/{id}/` với image CUDA 12.8 có sẵn (người xây chọn image cụ thể, ưu tiên image của vast.ai thường được cache sẵn trên máy), `runtype: ssh_direct`, `label: doimat-<mã job>`, `cancel_unavail: true`, `disk` theo kích thước video × hệ số, `onstart` = script cài (mục 6.4) + hẹn giờ bảo vệ. Không khởi động được trong 10 phút → destroy, thử máy kế tiếp (tối đa 2 lần), rồi báo lỗi.
4. **Cài đặt trên máy thuê:** `onstart` chỉ khởi động hẹn giờ bảo vệ. App kết nối SSH rồi **gửi thư mục `engine/` đang chạy trong app + script cài** qua SFTP, chạy script: cài Python 3.12 (qua `uv`), clone FaceFusion 3.9.2 từ GitHub của FaceFusion, `install.py cuda@12`, làm nóng model; ghi `san_sang` hoặc `loi_cai` ra file trạng thái. App đọc file trạng thái qua SSH.
   - *(Quyết định của Claude, sau kiểm tra của người xây)* Gửi `engine/` từ app thay vì clone repo app theo tag: repo chưa có tag nào, bản dev/nhánh chưa push không có trên GitHub. Gửi từ app thì máy thuê luôn chạy đúng code của app, không phụ thuộc việc phát hành.
5. **Kết nối:** app tạo một cặp khóa SSH riêng (ed25519, lưu trong userData, chỉ đọc được bởi user) và gắn vào máy qua `POST /instances/{id}/ssh`. Chấp nhận host key lần đầu cho đúng máy đó.
6. **Gửi file** (SFTP, có tiến độ): video, ảnh mặt đã gán, `quet.json` (exemplars), file tham số job với đường dẫn đã đổi sang đường dẫn trên máy thuê. Không gửi key, không gửi cài đặt khác.
7. **Chạy:** `nohup python -m engine.cli doi --tham-so ... --log ... > su_kien.jsonl` (không dùng `--huy-qua-stdin`: dưới `nohup` stdin đã đóng = hủy ngay; hủy từ xa bằng SIGTERM, engine đã xử lý SIGTERM thành dọn tạm rồi thoát). App đọc `su_kien.jsonl` qua SSH và hiện tiến độ y như chạy trên máy này. Mất kết nối → nối lại, đọc tiếp; job trên máy thuê không dừng.
8. **Tải kết quả về** nơi người dùng chọn, kiểm tra kích thước/thời lượng, ghi `da_tai_ve` lên máy thuê, rồi `DELETE /instances/{id}/` (trừ trường hợp giữ máy sau chạy thử).
9. **Hủy** bất kỳ lúc nào: dừng job trên máy thuê (SIGTERM cho engine), rồi destroy. Mọi lỗi sau bước 3 đều đi qua `finally` → destroy.

**6.5 Chống tốn tiền**
- **Chạm giới hạn tiền khi đang chạy** (người dùng chọn): app hiện hộp "Đã tốn $5, còn khoảng N phút (~$y). Chạy tiếp hay dừng?". [Chạy tiếp] nới giới hạn cho lần thuê này thêm đúng phần ước tính còn lại (cập nhật hẹn giờ trên máy thuê qua SSH); [Dừng] → hủy và trả máy. Không trả lời trong 10 phút, hoặc app đóng → dừng và trả máy.
- Hẹn giờ bảo vệ chạy **trên máy thuê** (khởi động trong `onstart`), tự `vastai destroy instance $CONTAINER_ID` bằng `CONTAINER_API_KEY` khi: (a) job xong mà 30 phút chưa có `da_tai_ve`; (b) tiền đã tốn vượt 1,5 × giới hạn hiện hành (chặn cứng, phòng app không hỏi được); (c) đang giữ máy sau chạy thử mà hết 15 phút; (d) cài đặt lỗi. Vậy máy được trả kể cả khi máy người dùng tắt hay mất mạng.
- Mỗi lần mở app và mỗi 10 phút khi đang chạy: liệt kê máy có nhãn `doimat-`. Máy không gắn với job đang chạy → cảnh báo kèm nút **Trả máy**.
- Đóng app khi đang chạy trên máy thuê: hỏi "Đang chạy trên máy thuê. Đóng app sẽ hủy và trả máy (đã tốn khoảng $x). Đóng?" — [Ở lại] / [Hủy và đóng]. *(Quyết định của Claude, sau kiểm tra của người xây)* v1 không có "chạy tiếp, tải về lần mở sau": phải lưu trạng thái job, khóa SSH, hạn chót, và người dùng dễ mất tiền nếu mở lại sau 30 phút. Để sau.

## 7. Lưu key và dữ liệu

- Key lưu bằng `safeStorage` của Electron (keychain trên Mac, DPAPI trên Windows) trong userData; `safeStorage` không dùng được → không lưu, báo người dùng.
- Key chỉ dùng trong main process cho header HTTP; không vào log, không vào thông báo lỗi (che bằng `***`), không gửi lên máy thuê, không qua IPC về renderer.
- Thư mục job trên máy thuê bị xóa cùng máy khi destroy.

## 8. Lỗi và thông báo (thêm vào §7 của spec chính)

| Mã | Khi nào | Người dùng thấy |
|---|---|---|
| `VAST_KEY_SAI` | API trả 401 | "API key vast.ai không đúng. Kiểm tra lại trong Cài đặt." |
| `VAST_HET_TIEN` | số dư < ước tính | "Tài khoản vast.ai không đủ tiền (còn $x, cần khoảng $y)." |
| `VAST_KHONG_CO_MAY` | không có máy hợp lệ / thuê thất bại 3 lần | "Hiện không thuê được máy phù hợp. Thử lại sau ít phút." |
| `VAST_CAI_LOI` | script cài trên máy thuê lỗi | "Cài đặt trên máy thuê bị lỗi. Máy đã được trả." + Mở log |
| `VAST_MAT_KET_NOI` | không nối lại được quá 10 phút | "Mất kết nối với máy thuê. Máy sẽ tự trả sau 30 phút." |
| `VUOT_GIOI_HAN_TIEN` | ước tính vượt giới hạn (trước khi thuê), hoặc người dùng chọn Dừng / không trả lời khi chạm giới hạn | "Lần chạy này vượt giới hạn $5. Máy đã được trả. Tăng giới hạn trong Cài đặt nếu muốn." |

## 9. Kiểm thử

- Unit: lọc/sắp máy, ước tính tiền, đổi đường dẫn job, che key trong log/lỗi, máy trạng thái của một lần thuê (mọi nhánh lỗi đều destroy).
- Giả lập vast.ai: server HTTP giả + SSH giả (container/SSH server cục bộ) cho E2E toàn luồng, gồm hủy giữa chừng và mất kết nối.
- Thật (thủ công, tốn vài xu): một lần chạy thử 10 giây trên máy thuê rẻ nhất, xác nhận máy bị destroy và danh sách máy `doimat-` rỗng.

## 10. Để người xây quyết định

- Image CUDA cụ thể, bộ lọc băng thông, hệ số dung lượng đĩa.
- Bảng tốc độ ước tính theo loại GPU (ban đầu theo số đo FaceFusion công khai, sau cập nhật bằng số đo thực tế các lần chạy).
- Vị trí mục Cài đặt trong giao diện.
