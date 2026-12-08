/** Giet engine va moi tien trinh con cua no (FaceFusion, ffmpeg). */
import { spawn } from 'child_process'

export function gietCay(pid: number, platform: NodeJS.Platform = process.platform): void {
  if (platform === 'win32') {
    spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).on(
      'error',
      () => {}
    )
    return
  }
  try {
    process.kill(-pid, 'SIGKILL') // engine duoc spawn detached -> la truong nhom tien trinh
  } catch (loi) {
    if ((loi as NodeJS.ErrnoException).code !== 'ESRCH') throw loi
  }
}
