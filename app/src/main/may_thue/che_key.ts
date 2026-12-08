/** Che API key trong moi chuoi truoc khi ra log, loi hay IPC. */
export function cheKey(chu: string, key: string | null): string {
  if (!key) return chu
  return chu.split(key).join('***')
}
