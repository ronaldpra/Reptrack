import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { LATEST_SCHEMA_VERSION } from '@/database/migrations';
import type { Db } from '@/database/types';
import type { BackupFile, Hasher } from '@/features/backup/format';
import { validateBackup, type ValidationResult } from '@/features/backup/validate';
import {
  buildBackup,
  importBackup,
  type ImportIO,
  type ImportMode,
  type ImportReport,
} from '@/repositories/backup';
import { savePreferences, type Preferences } from '@/services/preferences';
import { usePreferences } from '@/stores/preferences';
import { toLocalDateKey } from '@/utils/dates';

import { deleteAppImage } from './images';

/**
 * Device side of backups: JSON file creation, sharing / saving to a user-chosen folder,
 * picking a file to import and photo file I/O. All local — nothing is uploaded unless the
 * user picks a cloud app in the share sheet.
 */

export const sha256: Hasher = (text) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);

function currentPreferences(): Record<string, unknown> {
  const { update: _update, ...prefs } = usePreferences.getState();
  return prefs;
}

async function readPhotoBase64(relativePath: string): Promise<string | null> {
  const file = new File(Paths.document, relativePath);
  return file.exists ? file.base64() : null;
}

const photoIO: ImportIO = {
  photoExists: (p) => new File(Paths.document, p).exists,
  writePhotoBase64: async (p, base64) => {
    const file = new File(Paths.document, p);
    const dir = file.parentDirectory;
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    await file.write(base64, { encoding: 'base64' });
  },
  deletePhoto: deleteAppImage,
};

export type ExportResult = { fileName: string; text: string; bytes: number };

export async function createBackup(db: Db, includePhotos: boolean): Promise<ExportResult> {
  const backup = await buildBackup(db, {
    schemaVersion: LATEST_SCHEMA_VERSION,
    hash: sha256,
    preferences: currentPreferences(),
    readPhotoBase64: includePhotos ? readPhotoBase64 : undefined,
  });
  const text = JSON.stringify(backup);
  return { fileName: `RepTrack-copia-${toLocalDateKey()}.json`, text, bytes: text.length };
}

/** Writes to the cache and opens the system share sheet (Files, Drive, email…). */
export async function shareBackup(result: ExportResult): Promise<void> {
  const file = new File(Paths.cache, result.fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(result.text);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Compartir no está disponible en este dispositivo.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Guardar copia de seguridad',
  });
}

/** Lets the user choose a folder on the device and saves the file there. */
export async function saveBackupToFolder(result: ExportResult): Promise<string> {
  const dir = await Directory.pickDirectoryAsync();
  const file = dir.createFile(result.fileName, 'application/json');
  await file.write(result.text);
  return file.uri;
}

export type PickedBackup = { name: string; validation: ValidationResult } | null;

export async function pickBackup(): Promise<PickedBackup> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  if (!asset) return null;
  const text = await new File(asset.uri).text();
  return {
    name: asset.name,
    validation: await validateBackup(text, sha256, LATEST_SCHEMA_VERSION),
  };
}

export async function restoreBackup(
  db: Db,
  file: BackupFile,
  mode: ImportMode,
): Promise<ImportReport> {
  const report = await importBackup(db, file, mode, photoIO);
  // Preferences travel only with a full replace; a merge keeps this device's settings.
  if (mode === 'replace' && file.data.preferences) {
    const merged = { ...currentPreferences(), ...file.data.preferences } as Preferences;
    usePreferences.setState(merged);
    await savePreferences(merged);
  }
  return report;
}
