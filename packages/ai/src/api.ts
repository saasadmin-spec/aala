import { z } from 'zod';
import { ISODateSchema } from '@suru/domain';

/** İstemci ↔ `interpretVoice` işlevi sözleşmesi. */
export const AUDIO_TYPES = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/aac'] as const;
/** Yaklaşık 2 MB ses (30 sn kayıt bunun çok altındadır). */
export const AUDIO_MAX_BASE64 = 2_800_000;

export const InterpretRequestSchema = z
  .object({
    tenantId: z.string().regex(/^[\w-]{1,64}$/),
    /** Kaydın yapıldığı gün: "dün" buna göre çözülür (kuyrukta bekleyen kayıt). */
    recordedOn: ISODateSchema,
    audio: z
      .object({
        mimeType: z.enum(AUDIO_TYPES),
        dataBase64: z.string().min(1).max(AUDIO_MAX_BASE64),
      })
      .strict(),
    animals: z
      .array(
        z
          .object({
            shortTag: z.string().max(12),
            name: z.string().max(40).optional(),
            aliases: z.array(z.string().max(40)).max(10),
          })
          .strict(),
      )
      .max(600),
    /** Ekrandaki durum: açık onay kartı ya da az önce sorulan soru. */
    notes: z.array(z.string().max(300)).max(10).optional(),
  })
  .strict();
export type InterpretRequest = z.infer<typeof InterpretRequestSchema>;

export interface InterpretResponse {
  toolCalls: { tool: string; args: Record<string, unknown> }[];
  usage?: { inputTokens: number; outputTokens: number } | undefined;
  latencyMs: number;
}
