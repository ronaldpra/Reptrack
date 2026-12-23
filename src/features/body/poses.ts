import type { PhotoPose } from '@/types/models';

export const POSE_LABELS: Record<PhotoPose, string> = {
  front: 'Frente',
  side: 'Lado',
  back: 'Espalda',
  other: 'Otra',
};

/** Portrait framing keeps photos comparable side by side. */
export const PHOTO_ASPECT: [number, number] = [3, 4];
