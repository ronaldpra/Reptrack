import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { newId } from '@/utils/id';

/**
 * App-owned images live under the document directory. SQLite stores only the path
 * relative to it, because the absolute container path can change between app updates.
 */
export type ImageFolder = 'exercise-images' | 'progress-photos';

const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic']);

/** Copies a picked image into app storage and returns its relative path. */
export async function importImage(sourceUri: string, folder: ImageFolder): Promise<string> {
  const dir = new Directory(Paths.document, folder);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });

  const source = new File(sourceUri);
  const ext = source.extension.toLowerCase();
  const name = `${newId()}${ALLOWED_EXT.has(ext) ? ext : '.jpg'}`;
  await source.copy(new File(dir, name));
  return `${folder}/${name}`;
}

/** Absolute `file://` URI for a stored relative path. */
export function resolveAppImage(relativePath: string): string {
  return new File(Paths.document, relativePath).uri;
}

export function deleteAppImage(relativePath: string): void {
  try {
    const file = new File(Paths.document, relativePath);
    if (file.exists) file.delete();
  } catch (e) {
    console.warn('[RepTrack] Could not delete image', relativePath, e);
  }
}

/** Opens the gallery; returns the picked asset URI or null if cancelled. */
export async function pickImageFromLibrary(aspect?: [number, number]): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect,
    quality: 0.8,
  });
  if (result.canceled) return null;
  return result.assets[0]?.uri ?? null;
}

/** Opens the camera after asking for permission; null if cancelled or denied. */
export async function takePhotoWithCamera(aspect?: [number, number]): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Permiso de cámara denegado. Puedes activarlo en los ajustes del sistema.');
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: !!aspect,
    aspect,
    quality: 0.8,
  });
  if (result.canceled) return null;
  return result.assets[0]?.uri ?? null;
}
