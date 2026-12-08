// Optional server-side AI endpoint for NUTRICARE voice assistant.
// Set OPENAI_API_KEY in your deployment environment (never in frontend).
// If no key is configured, returns { answer: null } and the client uses local guidance.

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    res.status(200).json({ answer: null, reason: 'not_configured' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const message = String(body.message || '').slice(0, 1000);
    const language = String(body.language || 'en');
    const context = String(body.context || '').slice(0, 2000);

    if (!message) {
      res.status(400).json({ error: 'Missing message' });
      return;
    }

    const system = [
      'You are NUTRICARE, a health-awareness assistant inside a nutrition website.',
      'Give general health and nutrition awareness only. Do not diagnose. Do not prescribe medicines or treatments.',
      'If symptoms sound severe or urgent, advise contacting a qualified doctor or emergency services.',
      'Keep answers short, clear, and easy to understand.',
      `Reply in the user's selected language code: ${language}.`,
      'Use the provided app context when relevant.',
    ].join(' ');

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.4,
        max_tokens: 300,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: `Context:\n${context}\n\nUser message:\n${message}` },
        ],
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      res.status(200).json({ answer: null, reason: 'upstream_error', detail: text.slice(0, 200) });
      return;
    }

    const data = await response.json();
    const answer = data?.choices?.[0]?.message?.content?.trim() || null;
    res.status(200).json({ answer });
  } catch (error) {
    res.status(200).json({ answer: null, reason: 'error' });
  }
}
