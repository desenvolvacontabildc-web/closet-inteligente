"use server";
import { isClosetType } from "./closet-type";
import { randomBytes, createHash, scrypt as sc, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Client } from "minio";
import { cookies, headers } from "next/headers"; import { redirect } from "next/navigation";
import { getPool } from "./db"; import { SESSION_COOKIE, SESSION_COOKIE_OPTIONS } from "./auth";
import { withProfile } from "./profile-session";
import { resolveAccent } from "./accent";
import { bounce } from "./action-error";
import { generateBodyAvatar } from "./avatar-actions";
import { loginKeys, loginBlocked, loginFailed, loginOk } from "./rate-limit";
import { cancelPreapproval } from "./mercadopago";
import { flash } from "./flash";
import { readSkinForm } from "@/components/maquiagem-data";
const store=new Client({endPoint:(process.env.S3_ENDPOINT||"http://storage:9000").replace(/^https?:\/\//,'').split(':')[0],port:9000,useSSL:false,accessKey:process.env.S3_ACCESS_KEY_ID||"closet-web",secretKey:process.env.S3_SECRET_ACCESS_KEY||""});
const scrypt=promisify(sc), hash=(v:string)=>createHash("sha256").update(v).digest("hex");
async function makeHash(p:string){if(p.length<6)throw new Error("A senha deve ter pelo menos 6 caracteres.");const salt=randomBytes(16),key=await scrypt(p,salt,64) as Buffer;return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`}
async function checkHash(p:string,v:string|null){if(!v?.startsWith("scrypt$"))return false;const[,s,k]=v.split("$");const key=await scrypt(p,Buffer.from(s,"hex"),64) as Buffer;return key.length===k.length/2&&timingSafeEqual(key,Buffer.from(k,"hex"))}
async function issue(c:any,id:string){const t=randomBytes(32).toString("base64url");await c.query("SELECT create_auth_session($1,$2)",[hash(t),id]);(await cookies()).set(SESSION_COOKIE,t,SESSION_COOKIE_OPTIONS)}
export async function register(f:FormData){
  const email=String(f.get("email")||"").trim().toLowerCase(),name=String(f.get("name")||"").trim(),terms=f.get("terms")==="on",password=String(f.get("password")||"");
  const referralCode=String(f.get("referral_code")||"").trim().toLowerCase()||null;
  // Cadastro pela página de venda (Colorimetria ou Consultoria): não precisa de convite, mas também não ganha teste; o acesso vem com o Pix.
  const produtoRaw=String(f.get("produto")||"");const produto=produtoRaw==="colorimetria"||produtoRaw==="consultoria"?produtoRaw:"";
  const back=produto?`/comprar/${produto}`:"/";
  if(!/^\S+@\S+\.\S+$/.test(email)||!name)bounce(back,"Informe nome e e-mail válidos.");
  if(!terms)bounce(back,"É necessário aceitar os Termos de Uso e a Política de Privacidade.");
  const whatsapp=String(f.get("whatsapp")||"").trim();
  if(whatsapp.replace(/\D/g,"").length<10)bounce(back,"Informe o seu WhatsApp com DDD (ex.: 81 98888-7777).");
  if(password.length<6)bounce(back,"A senha deve ter pelo menos 6 caracteres.");
  // Cadastro por convite: sem um código válido não cria conta (o código é conferido de verdade mais abaixo).
  const inviteOnly=(await getPool().query("SELECT get_signup_mode() m")).rows[0]?.m==="INVITE";
  if(!produto&&inviteOnly&&!String(f.get("offer_code")||"").trim())bounce("/","O cadastro está aberto só por convite no momento. Se você foi selecionada, use o código que recebeu. Se não, entre na lista de espera pelo WhatsApp (81) 98768-6722.");
  const ph=await makeHash(password);
  const c=getPool();const x=await c.connect();
  try{
    await x.query("BEGIN");
    const id=(await x.query("SELECT user_id FROM register_account($1,$2,$3,$4,$5)",[email,ph,name,terms,referralCode])).rows[0].user_id;
    // Código de teste (oferta de R$ 1,99 por 7 dias no Pix): se for inválido, desfaz o cadastro e avisa.
    const wmsg=(await x.query("SELECT set_my_whatsapp($1,$2) m",[id,whatsapp])).rows[0].m;if(wmsg)bounce(back,wmsg);
    if(produto)await x.query("SELECT start_buyer_account($1)",[id]);
    const offerCode=produto?"":String(f.get("offer_code")||"").trim().toLowerCase();
    if(offerCode){const msg=(await x.query("SELECT claim_offer($1,$2) m",[id,offerCode])).rows[0].m;if(msg)bounce("/",msg)}
    await issue(x,id);
    await x.query("COMMIT");
    redirect(produto?back:"/onboarding");
  }catch(e){
    try{await x.query("ROLLBACK")}catch{}
    if((e as any).code==="23505")bounce(back,"Este e-mail já está cadastrado. Entre com a sua senha.");
    throw e;
  }finally{x.release()}
}
export async function login(f:FormData){const email=String(f.get("email")||"").trim().toLowerCase(),p=String(f.get("password")||""),h=await headers(),ip=(h.get("x-real-ip")||(h.get("x-forwarded-for")||"").split(",")[0]||"").trim(),keys=loginKeys(email,ip),destino=["/comprar/colorimetria","/comprar/consultoria"].find(d=>d===String(f.get("destino")||""));const falha=(code:string,msg:string):never=>redirect(destino?`${destino}?error=${encodeURIComponent(msg)}`:`/?error=${code}`);if(loginBlocked(keys))falha("wait","Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.");const c=await getPool().connect();try{const q=await c.query("SELECT id,password_hash FROM lookup_login($1)",[email]);if(!q.rowCount||!(await checkHash(p,q.rows[0].password_hash))){loginFailed(keys);falha("credentials","E-mail ou senha inválidos.")}loginOk(keys);const status=(await c.query("SELECT check_account_access($1) s",[q.rows[0].id])).rows[0].s;if(status==="BLOCKED"||status==="CANCELED")falha("blocked","Acesso bloqueado. Fale com o suporte.");await issue(c,q.rows[0].id);await c.query("SELECT record_login($1)",[q.rows[0].id]);const onboarded=(await c.query("SELECT onboarding_completed FROM profiles WHERE user_id=$1",[q.rows[0].id])).rows[0]?.onboarding_completed;redirect(destino||(onboarded?"/home":"/onboarding"))}finally{c.release()}}
export async function logout(){
  await withProfile(async c => { await c.query("DELETE FROM auth_sessions WHERE token_hash=current_setting('app.session_hash')"); return true; }, { allowSuspended: true });
  (await cookies()).delete(SESSION_COOKIE); redirect("/");
}
/** Excluir a conta (e todos os closets dela): pede a senha e a palavra EXCLUIR, cancela a cobrança no cartão, apaga o banco e as fotos. */
export async function deleteAccount(f:FormData){
  const password=String(f.get("password")||""),confirm=String(f.get("confirm")||"").trim().toUpperCase();
  if(confirm!=="EXCLUIR")bounce("/perfil","Para excluir a conta, digite EXCLUIR no campo de confirmação.");
  const ctx=await withProfile(async(c,userId)=>{
    const o=(await c.query("SELECT * FROM account_owner_login($1)",[userId])).rows[0];
    const family=(await c.query("SELECT user_id FROM my_family($1)",[userId])).rows.map((r:any)=>String(r.user_id));
    const cards:string[]=[];
    for(const id of family){const s=(await c.query("SELECT * FROM my_card_subscription($1)",[id])).rows[0];if(s?.preapproval_id)cards.push(String(s.preapproval_id))}
    return {o,cards};
  },{allowSuspended:true});
  if(!ctx||!ctx.o)redirect("/");
  const h=await headers(),ip=(h.get("x-real-ip")||(h.get("x-forwarded-for")||"").split(",")[0]||"").trim(),keys=loginKeys(String(ctx.o.email),ip);
  if(loginBlocked(keys))bounce("/perfil","Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.");
  if(!(await checkHash(password,ctx.o.password_hash))){loginFailed(keys);bounce("/perfil","Senha incorreta. A conta não foi excluída.")}
  loginOk(keys);
  // Cartão: cancela a cobrança recorrente ANTES de apagar, senão ela continuaria cobrando uma conta que não existe mais.
  for(const id of ctx.cards){
    try{await cancelPreapproval(id)}
    catch(e){console.error("deleteAccount: cancelar cartão falhou:",e);bounce("/perfil","Não foi possível cancelar a cobrança do cartão agora, então nada foi excluído. Tente de novo em instantes ou fale com a gente pelo WhatsApp.")}
  }
  let fileKeys:string[]=[];
  try{
    const out=await withProfile(async(c,userId)=>(await c.query("SELECT delete_account($1) k",[userId])).rows[0].k as string[],{allowSuspended:true});
    fileKeys=out||[];
  }catch(e){
    console.error("deleteAccount falhou:",e);
    const msg=(e as any)?.code==="P0001"?String((e as any).message):"Não foi possível excluir a conta agora. Tente de novo em instantes ou fale com a gente pelo WhatsApp.";
    bounce("/perfil",msg);
  }
  // Fotos no armazenamento: melhor esforço (o banco já foi apagado; sobra de arquivo sem dono não expõe nada).
  const bucket=process.env.S3_BUCKET||"closet-private";
  for(let i=0;i<fileKeys.length;i+=20)await Promise.allSettled(fileKeys.slice(i,i+20).map(k=>store.removeObject(bucket,k)));
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/?conta=excluida");
}
/** Trocar a própria senha: confere a senha atual (com limite de tentativas) e encerra as outras sessões. */
export async function changePassword(f:FormData){
  const cur=String(f.get("current")||""),next=String(f.get("next")||""),again=String(f.get("again")||"");
  if(next.length<6)bounce("/perfil","A nova senha deve ter pelo menos 6 caracteres.");
  if(next!==again)bounce("/perfil","A confirmação não confere com a nova senha.");
  const o=await withProfile(async(c,userId)=>(await c.query("SELECT * FROM account_owner_login($1)",[userId])).rows[0],{allowSuspended:true});
  if(!o)redirect("/");
  const h=await headers(),ip=(h.get("x-real-ip")||(h.get("x-forwarded-for")||"").split(",")[0]||"").trim(),keys=loginKeys(String(o.email),ip);
  if(loginBlocked(keys))bounce("/perfil","Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.");
  if(!(await checkHash(cur,o.password_hash))){loginFailed(keys);bounce("/perfil","A senha atual está incorreta.")}
  loginOk(keys);
  const nh=await makeHash(next);
  try{await withProfile(async(c,userId)=>{await c.query("SELECT change_my_password($1,$2)",[userId,nh]);return true},{allowSuspended:true})}
  catch(e){console.error("changePassword falhou:",e);bounce("/perfil","Não foi possível trocar a senha agora. Tente de novo em instantes.")}
  await flash("Senha alterada. Use a nova senha no próximo acesso.");
  redirect("/perfil");
}
export async function saveOnboarding(f:FormData){
  const fields=["feeling","avoid","routine","style","accent","tone"];
  const answers=Object.fromEntries(fields.map(k=>[k,String(f.get(k)||"").trim()]));
  if(!answers.feeling||!answers.avoid) bounce("/onboarding","Preencha as respostas obrigatórias.");
  const tokens={accent:resolveAccent(answers.accent),tone:answers.tone||"acolhedor",density:"equilibrada"};
  const closetRaw=String(f.get("closet_type")||"");const closetType=isClosetType(closetRaw)?closetRaw:"FEMININO";
  const closetAgeN=Math.floor(Number(f.get("closet_age")||NaN));const closetAge=closetType==="INFANTIL"&&closetAgeN>=0&&closetAgeN<=17?closetAgeN:null;
  const avatar=f.get("avatar");
  const hasAvatar=avatar instanceof File && avatar.size>0;
  if(hasAvatar&&!(avatar as File).type.startsWith("image/")) bounce("/onboarding","Envie um arquivo de imagem pra foto.");
  const avatarBuf=hasAvatar?Buffer.from(await (avatar as File).arrayBuffer()):null;
  const bodyPhoto=f.get("body_photo");
  const bodyConsent=f.get("body_photo_consent")==="on";
  const hasBodyPhoto=bodyPhoto instanceof File && bodyPhoto.size>0 && bodyConsent && closetType!=="INFANTIL";
  if(hasBodyPhoto&&!(bodyPhoto as File).type.startsWith("image/")) bounce("/onboarding","Envie um arquivo de imagem pra foto de corpo.");
  const bodyPhotoBuf=hasBodyPhoto?Buffer.from(await (bodyPhoto as File).arrayBuffer()):null;
  const saved=await withProfile(async(c,id)=>{
    let avatarKey:string|null=null;
    if(hasAvatar&&avatarBuf){
      const key=`avatars/${id}-${Date.now()}`;
      try{await store.putObject(process.env.S3_BUCKET||"closet-private",key,avatarBuf,avatarBuf.length,{"Content-Type":(avatar as File).type});avatarKey=key}
      catch(e){console.error("saveOnboarding putObject (avatar) falhou:",e);/* foto de perfil é opcional -- não deve travar o onboarding, ela pode adicionar depois no Perfil */}
    }
    let bodyPhotoKey:string|null=null;
    if(hasBodyPhoto&&bodyPhotoBuf){
      const key=`avatars/${id}-body-${Date.now()}`;
      try{await store.putObject(process.env.S3_BUCKET||"closet-private",key,bodyPhotoBuf,bodyPhotoBuf.length,{"Content-Type":(bodyPhoto as File).type});bodyPhotoKey=key}
      catch(e){console.error("saveOnboarding putObject (body photo) falhou:",e);/* foto de corpo é opcional -- não deve travar o onboarding nem o avatar de perfil já salvo, ela pode adicionar depois no Perfil */}
    }
    const q=await c.query(
      "UPDATE profiles SET answers=$1,experience_tokens=$2,onboarding_completed=true"
      +(avatarKey?",avatar_object_key=$4,avatar_content_type=$5":"")
      +(bodyPhotoKey?",body_photo_object_key=$6,body_photo_content_type=$7,body_photo_consent_at=now()":"")
      +",updated_at=now() WHERE user_id=$3 RETURNING user_id",
      [answers,tokens,id,
        ...(avatarKey?[avatarKey,(avatar as File).type]:(bodyPhotoKey?[null,null]:[])),
        ...(bodyPhotoKey?[bodyPhotoKey,(bodyPhoto as File).type]:[]),
      ],
    );
    if(q.rowCount!==1) bounce("/onboarding","Não foi possível salvar seu perfil.");
    await c.query("SELECT set_closet_type($1,$2,$3)",[id,closetType,closetAge]);
    const skin=closetType!=="INFANTIL"?readSkinForm(f):null;
    if(skin) await c.query("UPDATE profiles SET skin_profile=$2::jsonb WHERE user_id=$1",[id,JSON.stringify(skin)]);
    return {id,bodyPhotoKey};
  });
  if(!saved) redirect("/");
  if(saved.bodyPhotoKey) await generateBodyAvatar(saved.id,saved.bodyPhotoKey,(bodyPhoto as File).type);
  /* Quem acabou de entrar vai para o "Comece aqui": poucas fotos das proprias pecas e o primeiro look. */
  redirect("/comecar");
}
