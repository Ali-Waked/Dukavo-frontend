export type ImportFileIssue = 'empty' | 'unsupported' | 'too-large'

export function fileExtension(filename: string): string {
  const normalized = filename.trim().toLowerCase()
  const dot = normalized.lastIndexOf('.')
  return dot >= 0 && dot < normalized.length - 1 ? normalized.slice(dot + 1) : ''
}

/**
 * Client-side guard only. The server repeats every check on upload.
 */
export function validateImportFile(
  file: Pick<File, 'name' | 'size'>,
  formats: readonly string[],
  maxBytes: number,
): ImportFileIssue | null {
  if (file.size <= 0) {
    return 'empty'
  }

  const allowed = formats.map((format) => format.toLowerCase())
  if (!allowed.includes(fileExtension(file.name))) {
    return 'unsupported'
  }

  if (maxBytes > 0 && file.size > maxBytes) {
    return 'too-large'
  }

  return null
}

export function validateImportArchive(file: Pick<File, 'name' | 'size'>, maxBytes: number): ImportFileIssue | null {
  if (file.size <= 0) {
    return 'empty'
  }
  if (fileExtension(file.name) !== 'zip') {
    return 'unsupported'
  }
  if (maxBytes > 0 && file.size > maxBytes) {
    return 'too-large'
  }

  return null
}

export function formatFileSize(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let index = 0
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index++
  }
  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`
}
