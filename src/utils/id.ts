import { randomUUID } from 'expo-crypto';

/** Primary keys are UUID v4 strings so backups can be merged without collisions. */
export function newId(): string {
  return randomUUID();
}
