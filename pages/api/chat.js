import { askGemini } from "../../lib/gemini"
export default async function handler(req,res){
  if(req.method !== "POST") return res.status(405).json({error:"POST only"})
  const { message } = req.body || {}
  if(!message) return res.status(400).json({error:"message required"})
  try{
    const reply = await askGemini(message)
    res.status(200).json({ reply })
  }catch(e){
    res.status(500).json({ error: String(e.message || e) })
  }
}
