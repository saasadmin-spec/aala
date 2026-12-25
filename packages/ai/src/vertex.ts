import { renderContext } from './context';
import type { AiProvider, InterpretInput, InterpretResult } from './provider';
import { TOOL_NAMES, functionDeclarations, type ToolCall, type ToolName } from './tools';

/** Model adı ve bölge koda gömülmez (CLAUDE.md): çağıran config/ortamdan verir. */
export interface VertexConfig {
  project: string;
  location: string;
  model: string;
  systemPrompt: string;
  /** Yalnızca ekran notu olan isteklerde sistem talimatına eklenir. */
  followUpPrompt?: string;
  /** OAuth erişim belirteci. Eval'de `gcloud auth print-access-token`; üretimde sunucu kimliği. */
  getToken: () => Promise<string>;
  temperature?: number;
  /** Tek istek için üst süre; aşılırsa hata. */
  timeoutMs?: number;
}

interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
}
interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  error?: { code: number; message: string };
}

const isTool = (n: string): n is ToolName => (TOOL_NAMES as string[]).includes(n);

export class VertexProvider implements AiProvider {
  constructor(private readonly cfg: VertexConfig) {}

  async interpret(input: InterpretInput): Promise<InterpretResult> {
    const { project, location, model } = this.cfg;
    const host =
      location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
    const url = `https://${host}/v1/projects/${project}/locations/${location}/publishers/google/models/${model}:generateContent`;

    const parts: GeminiPart[] & { inlineData?: unknown }[] = [];
    if (input.audio)
      parts.push({
        inlineData: { mimeType: input.audio.mimeType, data: input.audio.dataBase64 },
      } as never);
    parts.push({
      text: `${renderContext(input.context)}\n\nİfade: ${input.text ?? '(ses kaydı)'}`,
    });

    const body = {
      systemInstruction: {
        parts: [
          { text: this.cfg.systemPrompt },
          ...(input.context.notes?.length && this.cfg.followUpPrompt
            ? [{ text: this.cfg.followUpPrompt }]
            : []),
        ],
      },
      contents: [{ role: 'user', parts }],
      tools: [{ functionDeclarations: functionDeclarations() }],
      toolConfig: { functionCallingConfig: { mode: 'ANY' } },
      generationConfig: { temperature: this.cfg.temperature ?? 0 },
    };

    const started = Date.now();
    let lastErr = '';
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch(url, {
        method: 'POST',
        ...(this.cfg.timeoutMs && { signal: AbortSignal.timeout(this.cfg.timeoutMs) }),
        headers: {
          Authorization: `Bearer ${await this.cfg.getToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (res.status === 429 || res.status >= 500) {
        lastErr = `HTTP ${res.status}`;
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      const json = (await res.json()) as GeminiResponse;
      if (json.error) throw new Error(`Vertex ${json.error.code}: ${json.error.message}`);
      const respParts = json.candidates?.[0]?.content?.parts ?? [];
      const toolCalls: ToolCall[] = respParts.flatMap((p) =>
        p.functionCall && isTool(p.functionCall.name)
          ? [{ tool: p.functionCall.name, args: p.functionCall.args ?? {} }]
          : [],
      );
      const text = respParts.map((p) => p.text ?? '').join('');
      return {
        toolCalls,
        ...(text ? { text } : {}),
        usage: {
          inputTokens: json.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
        },
        latencyMs: Date.now() - started,
      };
    }
    throw new Error(`Vertex isteği başarısız: ${lastErr}`);
  }
}
