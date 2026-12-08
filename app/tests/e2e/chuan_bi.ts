/** Tao video mau (2 giay mau dac) va ban sao o duong dan co dau. */
import { execFileSync } from 'child_process'
import { copyFileSync, existsSync, mkdirSync } from 'fs'
import path from 'path'
import { THU_MUC_E2E, VIDEO_KQ_MAU, VIDEO_NGUON } from './chung'

export default function chuanBi(): void {
  mkdirSync(THU_MUC_E2E, { recursive: true })
  if (!existsSync(VIDEO_KQ_MAU)) {
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=0x2f6f5e:s=320x240:r=30',
      '-t',
      '2',
      '-pix_fmt',
      'yuv420p',
      VIDEO_KQ_MAU
    ])
  }
  mkdirSync(path.dirname(VIDEO_NGUON), { recursive: true })
  copyFileSync(VIDEO_KQ_MAU, VIDEO_NGUON)
}
