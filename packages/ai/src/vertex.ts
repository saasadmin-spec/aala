import { renderContext } from './context';
import { PHOTO_TOOL_NAMES, PHOTO_TOOLS, photoDeclarations, type PhotoCall } from './photo/tools';
import type {
  AiProvider,
  InterpretInput,
  InterpretResult,
  PhotoInput,
  PhotoReader,
  PhotoResult,
} from './provider';
import {
  TOOL_NAMES,
  functionDeclarations,
  type FunctionDeclaration,
  type ToolCall,
  type ToolName,
} from './tools';

/** Model adı ve bölge koda gömülmez (CLAUDE.md): çağıran config/ortamdan verir. */
export interface VertexConfig {
  project: string;
  location: string;
  model: string;
  systemPrompt: string;
  /** Yalnızca ekran notu olan isteklerde sistem talimatına eklenir. */
  followUpPrompt?: string;
  /** Fotoğraf okuma sistem talimatı. */
  photoPrompt?: string;
  /** OAuth erişim belirteci. Eval'de `gcloud auth print-access-token`; üretimde sunucu kimliği. */
  getToken: () => Promise<string>;
  temperature?: number;
  /** Tek istek için üst süre; aşılırsa hata. */
  timeoutMs?: number;
}

interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
  inlineData?: { mimeType: string; data: string };
}
interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  error?: { code: number; message: string };
}

const isTool = (n: string): n is ToolName => (TOOL_NAMES as string[]).includes(n);

const inline = (file: { mimeType: string; dataBase64: string }): GeminiPart => ({
  inlineData: { mimeType: file.mimeType, data: file.dataBase64 },
});

export class VertexProvider implements AiProvider, PhotoReader {
  constructor(private readonly cfg: VertexConfig) {}

  async interpret(input: InterpretInput): Promise<InterpretResult> {
    const parts: GeminiPart[] = [];
    if (input.audio) parts.push(inline(input.audio));
    parts.push({
      text: `${renderContext(input.context)}\n\nİfade: ${input.text ?? '(ses kaydı)'}`,
    });
    const system = [
      this.cfg.systemPrompt,
      ...(input.context.notes?.length && this.cfg.followUpPrompt ? [this.cfg.followUpPrompt] : []),
    ];
    const res = await this.generate(system, parts, functionDeclarations());
    const toolCalls: ToolCall[] = res.calls.flatMap((c) =>
      isTool(c.name) ? [{ tool: c.name, args: c.args }] : [],
    );
    return {
      toolCalls,
      ...(res.text ? { text: res.text } : {}),
      usage: res.usage,
      latencyMs: res.latencyMs,
    };
  }

  async readPhoto(input: PhotoInput): Promise<PhotoResult> {
    if (!this.cfg.photoPrompt) throw new Error('Fotoğraf talimatı tanımlı değil');
    const parts: GeminiPart[] = [inline(input.image)];
    if (input.audio) parts.push(inline(input.audio));
    parts.push({ text: renderContext(input.context) });
    const res = await this.generate(
      [this.cfg.photoPrompt],
      parts,
      photoDeclarations(),
      input.kind && [PHOTO_TOOLS[input.kind]],
    );
    const toolCalls: PhotoCall[] = res.calls.flatMap((c) =>
      (PHOTO_TOOL_NAMES as string[]).includes(c.name)
        ? [{ tool: c.name, args: c.args } as PhotoCall]
        : [],
    );
    return { toolCalls, usage: res.usage, latencyMs: res.latencyMs };
  }

  private async generate(
    system: readonly string[],
    parts: GeminiPart[],
    declarations: FunctionDeclaration[],
    allowed?: string[],
  ) {
    const { project, location, model } = this.cfg;
    const host =
      location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
    const url = `https://${host}/v1/projects/${project}/locations/${location}/publishers/google/models/${model}:generateContent`;
    const body = {
      systemInstruction: { parts: system.map((text) => ({ text })) },
      contents: [{ role: 'user', parts }],
      tools: [{ functionDeclarations: declarations }],
      toolConfig: {
        functionCallingConfig: {
          mode: 'ANY',
          ...(allowed && { allowedFunctionNames: allowed }),
        },
      },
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
      return {
        calls: respParts.flatMap((p) =>
          p.functionCall ? [{ name: p.functionCall.name, args: p.functionCall.args ?? {} }] : [],
        ),
        text: respParts.map((p) => p.text ?? '').join(''),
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
