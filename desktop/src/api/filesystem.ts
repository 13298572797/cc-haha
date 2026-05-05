import { api, getBaseUrl } from './client'

type DirEntry = {
  name: string
  path: string
  isDirectory: boolean
}

type BrowseResult = {
  currentPath: string
  parentPath: string
  entries: DirEntry[]
  query?: string
}

export type FileInfo = {
  exists: boolean
  path: string
  name: string
  size?: number
  mimeType?: string
}

export type SavedFile = {
  ok: boolean
  path: string
  name: string
  size?: number
  mimeType?: string
}

export type OpenedFile = {
  ok: boolean
  path: string
  name: string
}

function fileQuery(filePath: string, cwd?: string | null) {
  const q = new URLSearchParams({ path: filePath })
  if (cwd) q.set('cwd', cwd)
  return q
}

export const filesystemApi = {
  browse(path?: string, options?: { includeFiles?: boolean }) {
    const q = new URLSearchParams()
    if (path) q.set('path', path)
    if (options?.includeFiles) q.set('includeFiles', 'true')
    const qs = q.toString()
    return api.get<BrowseResult>(`/api/filesystem/browse${qs ? `?${qs}` : ''}`)
  },

  search(query: string, cwd?: string) {
    const q = new URLSearchParams({ search: query, maxResults: '200' })
    if (cwd) q.set('path', cwd)
    return api.get<BrowseResult>(`/api/filesystem/browse?${q}`)
  },

  fileInfo(filePath: string, cwd?: string | null) {
    return api.get<FileInfo>(`/api/filesystem/file-info?${fileQuery(filePath, cwd)}`)
  },

  fileUrl(filePath: string, cwd?: string | null) {
    return `${getBaseUrl()}/api/filesystem/file?${fileQuery(filePath, cwd)}`
  },

  saveCopy(filePath: string, targetPath: string, cwd?: string | null) {
    return api.post<SavedFile>('/api/filesystem/save-copy', { path: filePath, targetPath, cwd })
  },

  openFile(filePath: string, cwd?: string | null) {
    return api.post<OpenedFile>('/api/filesystem/open', { path: filePath, cwd })
  },
}
