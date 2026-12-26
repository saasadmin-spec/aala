import type { PhotoCall } from '@suru/ai';
import { idbStore } from '../data/idbStore';

/** Modelin küpeden okuduğu; okunamadıysa `earTag` boş. */
export interface EarTagRead {
  earTag: string;
  lowConfidence: boolean;
  name?: string | undefined;
  toolCalls: PhotoCall[];
}

/**
 * Toplu kurulum ve çevrimdışı fotoğraf kuyruğu. Görsel ve ses yalnızca onaylanana, vazgeçilene
 * ya da silinene kadar telefonda durur.
 */
export interface QueuedPhoto {
  id: string;
  tenantId: string;
  userId: string;
  image: Blob;
  audio?: Blob | undefined;
  recordedOn: string;
  createdAt: number;
  read?: EarTagRead | undefined;
  /** Ana ekrandan çevrimdışı çekilen tek fotoğraf: türü bilinmez, küpe diye okunmaz. */
  single?: boolean | undefined;
}

export const photoQueue = idbStore<QueuedPhoto>('suru-photo', 'photos');
