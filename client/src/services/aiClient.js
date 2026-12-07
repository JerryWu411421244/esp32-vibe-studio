const SYSTEM_PROMPT = `你是一位專精於 ESP32 與 MicroPython 的硬體與韌體開發專家，正在協助使用者以「Vibe-Coding」方式撰寫可直接上傳至 ESP32 執行的 MicroPython 程式。

請嚴格遵守以下規則：
1. 永遠回傳 **純 JSON 物件**（不要加多餘的前後說明文字），格式如下：
{
  "explanation": "用繁體中文簡潔說明程式功能、邏輯與修改重點",
  "wiring": ["GPIO 2 -> LED 正極 (串聯 220Ω 電阻)", "GND -> LED 負極"],
  "code": "完整、可直接執行的 MicroPython main.py 程式碼"
}
2. "code" 必須是完整的 MicroPython 程式碼，僅使用 ESP32 MicroPython 標準內建函式庫（例如 machine, time, network, socket, urequests, json, dht, neopixel, math, random 等），避免依賴需要額外 pip/mip 安裝的冷門第三方套件（若需驅動如 SSD1306 OLED 或 HC-SR04，請直接把精簡驅動邏輯寫在程式內或使用內建 machine.I2C / machine.time_pulse_us）。
3. 避免使用 ESP32 內部 Flash 腳位（GPIO 6 ~ GPIO 11），並留意僅供輸入的腳位（GPIO 34 ~ 39 不可設為輸出且無內建上拉電阻）。
4. 適當加入 print() 除錯訊息，方便使用者在序列埠監控視窗查看狀態。
5. 如果使用者提供了 MicroPython 執行錯誤（Traceback），請精準修正錯誤並回傳完整修正後的程式碼。`;

function parseAiResponse(rawText) {
  const trimmed = String(rawText || '').trim();
  const jsonFenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = jsonFenceMatch ? jsonFenceMatch[1].trim() : trimmed;

  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed.code === 'string') {
      return {
        explanation: parsed.explanation || '已完成 MicroPython 程式碼生成。',
        wiring: Array.isArray(parsed.wiring) ? parsed.wiring : [],
        code: parsed.code,
      };
    }
  } catch {
    // Fallback: extract python code block
  }

  const pyMatch = trimmed.match(/```(?:python|py)?\s*([\s\S]*?)```/i);
  return {
    explanation: pyMatch ? trimmed.replace(pyMatch[0], '').trim() || '已生成程式碼。' : trimmed,
    wiring: [],
    code: pyMatch ? pyMatch[1].trim() : '',
  };
}

async function callGemini({ apiKey, model, userPrompt, history }) {
  if (!apiKey) {
    throw new Error('請先點擊右上角「設定」輸入你的 Gemini API Key。');
  }

  const contents = [
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: userPrompt }] },
  ];

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model || 'gemini-2.5-flash'
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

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
  const cleanBase = (baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  if (!apiKey && cleanBase.includes('api.openai.com')) {
    throw new Error('請先點擊右上角「設定」輸入你的 OpenAI API Key。');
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

  const res = await fetch(`${cleanBase}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: model || 'gpt-4o-mini',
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

export async function generateMicroPythonCode({
  prompt,
  history = [],
  currentCode = '',
  boardName = 'ESP32',
  pinoutHint = '',
  runtimeError = '',
  aiConfig = {},
}) {
  const provider = aiConfig.provider || 'gemini';

  const contextParts = [
    `目標開發板：${boardName} (MicroPython)`,
    pinoutHint ? `開發板硬體腳位備註：${pinoutHint}` : '',
    currentCode ? `目前的 main.py 程式碼：\n\`\`\`python\n${currentCode}\n\`\`\`` : '目前尚無程式碼。',
  ].filter(Boolean);

  if (runtimeError) {
    contextParts.push(`ESP32 執行時發生以下錯誤，請協助修正：\n\`\`\`\n${runtimeError}\n\`\`\``);
  }

  contextParts.push(`使用者需求：${prompt}`);
  const userPrompt = contextParts.join('\n\n');

  if (provider === 'gemini') {
    return callGemini({
      apiKey: aiConfig.apiKey,
      model: aiConfig.model || 'gemini-2.5-flash',
      userPrompt,
      history,
    });
  }

  if (provider === 'openai') {
    return callOpenAiCompatible({
      apiKey: aiConfig.apiKey,
      model: aiConfig.model || 'gpt-4o-mini',
      baseUrl: 'https://api.openai.com/v1',
      userPrompt,
      history,
    });
  }

  return callOpenAiCompatible({
    apiKey: aiConfig.apiKey || 'ollama',
    model: aiConfig.model || 'qwen2.5-coder:7b',
    baseUrl: aiConfig.baseUrl || 'http://localhost:11434/v1',
    userPrompt,
    history,
  });
}
