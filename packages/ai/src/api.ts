import { z } from 'zod';
import { ISODateSchema } from '@suru/domain';
import { PHOTO_KINDS } from './photo/tools';

/** İstemci ↔ `interpretVoice` işlevi sözleşmesi. */
export const AUDIO_TYPES = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/aac'] as const;
/** Yaklaşık 2 MB ses (30 sn kayıt bunun çok altındadır). */
export const AUDIO_MAX_BASE64 = 2_800_000;

const AnimalsSchema = z
  .array(
    z
      .object({
        shortTag: z.string().max(12),
        name: z.string().max(40).optional(),
        aliases: z.array(z.string().max(40)).max(10),
      })
      .strict(),
  )
  .max(600);

const audioShape = z
  .object({
    mimeType: z.enum(AUDIO_TYPES),
    dataBase64: z.string().min(1).max(AUDIO_MAX_BASE64),
  })
  .strict();

export const InterpretRequestSchema = z
  .object({
    tenantId: z.string().regex(/^[\w-]{1,64}$/),
    /** Kaydın yapıldığı gün: "dün" buna göre çözülür (kuyrukta bekleyen kayıt). */
    recordedOn: ISODateSchema,
    audio: audioShape,
    animals: AnimalsSchema,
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

/** İstemci ↔ `interpretPhoto`. İstemci uzun kenarı 1600 px'e küçültür (docs/04). */
export const IMAGE_TYPES = ['image/jpeg', 'image/webp'] as const;
/** Yaklaşık 1,5 MB görsel. */
export const IMAGE_MAX_BASE64 = 2_000_000;

export const PhotoRequestSchema = z
  .object({
    tenantId: z.string().regex(/^[\w-]{1,64}$/),
    recordedOn: ISODateSchema,
    image: z
      .object({
        mimeType: z.enum(IMAGE_TYPES),
        dataBase64: z.string().min(1).max(IMAGE_MAX_BASE64),
      })
      .strict(),
    audio: audioShape.optional(),
    kind: z.enum(PHOTO_KINDS).optional(),
    animals: AnimalsSchema,
  })
  .strict();
export type PhotoRequest = z.infer<typeof PhotoRequestSchema>;

export interface PhotoResponse {
  toolCalls: { tool: string; args: Record<string, unknown> }[];
  usage?: { inputTokens: number; outputTokens: number } | undefined;
  latencyMs: number;
}
