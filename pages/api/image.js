import {generateGeminiImage} from '../../lib/gemini.js';
import {generateOpenAIImage} from '../../lib/openai.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({error:'POST only'});
  }

  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) return res.status(400).json({error:'prompt required'});

  let openAiError;
  if (process.env.OPENAI_API_KEY?.trim()) {
    try {
      const url = await generateOpenAIImage(prompt);
      return res.status(200).json({url, provider:'openai'});
    } catch (error) {
      openAiError = error;
    }
  }

  try {
    const url = await generateGeminiImage(prompt);
    return res.status(200).json({url, provider:'gemini'});
  } catch (error) {
    const message = openAiError
      ? `OpenAI unavailable (${openAiError.message}); Gemini unavailable (${error.message})`
      : error.message || 'Image generation failed';
    return res.status(error.status || openAiError?.status || 502).json({error:message});
  }
}
