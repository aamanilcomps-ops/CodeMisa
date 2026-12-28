async function requestOpenAI(path, body) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    const error = new Error('OPENAI_API_KEY is not configured');
    error.status = 503;
    throw error;
  }

  let response;
  try {
    response = await fetch(`https://api.openai.com/v1/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(body)
    });
  } catch {
    const error = new Error('Could not connect to OpenAI');
    error.status = 502;
    throw error;
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error?.message || `OpenAI request failed (${response.status})`);
    error.status = response.status === 429 ? 503 : 502;
    throw error;
  }
  return result;
}

export async function generateOpenAICode(prompt) {
  const result = await requestOpenAI('chat/completions', {
    model: 'gpt-4o-mini',
    messages: [
      {role:'system', content:'You are MISA code generator. Generate clean, error-free, commented code. Return only code.'},
      {role:'user', content:prompt}
    ],
    temperature: 0.7
  });
  const code = result.choices?.[0]?.message?.content;
  if (typeof code !== 'string' || !code.trim()) {
    const error = new Error('OpenAI returned no code');
    error.status = 502;
    throw error;
  }
  return code.trim();
}

export async function generateOpenAIImage(prompt) {
  const result = await requestOpenAI('images/generations', {
    model:'dall-e-3',
    prompt
  });
  const url = result.data?.[0]?.url;
  if (typeof url !== 'string' || !url) {
    const error = new Error('OpenAI returned no image');
    error.status = 502;
    throw error;
  }
  return url;
}
