import { Camera, CameraResultType, CameraSource } from '@capacitor/camera'
import { Capacitor } from '@capacitor/core'
import { prepareFoodImage, type PreparedImage } from './image'

export function isNativeCameraAvailable(): boolean {
  return Capacitor.isNativePlatform()
}

export async function takeNativeFoodPhoto(source: 'camera' | 'photos'): Promise<PreparedImage> {
  const photo = await Camera.getPhoto({
    source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
    resultType: CameraResultType.Uri,
    quality: 82,
    width: 1600,
    correctOrientation: true,
  })
  if (!photo.webPath) throw new Error('没有获得照片。')
  const blob = await fetch(photo.webPath).then((response) => response.blob())
  return prepareFoodImage(blob)
}
