/**
 * 处理导出文件的下载
 * @param blob 文件Blob对象
 * @param fileName 文件名
 */
export const downloadFile = (blob: Blob, fileName: string): void => {
  // 创建一个临时的URL对象
  const url = window.URL.createObjectURL(blob)
  
  // 创建一个a标签
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  
  // 模拟点击下载
  document.body.appendChild(link)
  link.click()
  
  // 清理
  window.URL.revokeObjectURL(url)
  document.body.removeChild(link)
}

/**
 * 根据文件类型获取MIME类型
 * @param fileType 文件类型
 * @returns MIME类型
 */
export const getMimeType = (fileType: string): string => {
  const mimeTypes: Record<string, string> = {
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'dxf': 'application/dxf',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'pdf': 'application/pdf',
    'json': 'application/json',
    'txt': 'text/plain'
  }
  
  return mimeTypes[fileType] || 'application/octet-stream'
}