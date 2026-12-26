import http from "node:http";
import { readFile } from "node:fs/promises";
import { INSTRUCTIONS, TOOLS, runTool } from "./agent.js";
import { CARDS } from "./knowledge.js";

const { GEMINI_API_KEY, ADMIN_KEY, PORT=3000, MODEL="gemini-3.8-live" } = process.env;
// Gemini schemas use upper-case type names
const declarations=JSON.parse(JSON.stringify(TOOLS),(k,v)=>k==="type"&&typeof v==="string"?v.toUpperCase():v);
const hits=new Map();
const limited=(key,max)=>{const now=Date.now(),list=(hits.get(key)||[]).filter(t=>now-t<36e5);list.push(now);hits.set(key,list);return list.length>max;};
const send=(res,code,body,type="application/json")=>{res.writeHead(code,{"Content-Type":type,"Cache-Control":"no-store"});res.end(typeof body==="string"?body:JSON.stringify(body));};

http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,"http://x");
    const ip=String(req.headers["x-forwarded-for"]||req.socket.remoteAddress).split(",").pop().trim();
    if(req.method==="GET"&&url.pathname==="/") return send(res,200,await readFile("public/index.html","utf8"),"text/html; charset=utf-8");
    if(url.pathname==="/api/cards") return send(res,200,CARDS);
    if(req.method==="POST"&&url.pathname==="/api/session"){
      if(!GEMINI_API_KEY) return send(res,500,{error:"Server has no GEMINI_API_KEY"});
      if(limited("s"+ip,5)||limited("all",60)) return send(res,429,{error:"Demo call limit reached. Try again later."});
      // The whole session setup is locked into the token, so a browser cannot change the prompt or tools.
      const setup={model:"models/"+MODEL,generationConfig:{responseModalities:["AUDIO"]},
        systemInstruction:{parts:[{text:INSTRUCTIONS}]},tools:[{functionDeclarations:declarations}],
        inputAudioTranscription:{},outputAudioTranscription:{}};
      const r=await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens",{method:"POST",
        headers:{"x-goog-api-key":GEMINI_API_KEY,"Content-Type":"application/json"},
        body:JSON.stringify({uses:1,expireTime:new Date(Date.now()+6*6e4).toISOString(),
          newSessionExpireTime:new Date(Date.now()+6e4).toISOString(),bidiGenerateContentSetup:setup})});
      const data=await r.json();
      if(!r.ok){console.error(JSON.stringify(data));return send(res,502,{error:"Voice service refused the session. Check server logs."});}
      return send(res,200,{token:data.name,model:setup.model});
    }
    if(req.method==="POST"&&url.pathname==="/api/tool"){
      if(limited("t"+ip,100)) return send(res,429,{error:"Too many requests"});
      let raw="";for await(const c of req){raw+=c;if(raw.length>5000) return send(res,413,{error:"Too large"});}
      const {name,args}=JSON.parse(raw);
      return send(res,200,await runTool(name,args));
    }
    if(url.pathname==="/api/leads"&&ADMIN_KEY&&req.headers["x-admin-key"]===ADMIN_KEY)
      return send(res,200,await readFile("leads.jsonl","utf8").catch(()=>""),"text/plain");
    send(res,404,{error:"Not found"});
  }catch(e){console.error(e);send(res,500,{error:"Server error"});}
}).listen(PORT,()=>console.log("http://localhost:"+PORT));
