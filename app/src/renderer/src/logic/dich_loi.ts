/** Ma loi cua engine/app -> loi de hieu kem cach xu ly. */
export interface LoiDeHieu {
  tieuDe: string
  cachXuLy: string
}

const BANG: Record<string, LoiDeHieu> = {
  KHONG_THAY_MAT_NGUON: {
    tieuDe: 'Không thấy khuôn mặt trong ảnh',
    cachXuLy: 'Chọn ảnh chụp rõ mặt, nhìn thẳng.'
  },
  NHIEU_MAT_NGUON: {
    tieuDe: 'Ảnh có nhiều khuôn mặt',
    cachXuLy: 'Chọn ảnh chỉ có một người, hoặc cắt ảnh lại.'
  },
  VIDEO_KHONG_DOC_DUOC: {
    tieuDe: 'Không đọc được video',
    cachXuLy: 'Thử video khác hoặc đổi sang MP4.'
  },
  KHONG_GHI_DUOC_KET_QUA: {
    tieuDe: 'Không ghi được file kết quả',
    cachXuLy:
      'Đóng file cũ đang mở trong trình phát rồi thử lại; bản đã làm vẫn ở file .dang_ghi.mp4.'
  },
  FACEFUSION_LOI: {
    tieuDe: 'Bộ đổi mặt gặp lỗi',
    cachXuLy: 'Thử giảm số luồng hoặc chọn GPU "cpu" trong Nâng cao; xem log để biết chi tiết.'
  },
  CHUA_CAI_DAT: {
    tieuDe: 'Chưa cài bộ xử lý',
    cachXuLy: 'Chạy cai_dat (bản cài tự động có ở phiên bản sau).'
  },
  THIEU_FFMPEG: { tieuDe: 'Thiếu ffmpeg', cachXuLy: 'Cài ffmpeg rồi mở lại app.' },
  THAM_SO_SAI: { tieuDe: 'Thiết lập không hợp lệ', cachXuLy: 'Xem chi tiết bên dưới.' },
  DA_HUY: { tieuDe: 'Đã hủy', cachXuLy: '' },
  ENGINE_KHONG_CHAY: { tieuDe: 'Không chạy được bộ xử lý', cachXuLy: 'Kiểm tra cài đặt; xem log.' },
  LOI_KHONG_RO: { tieuDe: 'Có lỗi không mong muốn', cachXuLy: 'Xem log và gửi cho người hỗ trợ.' },
  VAST_KEY_SAI: {
    tieuDe: 'API key vast.ai không đúng.',
    cachXuLy: 'Kiểm tra lại trong Cài đặt.'
  },
  VAST_HET_TIEN: {
    tieuDe: 'Tài khoản vast.ai không đủ tiền.',
    cachXuLy: 'Nạp thêm tiền ở trang vast.ai rồi thử lại.'
  },
  VAST_KHONG_CO_MAY: {
    tieuDe: 'Hiện không thuê được máy phù hợp.',
    cachXuLy: 'Thử lại sau ít phút.'
  },
  VAST_CAI_LOI: {
    tieuDe: 'Cài đặt trên máy thuê bị lỗi. Máy đã được trả.',
    cachXuLy: 'Mở log để xem chi tiết.'
  },
  VAST_MAT_KET_NOI: {
    tieuDe: 'Mất kết nối mạng với vast.ai. App đã trả máy nếu đang thuê.',
    cachXuLy: 'Kiểm tra mạng rồi thử lại. Nếu app báo còn máy thuê chưa trả, bấm "Trả máy".'
  },
  VUOT_GIOI_HAN_TIEN: {
    tieuDe: 'Lần chạy này vượt giới hạn tiền. Máy đã được trả.',
    cachXuLy: 'Tăng giới hạn trong Cài đặt nếu muốn.'
  },
  KHONG_LUU_DUOC_KEY: {
    tieuDe: 'Máy này không lưu được key an toàn.',
    cachXuLy: 'Key chưa được lưu. Chạy bằng máy này thay vì GPU thuê.'
  },
  VAST_LOI_API: { tieuDe: 'vast.ai báo lỗi.', cachXuLy: 'Thử lại sau ít phút; xem log.' },
  DANG_CHAY: { tieuDe: 'Đang chạy trên máy thuê.', cachXuLy: 'Chờ lần chạy hiện tại xong.' }
}

export function dichLoi(ma: string): LoiDeHieu {
  return BANG[ma] ?? BANG.LOI_KHONG_RO
}
