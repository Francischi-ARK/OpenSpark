const MAX_SOURCE_BYTES = 20 * 1024 * 1024
const MAX_EDGE = 1600
const JPEG_QUALITY = 0.82

export interface PreparedImage {
  dataUrl: string
  originalBytes: number
  uploadBytes: number
  width: number
  height: number
}

export async function prepareFoodImage(source: Blob): Promise<PreparedImage> {
  if (!source.type.startsWith('image/')) throw new Error('请选择图片文件。')
  if (source.size > MAX_SOURCE_BYTES) throw new Error('原图不能超过 20 MB。')

  const bitmap = await createImageBitmap(source)
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('当前设备无法处理图片。')
    context.drawImage(bitmap, 0, 0, width, height)
    const blob = await canvasToBlob(canvas)
    return {
      dataUrl: await blobToDataUrl(blob),
      originalBytes: source.size,
      uploadBytes: blob.size,
      width,
      height,
    }
  } finally {
    bitmap.close()
  }
}

export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',')
  return comma < 0 ? 0 : Math.ceil((dataUrl.length - comma - 1) * 0.75)
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('图片压缩失败。'))),
      'image/jpeg',
      JPEG_QUALITY,
    )
  })
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('无法读取图片。'))
    reader.readAsDataURL(blob)
  })
}
