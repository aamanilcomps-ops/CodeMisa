import formidable from 'formidable';
export const config = { api: { bodyParser: false } };
export default async function handler(req,res){
if(req.method!=='POST'){
res.setHeader('Allow','POST');
return res.status(405).json({error:'POST only'});
}
const form = formidable({ multiples: false });
form.parse(req, (err, fields, files) => {
if(err) return res.status(500).json({error:err.message});
const file=Array.isArray(files.file)?files.file[0]:files.file;
if(!file) return res.status(400).json({error:'file required'});
return res.status(200).json({name:file.originalFilename||'uploaded file',size:file.size});
});
}
