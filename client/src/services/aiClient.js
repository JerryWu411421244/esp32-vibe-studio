const SYSTEM_PROMPT = `你是一位專精於 ESP32 與 MicroPython 的硬體與韌體開發專家，正在協助使用者針對特定 ESP32 實驗板以「Vibe-Coding」方式撰寫可直接執行的 MicroPython 程式。

請嚴格遵守以下規則：
1. 永遠回傳 **純 JSON 物件**（不要加多餘的前後說明文字），格式如下：
{
  "explanation": "用繁體中文簡潔說明程式功能、硬體腳位對應與修改重點",
  "wiring": ["紅燈 LED -> GPIO 18", "OLED -> SDA=21, SCL=22"],
  "detectedPins": [
    { "name": "元件名稱", "gpio": "數字", "mode": "輸出/輸入/I2C/ADC", "note": "備註" }
  ],
  "code": "完整、可直接執行的 MicroPython main.py 程式碼"
}
   - 注意：只有在「使用者上傳了板子/接線照片」且你從圖片中辨識出新的元件腳位時，才需要填寫 "detectedPins" 陣列（否則回傳空陣列 [] 即可）。
   - 如果使用者只是要求寫程式（沒有上傳照片），請嚴格依照提供給你的「目前板載元件腳位表」來撰寫程式。
2. "code" 必須是完整的 MicroPython 程式碼，僅使用 ESP32 MicroPython 標準內建函式庫（machine, time, network, socket, urequests, json, dht, neopixel, math, random 等）。若需驅動 SSD1306 I2C OLED，請直接在程式碼內包含精簡的 SSD1306_I2C 類別（避免 import 外部 ssd1306 導致 ImportError）。
3. 避免使用 ESP32 內部 Flash 腳位（GPIO 6 ~ GPIO 11），並留意 GPIO 34 ~ 39 為純輸入腳位（不可設為輸出、無內建上拉）。
4. 適當加入 print() 除錯訊息，方便使用者在序列埠監控視窗查看狀態。
5. 若使用者提供 MicroPython 錯誤（Traceback），請精準修正並回傳完整修正後的程式碼。`;

function parseAiResponse(rawText) {
  const trimmed = String(rawText || '').trim();
  const jsonFenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = jsonFenceMatch ? jsonFenceMatch[1].trim() : trimmed;

  try {
    const parsed = JSON.parse(candidate);
    if (parsed && (typeof parsed.code === 'string' || Array.isArray(parsed.detectedPins))) {
      return {
        explanation: parsed.explanation || '已完成處理。',
        wiring: Array.isArray(parsed.wiring) ? parsed.wiring : [],
        detectedPins: Array.isArray(parsed.detectedPins) ? parsed.detectedPins : [],
        code: typeof parsed.code === 'string' ? parsed.code : '',
      };
    }
  } catch {
    // Fallback: extract python code block
  }

  const pyMatch = trimmed.match(/```(?:python|py)?\s*([\s\S]*?)```/i);
  return {
    explanation: pyMatch ? trimmed.replace(pyMatch[0], '').trim() || '已生成程式碼。' : trimmed,
    wiring: [],
    detectedPins: [],
    code: pyMatch ? pyMatch[1].trim() : '',
  };
}

async function callGemini({ apiKey, model, userPrompt, history, imageBase64, imageMimeType }) {
  if (!apiKey) {
    throw new Error('請先點擊上方「🔑 API Key 設定」輸入你的 Gemini API Key。');
  }

  const userParts = [{ text: userPrompt }];
  if (imageBase64 && imageMimeType) {
    userParts.push({
      inlineData: {
        mimeType: imageMimeType,
        data: imageBase64,
      },
    });
  }

  const contents = [
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: userParts },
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
        temperature: 0.25,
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

async function callOpenAiCompatible({
  apiKey,
  model,
  baseUrl,
  userPrompt,
  history,
  imageBase64,
  imageMimeType,
}) {
  const cleanBase = (baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  if (!apiKey && cleanBase.includes('api.openai.com')) {
    throw new Error('請先點擊上方「🔑 API Key 設定」輸入你的 OpenAI API Key。');
  }

  const userContent =
    imageBase64 && imageMimeType
      ? [
          { type: 'text', text: userPrompt },
          {
            type: 'image_url',
            image_url: { url: `data:${imageMimeType};base64,${imageBase64}` },
          },
        ]
      : userPrompt;

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    })),
    { role: 'user', content: userContent },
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
      temperature: 0.25,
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
  boardName = 'Circus Pi ESP32 實驗板',
  boardPins = [],
  hardwareProbe = null,
  runtimeError = '',
  imageBase64 = null,
  imageMimeType = null,
  aiConfig = {},
}) {
  const provider = aiConfig.provider || 'gemini';

  const pinsText =
    Array.isArray(boardPins) && boardPins.length > 0
      ? boardPins.map((p) => `- ${p.name}: GPIO ${p.gpio} (${p.mode})${p.note ? ` — ${p.note}` : ''}`).join('\n')
      : '尚無預設腳位表';

  const probeText = hardwareProbe
    ? `USB 連線自動掃描結果：晶片=${hardwareProbe.machine || 'ESP32'}，I2C 裝置=${
        hardwareProbe.i2c?.length ? hardwareProbe.i2c.join(', ') : '無'
      }`
    : '';

  const contextParts = [
    `目標開發板：${boardName} (MicroPython)`,
    `目前板載元件腳位表：\n${pinsText}`,
    probeText,
    currentCode ? `目前的 main.py 程式碼：\n\`\`\`python\n${currentCode}\n\`\`\`` : '',
    runtimeError ? `ESP32 執行時發生以下錯誤，請協助修正：\n\`\`\`\n${runtimeError}\n\`\`\`` : '',
    imageBase64
      ? '使用者附上了一張板子／接線照片，請仔細辨識照片上的元件與 GPIO 標示，若有辨識出新腳位請填入 detectedPins，並依需求撰寫程式。'
      : '',
    `使用者需求：${prompt}`,
  ].filter(Boolean);

  const userPrompt = contextParts.join('\n\n');

  if (provider === 'gemini') {
    return callGemini({
      apiKey: aiConfig.apiKey,
      model: aiConfig.model || 'gemini-2.5-flash',
      userPrompt,
      history,
      imageBase64,
      imageMimeType,
    });
  }

  if (provider === 'openai') {
    return callOpenAiCompatible({
      apiKey: aiConfig.apiKey,
      model: aiConfig.model || 'gpt-4o-mini',
      baseUrl: 'https://api.openai.com/v1',
      userPrompt,
      history,
      imageBase64,
      imageMimeType,
    });
  }

  return callOpenAiCompatible({
    apiKey: aiConfig.apiKey || 'ollama',
    model: aiConfig.model || 'qwen2.5-coder:7b',
    baseUrl: aiConfig.baseUrl || 'http://localhost:11434/v1',
    userPrompt,
    history,
    imageBase64,
    imageMimeType,
  });
}
