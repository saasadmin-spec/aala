import { defineConfig } from 'vitest/config';

// Test dosyaları aynı emülatör verisini temizler; sırayla çalışmalı.
export default defineConfig({ test: { fileParallelism: false } });
