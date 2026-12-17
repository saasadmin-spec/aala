import type { InterpretContext } from './context';
import type { ToolCall } from './tools';

/** K002: sağlayıcı soyutlaması. Model adı ve bölge koda gömülmez; çağıran verir (config). */
export interface InterpretInput {
  /** Metin girdisi (eval, yazılı yedek) veya ses; ikisinden biri. */
  text?: string;
  audio?: { mimeType: string; dataBase64: string };
  context: InterpretContext;
}

export interface InterpretResult {
  toolCalls: ToolCall[];
  /** Modelin düz metin yanıtı (araç çağırmadıysa). Üretimde bu yol `clarify`'a düşer. */
  text?: string;
  usage?: { inputTokens: number; outputTokens: number };
  latencyMs: number;
}

export interface AiProvider {
  interpret(input: InterpretInput): Promise<InterpretResult>;
}
