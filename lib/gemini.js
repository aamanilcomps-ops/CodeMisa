export async function askGemini(prompt){
const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + process.env.GEMINI_API_KEY;
const r = await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})});
const j = await r.json();
if(j.error) throw new Error(JSON.stringify(j.error));
return j.candidates?.[0]?.content?.parts?.[0]?.text || "No reply";
}
