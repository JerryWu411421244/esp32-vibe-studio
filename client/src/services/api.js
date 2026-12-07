export async function fetchHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error('無法連線至後端伺服器');
  return res.json();
}

export async function fetchBoards() {
  const res = await fetch('/api/boards');
  if (!res.ok) throw new Error('無法取得開發板清單');
  return res.json();
}

export async function sendAiChat(payload) {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'AI 生成請求失敗');
  }
  return data;
}

export async function compileSketch(payload) {
  const res = await fetch('/api/compile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    const err = new Error(data.error || '編譯失敗');
    err.details = data;
    throw err;
  }
  return data;
}
