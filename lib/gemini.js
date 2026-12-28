const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
const GEMINI_IMAGE_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent';

function getApiUrl(modelUrl) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const error = new Error('GEMINI_API_KEY is not configured');
    error.status = 503;
    throw error;
  }

  const url = new URL(modelUrl);
  url.searchParams.set('key', apiKey);
  return url;
}

async function generateContent(prompt, modelUrl, generationConfig) {
  const url = getApiUrl(modelUrl);
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({
        contents:[{parts:[{text:prompt}]}],
        ...(generationConfig ? {generationConfig} : {})
      })
    });
  } catch {
    const error = new Error('Could not connect to Gemini');
    error.status = 502;
    throw error;
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error?.message || `Gemini request failed (${response.status})`);
    error.status = response.status === 429 ? 503 : 502;
    throw error;
  }

  return result.candidates?.[0]?.content?.parts || [];
}

export async function askGemini(prompt) {
  const parts = await generateContent(prompt, GEMINI_URL);
  const reply = parts.map(part => part.text).filter(Boolean).join('');
  if (!reply?.trim()) {
    const error = new Error('Gemini returned no chat response');
    error.status = 502;
    throw error;
  }

  return reply.trim();
}

export async function generateGeminiCode(prompt) {
  const instruction = `You are MISA, a code generator. Return only complete, working code with no Markdown fences. Request: ${prompt}`;
  const parts = await generateContent(instruction, GEMINI_URL);
  const code = parts.map(part => part.text).filter(Boolean).join('');
  if (!code.trim()) {
    const error = new Error('Gemini returned no code');
    error.status = 502;
    throw error;
  }
  return code.trim();
}

export async function generateGeminiImage(prompt) {
  const parts = await generateContent(prompt, GEMINI_IMAGE_URL, {
    responseModalities: ['TEXT', 'IMAGE']
  });
  const image = parts.find(part => part.inlineData?.data && part.inlineData?.mimeType);
  if (!image) {
    const error = new Error('Gemini returned no image. Check that image generation is available for this API key.');
    error.status = 502;
    throw error;
  }
  return `data:${image.inlineData.mimeType};base64,${image.inlineData.data}`;
}
