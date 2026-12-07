import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  SUPPORTED_BOARDS,
  checkArduinoEnvironment,
  compileSketch,
  installLibrary,
} from './arduinoService.js';
import { generateEsp32Code } from './aiService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', async (_req, res) => {
  const arduino = await checkArduinoEnvironment();
  res.json({
    ok: true,
    arduino,
    envConfigured: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      openai: Boolean(process.env.OPENAI_API_KEY),
      custom: Boolean(process.env.CUSTOM_API_BASE_URL),
      defaultProvider: process.env.AI_PROVIDER || 'gemini',
    },
  });
});

app.get('/api/boards', (_req, res) => {
  res.json({ boards: SUPPORTED_BOARDS });
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    const { prompt, history, currentCode, boardName, fqbn, compileError, aiConfig } = req.body || {};
    if (!prompt && !compileError) {
      return res.status(400).json({ error: '請輸入需求或提供錯誤訊息。' });
    }
    const result = await generateEsp32Code({
      prompt: prompt || '請修復目前的編譯錯誤',
      history,
      currentCode,
      boardName,
      fqbn,
      compileError,
      aiConfig,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message || 'AI 生成失敗' });
  }
});

app.post('/api/compile', async (req, res) => {
  try {
    const { code, fqbn, libraries } = req.body || {};
    const result = await compileSketch({ code, fqbn, libraries });
    if (!result.success) {
      return res.status(400).json(result);
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message || '編譯伺服器錯誤' });
  }
});

app.post('/api/libraries/install', async (req, res) => {
  try {
    const { name } = req.body || {};
    const result = await installLibrary(name);
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Serve built frontend in production
const clientDist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`ESP32 Vibe Studio Server running on http://${HOST}:${PORT}`);
});
