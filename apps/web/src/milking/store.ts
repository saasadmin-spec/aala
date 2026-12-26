import type { ToolCall } from '@suru/ai';
import type { ISODate, MilkingSlot } from '@suru/domain';
import { idbStore } from '../data/idbStore';
import type { Collected } from './collect';

/**
 * Onaylanmamış sağım oturumu telefonda durur (uygulama kapansa da). Ses parçaları yorumlanınca,
 * oturum da kaydedilince ya da silinince kaldırılır.
 */
export interface MilkSession {
  /** `tenantId:userId`: kullanıcı başına tek açık oturum. */
  id: string;
  date: ISODate;
  milking: MilkingSlot;
  collected: Collected;
  transcripts: string[];
  toolCalls: ToolCall[];
}

export interface MilkClip {
  id: string;
  sessionId: string;
  clip: Blob;
  createdAt: number;
}

export const milkSessions = idbStore<MilkSession>('suru-milking', 'sessions');
export const milkClips = idbStore<MilkClip>('suru-milking-clips', 'clips');
