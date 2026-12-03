const crypto=require("node:crypto");
const U=process.env.SUPABASE_URL,K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const out=(r,s,d)=>{r.status(s).setHeader("Content-Type","application/json; charset=utf-8");r.setHeader("Cache-Control","no-store");r.end(JSON.stringify(d));};
const hash=s=>crypto.createHash("sha256").update(s).digest("hex");
async function db(p,o={}){const r=await fetch(U.replace(/\/$/,"")+"/rest/v1/"+p,{...o,headers:{apikey:K,Authorization:"Bearer "+K,"Content-Type":"application/json",Prefer:"return=representation",...(o.headers||{})}});const t=await r.text();let d;try{d=t?JSON.parse(t):null}catch{d=t}if(!r.ok){const e=new Error("DB");e.detail=d;throw e}return d}
module.exports=async(req,res)=>{try{
if(!U||!K)return out(res,503,{error:"Supabase環境変数が未設定です。"});
const p=req.url.split("?")[0].replace(/\/$/,"");
if(req.method==="POST"&&p==="/api/device/register"){const code="ZEN-"+crypto.randomBytes(4).toString("hex").toUpperCase(),token=crypto.randomBytes(32).toString("hex");const d=await db("devices",{method:"POST",body:JSON.stringify({code,token_hash:hash(token)})});return out(res,201,{device:d[0],token})}
const h=req.headers.authorization||"",token=h.startsWith("Bearer ")?h.slice(7):"";
if(!token)return out(res,401,{error:"この端末を登録してください。"});
const ds=await db("devices?token_hash=eq."+hash(token)+"&select=id,code,created_at&limit=1"),device=ds[0];
if(!device)return out(res,401,{error:"端末認証に失敗しました。"});
if(req.method==="GET"&&p==="/api/device/me")return out(res,200,{device});
if(req.method==="GET"&&p==="/api/messages"){await db("rpc/delete_expired_messages",{method:"POST",body:"{}"});const m=await db("messages?recipient_id=eq."+device.id+"&expires_at=gt."+encodeURIComponent(new Date().toISOString())+"&select=id,body,created_at,expires_at,sender:devices!messages_sender_id_fkey(code)&order=created_at.desc&limit=100");return out(res,200,{messages:m})}
if(req.method==="POST"&&p==="/api/messages"){let b=req.body;if(typeof b==="string")b=JSON.parse(b||"{}");if(!b){let raw="";for await(const chunk of req)raw+=chunk;b=JSON.parse(raw||"{}") },code=String(b.recipient||"").trim().toUpperCase(),body=String(b.message||"").trim();if(!code||!body||body.length>2000)return out(res,400,{error:"送信先コードと1〜2000文字のメッセージを入力してください。"});const to=await db("devices?code=eq."+encodeURIComponent(code)+"&select=id&limit=1");if(!to[0])return out(res,404,{error:"端末コードが見つかりません。"});if(to[0].id===device.id)return out(res,400,{error:"自分自身には送信できません。"});const m=await db("messages",{method:"POST",body:JSON.stringify({sender_id:device.id,recipient_id:to[0].id,body})});return out(res,201,{message:m[0]})}
return out(res,404,{error:"Not Found"});
}catch(e){console.error(e.message,e.detail||"");return out(res,500,{error:"サーバー処理に失敗しました。Supabase設定とSQLを確認してください。"})}};