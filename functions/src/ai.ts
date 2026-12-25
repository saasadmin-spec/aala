import { VertexProvider } from '@suru/ai/vertex';
import type { AiProvider } from '@suru/ai';
import { applicationDefault } from 'firebase-admin/app';
import aiConfig from '../../config/ai.json';
import systemPrompt from '../../packages/ai/prompts/interpret.tr.md';
import followUpPrompt from '../../packages/ai/prompts/interpret-followup.tr.md';
import { emulatorProvider } from './fakeAi';

export const dailyLimit = aiConfig.dailyLimitPerTenant;

export function aiProvider(): AiProvider {
  if (process.env.FUNCTIONS_EMULATOR === 'true') return emulatorProvider;
  const credential = applicationDefault();
  return new VertexProvider({
    project: process.env.GCLOUD_PROJECT!,
    location: aiConfig.location,
    model: aiConfig.model,
    timeoutMs: aiConfig.timeoutMs,
    systemPrompt,
    followUpPrompt,
    getToken: async () => (await credential.getAccessToken()).access_token,
  });
}
