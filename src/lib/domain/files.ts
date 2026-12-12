// Files people add: what is accepted, where each is kept, and which must be
// cleared of sensitive data before they go up. Pure, so the browser and the
// server agree, and it is tested.

export const MAX_FILE = 50 * 1024 * 1024
export const ACCEPT: Record<string, string> = {
  'image/png': 'Image', 'image/jpeg': 'Image', 'image/webp': 'Image', 'image/gif': 'Image', 'application/pdf': 'PDF',
  'video/mp4': 'Video', 'video/webm': 'Video', 'video/quicktime': 'Video', 'text/plain': 'Text', 'text/csv': 'CSV',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PowerPoint'
}
/** Images can be marked up in the browser before upload; the rest needs someone to confirm. */
export const canRedact = (mime: string) => /^image\/(png|jpeg|webp)$/.test(mime)

export function checkFile (f: { name: string, size: number, type: string }): string | null {
  if (!ACCEPT[f.type]) return 'That type of file is not accepted. Use an image, PDF, video, Word, Excel, PowerPoint, text or CSV file.'
  if (f.size > MAX_FILE) return 'That file is larger than 50 MB.'
  if (!f.size) return 'That file is empty.'
  return null
}

/** A safe name to keep in storage, under the company's folder. */
export function storagePath (orgId: string, folder: string, name: string, id: string) {
  const clean = name.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+/, '').slice(-80) || 'file'
  return `${orgId}/${folder.replace(/[^\w/-]/g, '')}/${id}-${clean}`
}
export const inFolder = (path: string, orgId: string, folder: string) => path.startsWith(`${orgId}/${folder}/`) && !path.includes('..')
