import { askGemini } from "../../lib/gemini.js"
export default async function handler(req,res){
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({error:'POST only'});
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message) return res.status(400).json({error:'message required'});
  if (message.length > 20000) return res.status(413).json({error:'message is too long'});

  try {
    const reply = await askGemini(message);
    return res.status(200).json({reply});
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 502;
    return res.status(status).json({error:error.message || 'Chat request failed'});
  }
}
