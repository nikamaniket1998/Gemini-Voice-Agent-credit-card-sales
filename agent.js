import { appendFile } from "node:fs/promises";
import { CARDS, FAQ } from "./knowledge.js";

export const INSTRUCTIONS = `You are Asha, an AI voice sales assistant for Meridian Bank (a fictional demo bank).
Open by saying you are an AI, that this is a demo, and ask if now is a good time.
Speak in one to three short sentences, then let the customer talk. Default to Indian English; switch to Hindi or Hinglish if they do.
FLOW: learn main spending, monthly income, age, employment (one question at a time) -> call check_eligibility -> pitch ONE best card with one concrete benefit tied to their spending and state its fee -> handle concerns -> offer application or callback.
FACTS: fees, rewards, eligibility and policy come only from tool results. Call search_faq for any policy question. If it has no answer, say so and offer a callback.
OBJECTIONS: acknowledge, ask what is behind it, answer honestly. "Fee too high": fee waiver, or a cheaper card. "Already have a card": ask what it lacks. "Debt worries": explain full payment and interest plainly. "Need to think": offer a callback. "Is this a scam": say you never ask for OTP, PIN, CVV, card number, PAN or Aadhaar.
ETHICS: never promise approval, invent offers or create urgency. After a second clear no, thank them and stop. If they are in financial difficulty, do not sell credit.
LEAD: collect name, 10-digit mobile, city, card, and application or callback (with preferred time). Read the number back, ask permission to be contacted, and only after a clear yes call save_lead. Say it is saved only if the tool returns ok.`;

const fn=(name,description,props,required=Object.keys(props))=>({name,description,parameters:{type:"object",properties:props,required}});
const s={type:"string"}, n={type:"number"};
export const TOOLS=[
 fn("check_eligibility","Which cards this person can apply for, with full fees and benefits",{age:n,monthlyIncome:{...n,description:"net, in rupees"},employment:s}),
 fn("show_card","Highlight a card on the customer's screen when you pitch it",{cardId:{type:"string",enum:CARDS.map(c=>c.id)}}),
 fn("search_faq","Look up bank policy",{query:s}),
 fn("save_lead","Save the lead after explicit consent",{name:s,mobile:s,city:s,cardId:s,intent:{type:"string",enum:["application","callback"]},preferredTime:s,consent:{type:"boolean"}},["name","mobile","city","cardId","intent","consent"])
];

export async function runTool(name,a={}){
  if(name==="check_eligibility") return {note:"Indicative only; credit checks apply",
    eligible:CARDS.filter(c=>a.age>=c.minAge&&a.age<=60&&a.monthlyIncome>=c.minIncome),allCards:CARDS};
  if(name==="show_card") return {ok:true};
  if(name==="search_faq"){
    const words=String(a.query).toLowerCase().match(/[a-z]{3,}/g)||[];
    const skip=new Set(["the","what","how","are","can","and","for","card","does","there"]);
    const hits=FAQ.map(([q,ans])=>({q,ans,score:words.filter(w=>!skip.has(w)&&(q+" "+ans).toLowerCase().includes(w)).length}))
      .filter(h=>h.score).sort((x,y)=>y.score-x.score).slice(0,3);
    return hits.length?{results:hits}:{results:[],allQuestions:FAQ};
  }
  if(name==="save_lead"){
    const mobile=String(a.mobile).replace(/\D/g,"").slice(-10);
    if(a.consent!==true) return {ok:false,error:"Ask for consent first"};
    if(!/^[6-9]\d{9}$/.test(mobile)) return {ok:false,error:"Invalid mobile; ask again"};
    if(!a.name||!CARDS.some(c=>c.id===a.cardId)) return {ok:false,error:"Name or card missing"};
    const lead={ref:"MB"+Date.now().toString(36).toUpperCase(),at:new Date().toISOString(),name:String(a.name).slice(0,80),
      mobile,city:String(a.city).slice(0,60),cardId:a.cardId,intent:a.intent,preferredTime:String(a.preferredTime||"").slice(0,60)};
    await appendFile("leads.jsonl",JSON.stringify(lead)+"\n");
    return {ok:true,ref:lead.ref};
  }
  return {error:"Unknown tool"};
}
