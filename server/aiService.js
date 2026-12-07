const SYSTEM_PROMPT = `你是一位專精於 ESP32 與 Arduino C++ 的硬體與韌體開發專家，正在協助使用者以「Vibe-Coding」方式撰寫可立即編譯與燒錄的 ESP32 程式。

請嚴格遵守以下規則：
1. 永遠回傳 **純 JSON 物件**（不要加多餘的前後說明文字，也不要把整個 JSON 包在無法解析的文字裡），格式如下：
{
  "explanation": "用繁體中文簡潔說明程式功能、邏輯與修改重點",
  "wiring": ["GPIO 2 -> LED 正極 (串聯 220Ω 電阻)", "GND -> LED 負極"],
  "libraries": ["所需的 Arduino Library Manager 函式庫名稱（若只用內建庫則回傳空陣列 []）"],
  "code": "完整、可直接編譯的 Arduino .ino 程式碼"
}
2. "code" 必須是完整的 .ino 檔案（包含 #include、setup()、loop()），不可只寫片段或省略程式碼。
3. 若需要序列埠輸出除錯訊息，請使用 Serial.begin(115200);。
4. 避免使用 ESP32 的內部 Flash 腳位（GPIO 6 ~ GPIO 11），並留意輸入專用腳位（GPIO 34 ~ 39 僅能輸入、無內建上拉電阻）。
5. 如果使用者提供了編譯錯誤訊息，請精準修正該錯誤並回傳完整修正後的程式碼。`;

function resolveProviderConfig(aiConfig = {}) {
  const provider = aiConfig.provider || process.env.AI_PROVIDER || 'gemini';

  if (provider === 'gemini') {
    return {
      provider: 'gemini',
      apiKey: aiConfig.apiKey || process.env.GEMINI_API_KEY || '',
      model: aiConfig.model || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    };
  }

  if (provider === 'openai') {
    return {
      provider: 'openai',
      apiKey: aiConfig.apiKey || process.env.OPENAI_API_KEY || '',
      model: aiConfig.model || process.env.OPENAI_MODEL || 'gpt-4o-mini',
      baseUrl: 'https://api.openai.com/v1',
    };
  }

  return {
    provider: 'custom',
    apiKey: aiConfig.apiKey || process.env.CUSTOM_API_KEY || 'ollama',
    model: aiConfig.model || process.env.CUSTOM_MODEL || 'qwen2.5-coder:7b',
    baseUrl: (aiConfig.baseUrl || process.env.CUSTOM_API_BASE_URL || 'http://localhost:11434/v1').replace(/\/$/, ''),
  };
}

function parseAiResponse(rawText) {
  const trimmed = String(rawText || '').trim();

  // Try direct JSON parse or extract ```json ... ```
  const jsonFenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = jsonFenceMatch ? jsonFenceMatch[1].trim() : trimmed;

  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed.code === 'string') {
      return {
        explanation: parsed.explanation || '已完成程式碼生成。',
        wiring: Array.isArray(parsed.wiring) ? parsed.wiring : [],
        libraries: Array.isArray(parsed.libraries) ? parsed.libraries : [],
        code: parsed.code,
      };
    }
  } catch {
    // Fallback: extract C/C++ code block if JSON failed
  }

  const cppMatch = trimmed.match(/```(?:cpp|c\+\+|ino|arduino)?\s*([\s\S]*?)```/i);
  return {
    explanation: cppMatch ? trimmed.replace(cppMatch[0], '').trim() || '已生成程式碼。' : trimmed,
    wiring: [],
    libraries: [],
    code: cppMatch ? cppMatch[1].trim() : '',
  };
}

async function callGemini({ apiKey, model, userPrompt, history }) {
  if (!apiKey) {
    throw new Error('尚未設定 Gemini API Key，請在右上角「設定」輸入或於 .env 設定 GEMINI_API_KEY。');
  }

  const contents = [
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: userPrompt }] },
  ];

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `Gemini API 錯誤 (${res.status})`);
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return parseAiResponse(text);
}

async function callOpenAiCompatible({ apiKey, model, baseUrl, userPrompt, history }) {
  if (!apiKey && baseUrl.includes('api.openai.com')) {
    throw new Error('尚未設定 OpenAI API Key，請在右上角「設定」輸入或於 .env 設定 OPENAI_API_KEY。');
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    })),
    { role: 'user', content: userPrompt },
  ];

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `API 錯誤 (${res.status})`);
  }

  const text = data.choices?.[0]?.message?.content || '';
  return parseAiResponse(text);
}

export async function generateEsp32Code({
  prompt,
  history = [],
  currentCode = '',
  boardName = 'ESP32 Dev Module',
  fqbn = 'esp32:esp32:esp32',
  compileError = '',
  aiConfig = {},
}) {
  const cfg = resolveProviderConfig(aiConfig);

  const contextParts = [
    `目標開發板：${boardName} (FQBN: ${fqbn})`,
    currentCode ? `目前的程式碼：\n\`\`\`cpp\n${currentCode}\n\`\`\`` : '目前尚無程式碼。',
  ];

  if (compileError) {
    contextParts.push(`編譯時發生以下錯誤，請協助修正：\n\`\`\`\n${compileError}\n\`\`\``);
  }

  contextParts.push(`使用者需求：${prompt}`);
  const userPrompt = contextParts.join('\n\n');

  if (cfg.provider === 'gemini') {
    return callGemini({ ...cfg, userPrompt, history });
  }
  return callOpenAiCompatible({ ...cfg, userPrompt, history });
}
