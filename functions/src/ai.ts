import { VertexProvider } from '@suru/ai/vertex';
import type { AiProvider, PhotoReader } from '@suru/ai';
import { applicationDefault } from 'firebase-admin/app';
import aiConfig from '../../config/ai.json';
import systemPrompt from '../../packages/ai/prompts/interpret.tr.md';
import followUpPrompt from '../../packages/ai/prompts/interpret-followup.tr.md';
import photoPrompt from '../../packages/ai/prompts/photo.tr.md';
import { emulatorProvider } from './fakeAi';

export const dailyLimit = aiConfig.dailyLimitPerTenant;
export const dailyPhotoLimit = aiConfig.dailyPhotoLimitPerTenant;

export function aiProvider(): AiProvider & PhotoReader {
  if (process.env.FUNCTIONS_EMULATOR === 'true') return emulatorProvider;
  const credential = applicationDefault();
  return new VertexProvider({
    project: process.env.GCLOUD_PROJECT!,
    location: aiConfig.location,
    model: aiConfig.model,
    timeoutMs: aiConfig.timeoutMs,
    systemPrompt,
    followUpPrompt,
    photoPrompt,
    getToken: async () => (await credential.getAccessToken()).access_token,
  });
}
