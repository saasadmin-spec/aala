import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  AUDIO_TYPES,
  toPhotoAction,
  type PhotoAction,
  type PhotoCall,
  type PhotoKind,
  type PhotoRequest,
  type PhotoResponse,
} from '@suru/ai';
import type { ISODate } from '@suru/domain';
import { app } from '../firebase/client';
import { toBase64, toRequestAnimals, type HerdAnimal } from '../voice/interpret';

export interface PhotoCapture {
  image: Blob;
  recordedOn: ISODate;
  kind?: PhotoKind | undefined;
  /** Toplu kurulumda söylenen ad. */
  audio?: Blob | undefined;
  /** Kuyruktan okunan fotoğraf; kayıt ya da vazgeçme ile kuyruktan silinir. */
  queuedId?: string | undefined;
}

/** Fotoğrafı sunucuda okutur ve öneriye çevirir. Hiçbir şey yazmaz. */
export async function interpretCapture(
  tenantId: string,
  capture: PhotoCapture,
  animals: readonly HerdAnimal[],
): Promise<{ action: PhotoAction; toolCalls: PhotoCall[] }> {
  const call = httpsCallable<PhotoRequest, PhotoResponse>(
    getFunctions(app, 'europe-west1'),
    'interpretPhoto',
    { timeout: 45_000 },
  );
  const mimeType = capture.audio?.type.split(';')[0] as (typeof AUDIO_TYPES)[number] | undefined;
  const audio =
    capture.audio && mimeType && AUDIO_TYPES.includes(mimeType)
      ? { mimeType, dataBase64: await toBase64(capture.audio) }
      : undefined;
  const { data } = await call({
    tenantId,
    recordedOn: capture.recordedOn,
    image: { mimeType: 'image/jpeg', dataBase64: await toBase64(capture.image) },
    ...(capture.kind && { kind: capture.kind }),
    ...(audio && { audio }),
    animals: toRequestAnimals(animals),
  });
  const toolCalls = data.toolCalls as PhotoCall[];
  return { action: toPhotoAction(toolCalls, animals), toolCalls };
}
