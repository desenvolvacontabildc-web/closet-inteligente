import { redirect } from "next/navigation";
import { generateTodayLook, generateLookIllustration, submitLookFeedback } from "@/server/look-actions";
import Link from "next/link";
import { withProfile } from "@/server/profile-session";
import { aiUsageRemaining, imageGenerationsRemaining, checkAndGrantMilestones, MILESTONE_LABEL, PLAN_LABEL, type Plan } from "@/server/limits";
import { fetchCurrentWeather } from "@/server/weather";
import SubmitButton from "@/components/submit-button";
import { reviewCandidates } from "@/server/closet-review";
import { snoozeClosetReview } from "@/server/closet-review-actions";
import { hairReminder } from "@/server/hair-progress";
import { skinReminder } from "@/server/skin-progress";
import { hasCuidese } from "@/server/extras";
import { toggleHairStep } from "@/server/hair-actions";
import { STEP_TYPES } from "@/server/hair-options";
import AnnouncementsBanner from "@/components/announcements-banner";
import ClosetSwitcher from "@/components/closet-switcher";
import PushToggle from "@/components/push-toggle";
import HomeShortcuts, { AcoesRapidas } from "@/components/home-shortcuts";
import { uiCopy } from "@/components/closet-ui";
import { dayStr } from "@/server/skin-options";
import { closetKindC } from "@/server/closet-type";
import { forgottenPieceLook } from "@/server/look-actions";
export default async function Home({searchParams}:{searchParams:Promise<{error?:string,skip?:string}>}){
 const {error,skip}=await searchParams;
 const skipIds=(skip||"").split(",").filter(Boolean);
 const profile=await withProfile(async(c,id)=>{
   const p=(await c.query("SELECT p.display_name,p.onboarding_completed,p.avatar_object_key,p.city,p.closet_review_snooze_until FROM profiles p WHERE p.user_id=$1",[id])).rows[0];
   if(!p)return null;
   const sub=(await c.query("SELECT * FROM my_subscription($1)",[id])).rows[0];
   const aiRemaining=await aiUsageRemaining(c,id);
   // Quem comprou Colorimetria ou Consultoria tem o closet de brinde: a faixa fala em brinde, não em teste.
   const brinde=(await c.query("SELECT 1 FROM extra_my_pending_charge($1,'CONSULTORIA') WHERE status='approved' UNION ALL SELECT 1 FROM extra_my_pending_charge($1,'COLORIMETRIA') WHERE status='approved'",[id])).rowCount!>0;
   const novasConquistas=await checkAndGrantMilestones(c,id);
   const todayLooks=(await c.query(`SELECT l.id,l.name,l.occasion,l.illustration_object_key IS NOT NULL AS has_illustration,
     (SELECT lf.kind FROM look_feedback lf WHERE lf.look_id=l.id ORDER BY lf.created_at DESC LIMIT 1) AS last_feedback,
     (SELECT array_agg(ci.name) FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS pieces
     FROM looks l WHERE l.kind='DAILY' AND l.status<>'REJECTED' AND l.created_at::date=current_date ORDER BY l.created_at`)).rows;
   const activeItems=(await c.query("SELECT id,name,category FROM closet_items WHERE status='ACTIVE' ORDER BY category,name")).rows;
   const trend=(await c.query("SELECT * FROM list_active_trends(1)")).rows[0]||null;
   // LOOK DO DIA: muda todo dia (chave de desempate estável por data), priorizando looks já
   // aprovados, depois looks salvos não usados recentemente -- podem ser novos, já salvos ou
   // aprovados, sempre variando. A ideia é ela sempre ter uma opção pronta sem precisar gerar
   // (e gastar crédito de imagem). PEÇA DO DIA: se não houver nenhum look salvo com peças, cai
   // pra uma peça real pouco usada -- nunca gera imagem automaticamente só pra preencher a Home.
   const dayLook=skipIds.length?null:(await c.query(`SELECT l.id,l.name,l.occasion,l.status,l.illustration_object_key IS NOT NULL AS has_illustration,l.photo_object_key IS NOT NULL AS has_photo,
       (SELECT array_agg(ci.name) FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS pieces,
       (SELECT array_agg(f.id) FROM (SELECT (SELECT p.id FROM closet_item_photos p WHERE p.item_id=li.item_id ORDER BY p.created_at DESC LIMIT 1) AS id FROM look_items li WHERE li.look_id=l.id) f WHERE f.id IS NOT NULL) AS photo_ids
     FROM looks l WHERE l.kind NOT IN ('DAILY','TRIP','ANALYSIS') AND l.status NOT IN ('REJECTED','OUTDATED')
       AND l.id::text != ALL($1::text[]) AND EXISTS (SELECT 1 FROM look_items li WHERE li.look_id=l.id)
     ORDER BY (l.status='APPROVED') DESC, (l.worn_at IS NULL OR l.worn_at < now() - interval '14 days') DESC, md5(l.id::text||current_date::text)
     LIMIT 1`,[skipIds])).rows[0]||null;
   const dayPiece=dayLook?null:(await c.query(`SELECT ci.id,ci.name,ci.category,
       (SELECT p.id FROM closet_item_photos p WHERE p.item_id=ci.id ORDER BY p.created_at DESC LIMIT 1) AS photo_id,
       (SELECT MAX(l.created_at) FROM look_items li JOIN looks l ON l.id=li.look_id WHERE li.item_id=ci.id) AS last_used_at
     FROM closet_items ci WHERE ci.status='ACTIVE' AND ci.id::text != ALL($1::text[])
     ORDER BY last_used_at ASC NULLS FIRST LIMIT 1`,[skipIds])).rows[0]||null;
   const review=await reviewCandidates(c,50);
   const kind=(await closetKindC(c,id)).type;
   const feedbackDone=(await c.query("SELECT 1 FROM feedback_responses WHERE user_id=$1",[id])).rowCount===1;
   const joker=(await c.query("SELECT intro,pieces FROM joker_suggestions WHERE month=$1",[`${dayStr().slice(0,8)}01`])).rows[0]||null;
   const cuidese=await hasCuidese(c,id);
   const hair=cuidese?await hairReminder(c):null;
   const skin=cuidese?await skinReminder(c):null;
   const bazar=(await c.query("SELECT bazar_home($1) b",[id])).rows[0].b as {total:number;alugueis:number;bazar:number;novas:number;latest:{id:string;kind:string;title:string;price_cents:number;price_unit:string;photo_id:string}[]};
   const week=(await c.query(`SELECT (SELECT count(*) FROM looks WHERE status='WORN' AND worn_at>now()-interval '7 days')::int usados,
       (SELECT count(*) FROM looks WHERE kind NOT IN ('DAILY','TRIP','ANALYSIS') AND created_at>now()-interval '7 days')::int criados,
       (SELECT count(*) FROM closet_items WHERE created_at>now()-interval '7 days')::int pecas_novas,
       (SELECT count(DISTINCT li.item_id) FROM look_items li JOIN looks l ON l.id=li.look_id WHERE l.status='WORN' AND l.worn_at>now()-interval '7 days')::int pecas_usadas,
       (SELECT count(*) FROM wish_looks WHERE created_at>now()-interval '7 days')::int sugestoes`)).rows[0] as {usados:number;criados:number;pecas_novas:number;pecas_usadas:number;sugestoes:number};
   const stats=(await c.query("SELECT (SELECT count(*) FROM closet_items WHERE status='ACTIVE')::int pecas,(SELECT count(*) FROM looks WHERE status IN ('APPROVED','WORN') AND kind NOT IN ('DAILY','TRIP','ANALYSIS'))::int looks,(SELECT count(*) FROM looks WHERE status='WORN')::int usados")).rows[0] as {pecas:number;looks:number;usados:number};
   const vitrine=(await c.query("SELECT item_id,item_name,object_key FROM storefront_list()")).rows as {item_id:string;item_name:string;object_key:string|null}[];
   const finds=(await c.query("SELECT id,title,object_key FROM list_active_finds() LIMIT 12")).rows as {id:string;title:string;object_key:string|null}[];
   return {...p,kind,feedbackDone,joker,week,sub,aiRemaining,todayLooks,activeItems,trend,dayLook,dayPiece,novasConquistas,review,hair,skin,bazar,stats,vitrine,finds,brinde};
 });
 if(!profile)redirect("/");
 if(!profile.onboarding_completed)redirect("/onboarding");
 const {display_name,kind,feedbackDone,joker,week,sub,aiRemaining,todayLooks,activeItems,trend,avatar_object_key,dayLook,dayPiece,novasConquistas,city,review,closet_review_snooze_until,hair,skin,bazar,stats,vitrine,finds,brinde}=profile;
 const showReview=review.length>0&&(!closet_review_snooze_until||new Date(closet_review_snooze_until)<new Date());
 const weather=await fetchCurrentWeather(city||"");
 const firstName=((display_name||"").trim().split(/\s+/)[0]||"").toLowerCase().replace(/^./,(ch:string)=>ch.toUpperCase());
 const ui=uiCopy(kind);
 const poucasPecas=activeItems.length<5;
 const dayPieceDays=dayPiece?.last_used_at?Math.floor((Date.now()-new Date(dayPiece.last_used_at).getTime())/86400000):null;
 const trialDaysLeft=sub?.status==="TRIAL"&&sub.trial_ends_at?Math.max(0,Math.ceil((new Date(sub.trial_ends_at).getTime()-Date.now())/86400000)):null;
 const dica=!weather?"":weather.chovendo?"chance de chuva":weather.temp>=26?"dia de tecido leve":weather.temp<=18?"vale uma terceira peça":"";
 return <main className="shell">
   {error&&<p role="alert" className="trial-banner">{error}</p>}
   <ClosetSwitcher/>
   <PushToggle variant="banner"/>
   <AnnouncementsBanner/>
   {novasConquistas.map((m:any)=>(
     <div className="trial-banner" key={m.reason}><p>Parabéns! Você completa {MILESTONE_LABEL[m.reason]||m.reason} de Closet Inteligente e ganhou {m.credits} créditos bônus de geração de imagem!</p></div>
   ))}
   {trialDaysLeft!==null&&brinde&&<div className="trial-banner"><p>🎁 Seu closet de brinde vale até {new Date(sub.trial_ends_at).toLocaleDateString("pt-BR")}. <Link href="/assinatura">Ver planos</Link> para continuar depois.</p></div>}
   {trialDaysLeft!==null&&!brinde&&<div className="trial-banner"><p>{trialDaysLeft>0?`Faltam ${trialDaysLeft} dia${trialDaysLeft===1?"":"s"} do seu teste gratuito.`:"Seu teste gratuito termina hoje."} <Link href="/assinatura">Escolha um plano</Link> para manter o acesso ao seu Closet.</p></div>}
   <section className="welcome home-head">
     <div className="ux-topo">
       <div>
         <h1>Olá, {firstName}.</h1>
         {weather
           ? <p className="look-meta">{weather.city}: {weather.temp}°C{dica?` · ${dica}`:""}</p>
           : <p className="look-meta"><Link href="/perfil#dados">Cadastre sua cidade</Link> para ver o clima do dia.</p>}
       </div>
       <Link href="/perfil" className="ux-av" aria-label="Meu perfil">
         {avatar_object_key?<img src="/api/perfil/foto" alt=""/>:<span>{(firstName||"✦").charAt(0)}</span>}
       </Link>
     </div>
     {poucasPecas&&<div className="card start-card">
       <span className="eyebrow">COMECE POR AQUI</span>
       <h2>Seu primeiro look: {stats.pecas} de 5 peças</h2>
       <div className="hair-progress" aria-hidden="true"><i style={{width:`${Math.min(stats.pecas,5)*20}%`}}/></div>
       <p className="look-meta">Com 3 peças já dá para ver um look. Pode usar fotos que já estão no celular.</p>
       <div className="action-row"><Link href="/comecar"><button type="button">{stats.pecas===0?"Começar":"Continuar"}</button></Link><Link href="/looks/comprar" className="link">Ver ideias do que vale comprar</Link></div>
     </div>}
     {todayLooks.length>0?<div className="empty">
       <h2>{ui.dayLook}</h2>
       <div className="grid two-col">
         {todayLooks.map((l:any)=>(
           <div className="look-card" key={l.id}>
             {l.has_illustration?<img src={`/api/looks/${l.id}/illustration?w=640`} alt="Ilustração do look de hoje"/>
               :<span className="look-thumb-placeholder">✦<small>Sem imagem ainda</small></span>}
             <h3>{l.name||"Opção de hoje"}</h3>
             <p className="look-meta">{l.occasion||"Dia comum"}</p>
             <p className="look-pieces">{(l.pieces||[]).join(" + ")}</p>
             {!l.has_illustration&&<form action={generateLookIllustration}>
               <input type="hidden" name="look_id" value={l.id}/>
               <input type="hidden" name="return_path" value="/home"/>
               <SubmitButton pendingText="Gerando imagem... (pode levar até 2 minutos)">Ver este look em imagem</SubmitButton>
             </form>}
             <div className="action-row">
               <form action={submitLookFeedback}>
                 <input type="hidden" name="look_id" value={l.id}/><input type="hidden" name="kind" value="LIKE"/><input type="hidden" name="return_path" value="/home"/>
                 <button className={l.last_feedback==="LIKE"?"active":""}>♡ Gostei</button>
               </form>
               <form action={submitLookFeedback}>
                 <input type="hidden" name="look_id" value={l.id}/><input type="hidden" name="kind" value="DISLIKE"/><input type="hidden" name="return_path" value="/home"/>
                 <button className={l.last_feedback==="DISLIKE"?"active":""}>Não é pra mim</button>
               </form>
             </div>
           </div>
         ))}
       </div>
     </div>:dayLook?<div className="day-hero">
       <Link href="/looks" className="day-hero-photo" aria-label="Ver o look">
         {dayLook.has_photo?<img src={`/api/looks/${dayLook.id}/photo?w=640`} alt={dayLook.name||"Look do dia"}/>
           :dayLook.has_illustration?<img src={`/api/looks/${dayLook.id}/illustration?w=640`} alt={dayLook.name||"Look do dia"}/>
           :dayLook.photo_ids?.length?<span className={`cover-collage n${Math.min(4,dayLook.photo_ids.length)}`}>{dayLook.photo_ids.slice(0,4).map((p:string)=><img key={p} src={`/api/closet/photos/${p}?w=640`} alt=""/>)}</span>
           :<span className="cover-empty">✦</span>}
       </Link>
       <div className="day-hero-body">
         <span className="eyebrow">{ui.dayLook}</span>
         <strong>{dayLook.name||(dayLook.status==="APPROVED"?"Um look que você já aprovou":"Uma opção pronta pra hoje")}</strong>
         <p className="look-meta">{(dayLook.pieces||[]).join(" + ")}</p>
         <div className="ux-duo">
           <Link href="/looks" className="cheio">Ver o look</Link>
           <Link href={`/home?skip=${dayLook.id}`}>Outra sugestão</Link>
         </div>
         <div className="action-row">
           {!dayLook.has_illustration&&!dayLook.has_photo&&<form action={generateLookIllustration}>
             <input type="hidden" name="look_id" value={dayLook.id}/><input type="hidden" name="return_path" value="/home"/>
             <SubmitButton pendingText="Gerando... (pode levar até 2 minutos)">Ver em imagem</SubmitButton>
           </form>}
         </div>
       </div>
     </div>:dayPiece?<div className="day-hero">
       <div className="day-hero-photo">{dayPiece.photo_id?<img src={`/api/closet/photos/${dayPiece.photo_id}?w=640`} alt={dayPiece.name}/>:<span className="cover-empty">✦</span>}</div>
       <div className="day-hero-body">
         <span className="eyebrow">{dayPieceDays===null?"PEÇA ESQUECIDA":"PEÇA DO DIA"}</span>
         <strong>{dayPiece.name}</strong>
         <p className="look-meta">{dayPieceDays===null?"Você ainda não usou essa peça em nenhum look.":`Você não usa essa peça há ${dayPieceDays} dias.`} Que tal incluir ela hoje?</p>
         <div className="action-row">
           <form action={generateTodayLook}>
             <input type="hidden" name="base_item_id" value={dayPiece.id}/>
             <SubmitButton pendingText="Pensando... (pode levar até 20s)">Montar look com esta peça</SubmitButton>
           </form>
           <form action={forgottenPieceLook}>
             <input type="hidden" name="item_id" value={dayPiece.id}/>
             <SubmitButton pendingText="Criando o look e a imagem... (até 2 minutos)">Ver um look com ela em imagem</SubmitButton>
           </form>
           <Link href={`/home?skip=${dayPiece.id}`}>Outra sugestão</Link>
         </div>
       </div>
     </div>:null}
     {activeItems.length>0&&
       <details className="diy">
         <summary>Ou monte um novo look para hoje do zero</summary>
         <form action={generateTodayLook} className="form">
           <label>Quer usar alguma peça específica como base? (opcional)
             <select name="base_item_id" defaultValue="">
               <option value="">Nenhuma — gerar do zero</option>
               {activeItems.map((i:any)=><option key={i.id} value={i.id}>{i.name} · {i.category}</option>)}
             </select>
           </label>
           <SubmitButton pendingText="Pensando... (pode levar até 20s)">Gerar 2 opções de look para hoje</SubmitButton>
         </form>
       </details>}
     <AcoesRapidas quick={ui.quick}/>
     {((hair&&hair.state!=="ONTRACK")||(skin&&(skin.steps||skin.review))||showReview)&&<div className="reminders">
       <h2>Lembretes</h2>
       {skin?.steps&&<Link href="/cuidese/skincare" className="reminder">
         <span className="more-icon" aria-hidden="true">🧴</span>
         <span><strong>{skin.steps.period==="AM"?"Rotina da manhã":"Rotina da noite"}: {skin.steps.done} de {skin.steps.total}</strong><small>Próxima etapa: {skin.steps.next.titulo}</small></span>
         <span className="more-chevron" aria-hidden="true">›</span>
       </Link>}
       {skin?.review&&<Link href="/cuidese/skincare?novo=1" className="reminder">
         <span className="more-icon" aria-hidden="true">🧴</span>
         <span><strong>Hora de reavaliar a pele</strong><small>Um novo questionário ajusta a sua rotina.</small></span>
         <span className="more-chevron" aria-hidden="true">›</span>
       </Link>}
       {hair?.state==="DUE"&&<div className="reminder">
         <span className="more-icon" aria-hidden="true">💇</span>
         <span>
           <strong>{hair.late?"Cabelo, etapa pendente: ":"Cabelo: "}{STEP_TYPES[hair.step.tipo]||hair.step.tipo}</strong>
           <small>{hair.step.titulo}{hair.step.produto?` · Use: ${hair.step.produto}`:""}</small>
           <Link href={`/cuidese/cronograma#semana-${hair.step.week}`}>Como fazer</Link>
         </span>
         <form action={toggleHairStep}>
           <input type="hidden" name="cycle_id" value={hair.cycleId}/><input type="hidden" name="step_id" value={hair.step.id}/><input type="hidden" name="return_to" value="/home"/>
           <SubmitButton pendingText="Salvando...">Feito</SubmitButton>
         </form>
       </div>}
       {hair?.state==="FINISHED"&&<Link href="/cuidese/cronograma?novo=1" className="reminder">
         <span className="more-icon" aria-hidden="true">💇</span>
         <span><strong>Ciclo capilar concluído</strong><small>Faça o novo questionário para o próximo ciclo.</small></span>
         <span className="more-chevron" aria-hidden="true">›</span>
       </Link>}
       {showReview&&<div className="reminder">
         <span className="more-icon" aria-hidden="true">🧺</span>
         <span>
           <strong>{review.length} peça{review.length===1?"":"s"} parada{review.length===1?"":"s"} no closet</strong>
           <small>Vale manter, doar ou descartar?</small>
           <form action={snoozeClosetReview}><input type="hidden" name="return_path" value="/home"/><button className="link">Agora não</button></form>
         </span>
         <Link href="/closet/revisao" className="reminder-go">Revisar</Link>
       </div>}
     </div>}
     <HomeShortcuts kind={kind} quick={ui.quick}
       joker={joker?`${(joker.pieces||[]).length} sugestões para este mês`:"A compra que rende mais looks"}
       vitrine={vitrine.length>0?`${vitrine.length} peça${vitrine.length===1?"":"s"} com desconto exclusivo`:finds.length>0?`${finds.length} achadinho${finds.length===1?"":"s"} para você`:"Lojas parceiras e achadinhos"}
       tendencia={trend?trend.title:"O que está em alta"}
       bazarNovo={bazar.novas>0}
       pedirOpiniao={!feedbackDone}/>
     <div className="home-stats">
       <Link href="/closet" className="home-stat"><strong>{stats.pecas}</strong><small>peça{stats.pecas===1?"":"s"}</small></Link>
       <Link href="/looks" className="home-stat"><strong>{stats.looks}</strong><small>look{stats.looks===1?"":"s"} pronto{stats.looks===1?"":"s"}</small></Link>
       <Link href="/looks?filtro=usados" className="home-stat"><strong>{stats.usados}</strong><small>já usado{stats.usados===1?"":"s"}</small></Link>
     </div>
     {(week.usados+week.criados+week.pecas_novas)>0&&<p className="look-meta home-week">Nos últimos 7 dias: {[
       week.usados>0?`${week.usados} look${week.usados===1?"":"s"} usado${week.usados===1?"":"s"}`:"",
       week.criados>0?`${week.criados} criado${week.criados===1?"":"s"}`:"",
       week.pecas_novas>0?`${week.pecas_novas} peça${week.pecas_novas===1?"":"s"} nova${week.pecas_novas===1?"":"s"}`:"",
     ].filter(Boolean).join(" · ")}.</p>}
     {sub?.status==="ACTIVE"&&<p className="usage-line home-week">Plano {PLAN_LABEL[sub.plan as Plan]||sub.plan}{aiRemaining!==null?` · restam ${aiRemaining} operações de IA este mês`:" · operações de IA ilimitadas"}.</p>}
   </section>
 </main>}
