import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  AUDIO_TYPES,
  isEquipmentEvent,
  toActions,
  type KnownEquipment,
  type InterpretRequest,
  type InterpretResponse,
  type ToolCall,
  type VoiceAction,
} from '@suru/ai';
import type { ISODate } from '@suru/domain';
import { app } from '../firebase/client';

export interface HerdAnimal {
  id: string;
  tag?: string | undefined;
  name?: string | undefined;
  aliases?: readonly string[] | undefined;
}

export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Modele giden kısa hayvan listesi. */
export const toRequestAnimals = (animals: readonly HerdAnimal[]) =>
  animals.map((a) => ({
    shortTag: a.tag ?? '',
    ...(a.name && { name: a.name }),
    aliases: [...(a.aliases ?? [])].slice(0, 10),
  }));

/** Sesi sunucuda yorumlatır ve öneriye çevirir. Hiçbir şey yazmaz. */
export async function interpretClip(
  tenantId: string,
  clip: Blob,
  animals: readonly HerdAnimal[],
  recordedOn: ISODate,
  notes: readonly string[] = [],
  /** Yalnızca ekipman kaydı çıktığında okunur; sese gönderilmez. */
  loadEquipment: () => Promise<KnownEquipment[]> = () => Promise.resolve([]),
): Promise<{ actions: VoiceAction[]; toolCalls: ToolCall[] }> {
  const mimeType = clip.type.split(';')[0] as (typeof AUDIO_TYPES)[number];
  if (!AUDIO_TYPES.includes(mimeType)) throw new Error(`Ses biçimi desteklenmiyor: ${clip.type}`);
  // Emulator bağlantısı auth servisinde yapılır (aynı örnek).
  const call = httpsCallable<InterpretRequest, InterpretResponse>(
    getFunctions(app, 'europe-west1'),
    'interpretVoice',
    { timeout: 45_000 },
  );
  const { data } = await call({
    tenantId,
    recordedOn,
    audio: { mimeType, dataBase64: await toBase64(clip) },
    animals: toRequestAnimals(animals),
    ...(notes.length > 0 && { notes: notes.map((n) => n.slice(0, 300)).slice(0, 10) }),
  });
  const toolCalls = data.toolCalls as ToolCall[];
  const needed = toolCalls.some(
    (c) =>
      c.tool === 'record_events' &&
      (c.args.events as { type?: string }[] | undefined)?.some((e) =>
        isEquipmentEvent(e.type ?? ''),
      ),
  );
  const equipment = needed ? await loadEquipment() : [];
  return { actions: toActions(toolCalls, animals, recordedOn, equipment), toolCalls };
}
