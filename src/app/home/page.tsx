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
       (SELECT array_agg(ci.name) FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS pieces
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
   return {...p,kind,feedbackDone,joker,week,sub,aiRemaining,todayLooks,activeItems,trend,dayLook,dayPiece,novasConquistas,review,hair,skin,bazar,stats,vitrine,finds};
 });
 if(!profile)redirect("/");
 if(!profile.onboarding_completed)redirect("/onboarding");
 const {display_name,kind,feedbackDone,joker,week,sub,aiRemaining,todayLooks,activeItems,trend,avatar_object_key,dayLook,dayPiece,novasConquistas,city,review,closet_review_snooze_until,hair,skin,bazar,stats,vitrine,finds}=profile;
 const showReview=review.length>0&&(!closet_review_snooze_until||new Date(closet_review_snooze_until)<new Date());
 const weather=await fetchCurrentWeather(city||"");
 const firstName=((display_name||"").trim().split(/\s+/)[0]||"").toLowerCase().replace(/^./,(ch:string)=>ch.toUpperCase());
 const ui=uiCopy(kind);
 const poucasPecas=activeItems.length<8;
 const dayPieceDays=dayPiece?.last_used_at?Math.floor((Date.now()-new Date(dayPiece.last_used_at).getTime())/86400000):null;
 const trialDaysLeft=sub?.status==="TRIAL"&&sub.trial_ends_at?Math.max(0,Math.ceil((new Date(sub.trial_ends_at).getTime()-Date.now())/86400000)):null;
 return <main className="shell">
   <span className="eyebrow">CLOSET INTELIGENTE</span>
   {error&&<p role="alert" className="trial-banner">{error}</p>}
   <ClosetSwitcher/>
   <PushToggle variant="banner"/>
   <AnnouncementsBanner/>
   {novasConquistas.map((m:any)=>(
     <div className="trial-banner" key={m.reason}><p>Parabéns! Você completa {MILESTONE_LABEL[m.reason]||m.reason} de Closet Inteligente e ganhou {m.credits} créditos bônus de geração de imagem!</p></div>
   ))}
   {trialDaysLeft!==null&&<div className="trial-banner"><p>{trialDaysLeft>0?`Faltam ${trialDaysLeft} dia${trialDaysLeft===1?"":"s"} do seu teste gratuito.`:"Seu teste gratuito termina hoje."} <Link href="/assinatura">Escolha um plano</Link> para manter o acesso ao seu Closet.</p></div>}
   {sub?.status==="ACTIVE"&&<p className="usage-line">Plano {PLAN_LABEL[sub.plan as Plan]||sub.plan}{aiRemaining!==null?` · restam ${aiRemaining} operações de IA este mês`:" · operações de IA ilimitadas"}.</p>}
   <section className="welcome">
     <p className="eyebrow">{ui.welcomeEyebrow}</p>
     <div className="avatar-row">
       {avatar_object_key
         ? <img className="avatar" src="/api/perfil/foto" alt={display_name}/>
         : <span className="avatar avatar-placeholder">✦</span>}
       <h1>Olá, {firstName}.</h1>
     </div>
     {weather
       ? <p className="look-meta">Hoje em {weather.city}: {weather.temp}°C{weather.chovendo?", chance de chuva":""}.</p>
       : <p className="look-meta">Cadastre sua cidade no <Link href="/perfil">Perfil</Link> pra eu te avisar aqui do clima do dia.</p>}
     <div className="home-stats">
       <Link href="/closet" className="home-stat"><strong>{stats.pecas}</strong><small>peça{stats.pecas===1?"":"s"}</small></Link>
       <Link href="/looks" className="home-stat"><strong>{stats.looks}</strong><small>look{stats.looks===1?"":"s"} pronto{stats.looks===1?"":"s"}</small></Link>
       <Link href="/looks?filtro=usados" className="home-stat"><strong>{stats.usados}</strong><small>já usado{stats.usados===1?"":"s"}</small></Link>
     </div>
     {(week.usados+week.criados+week.pecas_novas+week.sugestoes)>0&&<div className="card week-card">
       <span className="eyebrow">SUA SEMANA</span>
       <div className="week-grid">
         {week.usados>0&&<div><strong>{week.usados}</strong><small>look{week.usados===1?"":"s"} usado{week.usados===1?"":"s"}</small></div>}
         {week.criados>0&&<div><strong>{week.criados}</strong><small>look{week.criados===1?"":"s"} criado{week.criados===1?"":"s"}</small></div>}
         {week.pecas_novas>0&&<div><strong>{week.pecas_novas}</strong><small>peça{week.pecas_novas===1?"":"s"} nova{week.pecas_novas===1?"":"s"} no closet</small></div>}
         {week.pecas_usadas>0&&<div><strong>{week.pecas_usadas}</strong><small>peça{week.pecas_usadas===1?"":"s"} em uso</small></div>}
         {week.sugestoes>0&&<div><strong>{week.sugestoes}</strong><small>sugest{week.sugestoes===1?"ão":"ões"} de compra</small></div>}
       </div>
       <p className="look-meta">{week.usados>0?`Você vestiu ${week.pecas_usadas} peça${week.pecas_usadas===1?"":"s"} diferente${week.pecas_usadas===1?"":"s"} nos últimos 7 dias. `:""}{stats.pecas>week.pecas_usadas&&stats.pecas>0?`Ainda há ${stats.pecas-week.pecas_usadas} peça${stats.pecas-week.pecas_usadas===1?"":"s"} esperando para voltar ao jogo.`:""}</p>
     </div>}
     {poucasPecas&&<div className="card start-card">
       <span className="eyebrow">COMECE POR AQUI</span>
       <h2>Monte o seu closet: {Math.min(stats.pecas,8)} de 8 peças</h2>
       <div className="hair-progress" aria-hidden="true"><i style={{width:`${Math.round((Math.min(stats.pecas,8)/8)*100)}%`}}/></div>
       <ol className="start-steps">
         <li className={stats.pecas>=8?"done":""}>{ui.startPieces}</li>
         <li className={stats.looks>0||todayLooks.length>0?"done":""}>Peça o seu primeiro look.</li>
         <li className={stats.looks>0?"done":""}>Toque em “Gostei” nos looks que combinam com você.</li>
       </ol>
       <div className="action-row"><Link href="/closet/rapido"><button type="button">{stats.pecas===0?"Cadastrar as primeiras peças":"Adicionar mais peças"}</button></Link><Link href={stats.pecas===0?"/looks/comprar?primeiro=1":"/looks/comprar"} className="link">{stats.pecas===0?"Quer ver um look agora? Gere o seu primeiro sem cadastrar nada":"Ainda sem peças? Monte looks com o que vale comprar"}</Link></div>
     </div>}
     <div className="empty">
       <h2>{ui.dayLook}</h2>
       {poucasPecas&&<p className="look-meta">Suas sugestões ainda vão melhorar: quanto mais peças você cadastrar e mais looks usar/avaliar, mais o app entende sua rotina e seu estilo e mais certeiras ficam as opções.</p>}
       {todayLooks.length>0?<div className="grid two-col">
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
       </div>:dayLook?<div className="day-look">
         <div className="day-cover">
           {dayLook.has_photo?<img src={`/api/looks/${dayLook.id}/photo?w=640`} alt={dayLook.name}/>
             :dayLook.has_illustration?<img src={`/api/looks/${dayLook.id}/illustration?w=640`} alt={dayLook.name}/>:<span className="cover-empty">✦</span>}
         </div>
         <div className="day-body">
         <div>
           <span className="eyebrow">LOOK DO DIA</span>
           <strong>{dayLook.name||(dayLook.status==="APPROVED"?"Um look que você já aprovou":"Uma opção pronta pra hoje")}</strong>
           <p className="look-meta">{(dayLook.pieces||[]).join(" + ")}</p>
         </div>
         <div className="action-row">
           <Link href="/looks">Ver look</Link>
           {!dayLook.has_illustration&&!dayLook.has_photo&&<form action={generateLookIllustration}>
             <input type="hidden" name="look_id" value={dayLook.id}/><input type="hidden" name="return_path" value="/home"/>
             <SubmitButton pendingText="Gerando... (pode levar até 2 minutos)">Ver este look em imagem</SubmitButton>
           </form>}
           <Link href={`/home?skip=${dayLook.id}`}>Gerar outra sugestão</Link>
         </div>
         </div>
       </div>:dayPiece?<div className="day-look">
         <div className="day-cover">{dayPiece.photo_id?<img src={`/api/closet/photos/${dayPiece.photo_id}?w=640`} alt={dayPiece.name}/>:<span className="cover-empty">✦</span>}</div>
         <div className="day-body">
         <div>
           <span className="eyebrow">{dayPieceDays===null?"PEÇA ESQUECIDA":"PEÇA DO DIA"}</span>
           <strong>{dayPiece.name}</strong>
           <p className="look-meta">{dayPieceDays===null?"Você ainda não usou essa peça em nenhum look.":`Você não usa essa peça há ${dayPieceDays} dias.`} Que tal incluir ela hoje?</p>
         </div>
         <div className="action-row">
           <form action={generateTodayLook}>
             <input type="hidden" name="base_item_id" value={dayPiece.id}/>
             <SubmitButton pendingText="Pensando... (pode levar até 20s)">Montar look com esta peça</SubmitButton>
           </form>
           <form action={forgottenPieceLook}>
             <input type="hidden" name="item_id" value={dayPiece.id}/>
             <SubmitButton pendingText="Criando o look e a imagem... (até 2 minutos)">Ver um look com ela em imagem</SubmitButton>
           </form>
           <Link href={`/home?skip=${dayPiece.id}`}>Gerar outra sugestão</Link>
         </div>
         </div>
       </div>:null}
       <details>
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
       </details>
     </div>
     {hair&&<div className="card hair-reminder">
       <span className="eyebrow">CRONOGRAMA CAPILAR{hair.state!=="FINISHED"?` · SEMANA ${hair.week} DE ${hair.weeks}`:""}</span>
       {hair.state==="DUE"&&<>
         <h2>{hair.late?"Etapa pendente: ":"Sua etapa da semana: "}{STEP_TYPES[hair.step.tipo]||hair.step.tipo}</h2>
         <p className="look-meta">{hair.step.titulo}{hair.late?` (da semana ${hair.step.week})`:""}</p>
         {hair.step.produto&&<p className="look-meta"><strong>Use:</strong> {hair.step.produto}</p>}
         {hair.step.preferir.length>0&&<p className="look-meta">Prefira produtos com {hair.step.preferir.slice(0,3).join(", ")}.</p>}
         <div className="hair-progress" aria-hidden="true"><i style={{width:`${Math.round((hair.done/hair.total)*100)}%`}}/></div>
         <div className="action-row">
           <form action={toggleHairStep}>
             <input type="hidden" name="cycle_id" value={hair.cycleId}/><input type="hidden" name="step_id" value={hair.step.id}/><input type="hidden" name="return_to" value="/home"/>
             <SubmitButton pendingText="Salvando...">Marcar como feita</SubmitButton>
           </form>
           <Link href={`/cuidese/cronograma#semana-${hair.step.week}`}>Como fazer</Link>
         </div>
       </>}
       {hair.state==="ONTRACK"&&<>
         <h2>Você está em dia</h2>
         <p className="look-meta">As etapas desta semana já foram feitas. A próxima semana do cronograma começa em {hair.nextStart.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})}.</p>
         <div className="hair-progress" aria-hidden="true"><i style={{width:`${Math.round((hair.done/hair.total)*100)}%`}}/></div>
         <div className="action-row"><Link href="/cuidese/cronograma">Ver o cronograma</Link></div>
       </>}
       {hair.state==="FINISHED"&&<>
         <h2>Ciclo concluído</h2>
         <p className="look-meta">{hair.done} de {hair.total} etapas feitas. Hora de reavaliar o cabelo: um novo questionário gera o próximo diagnóstico e ciclo.</p>
         <div className="action-row"><Link href="/cuidese/cronograma?novo=1"><strong>Fazer o novo questionário</strong></Link></div>
       </>}
     </div>}
     {skin&&(skin.steps||skin.review)&&<div className="card hair-reminder">
       <span className="eyebrow">SKINCARE{skin.steps?` · ${skin.steps.period==="AM"?"MANHÃ":"NOITE"}`:""}</span>
       {skin.steps?<>
         <h2>{skin.steps.period==="AM"?"Rotina da manhã":"Rotina da noite"}: {skin.steps.done} de {skin.steps.total}</h2>
         <p className="look-meta">Próxima etapa: {skin.steps.next.titulo}</p>
         <div className="hair-progress" aria-hidden="true"><i style={{width:`${Math.round((skin.steps.done/skin.steps.total)*100)}%`}}/></div>
         <div className="action-row"><Link href="/cuidese/skincare"><strong>Abrir minha rotina</strong></Link></div>
       </>:<>
         <h2>Hora de reavaliar a pele</h2>
         <p className="look-meta">O prazo da sua rotina chegou ao fim. Um novo questionário ajusta o diagnóstico e os produtos.</p>
         <div className="action-row"><Link href="/cuidese/skincare?novo=1"><strong>Fazer o novo questionário</strong></Link></div>
       </>}
     </div>}
     <div className="quick-actions">
       <Link href="/looks"><span aria-hidden="true">{ui.spark}</span>{ui.quick.look}</Link>
       <Link href="/looks/comprar"><span aria-hidden="true">{ui.spark}</span>{ui.quick.wish}</Link>
       <Link href="/looks/coringas"><span aria-hidden="true">{ui.spark}</span>Compras coringa do mês</Link>
       <Link href="/looks/analisar"><span aria-hidden="true">{ui.spark}</span>{ui.quick.analyze}</Link>
       <Link href="/closet"><span aria-hidden="true">{ui.spark}</span>{ui.quick.add}</Link>
       <Link href="/vitrine"><span aria-hidden="true">{ui.spark}</span>{ui.quick.vitrine}</Link>
       <Link href="/bazar"><span aria-hidden="true">{ui.spark}</span>{ui.quick.bazar}</Link>
       <Link href="/mala"><span aria-hidden="true">{ui.spark}</span>{ui.quick.trip}</Link>
     </div>
     <Link href="/looks/coringas" className="trend-teaser joker-teaser">
       <div>
         <span className="eyebrow">COMPRAS CORINGA DO MÊS</span>
         <strong>{joker?`${(joker.pieces||[]).length} sugestões que combinam com o seu closet`:"Veja o que comprar para fechar mais looks"}</strong>
         <p className="look-meta">{joker?(joker.pieces||[]).slice(0,3).map((p:any)=>p.name).join(" · "):"Uma indicação por mês, feita sob medida para o seu estilo e para a estação."}</p>
       </div>
     </Link>
     {!feedbackDone&&<Link href="/feedback" className="trend-teaser joker-teaser">
       <div>
         <span className="eyebrow">SUA OPINIÃO IMPORTA</span>
         <strong>Conte em 2 minutos o que você achou do Closet</strong>
         <p className="look-meta">Suas respostas ajudam a deixar o app cada vez melhor.</p>
       </div>
     </Link>}
     {showReview&&<div className="card home-review">
       <h2>Hora de rever seu closet</h2>
       <p className="look-meta">{review.length} peça{review.length===1?"":"s"} parada{review.length===1?"":"s"} há um bom tempo. Vale manter, doar ou descartar?</p>
       <div className="home-review-thumbs">
         {review.slice(0,4).map((r:any)=>(
           <Link href={`/closet/${r.id}`} key={r.id} className="home-review-thumb" aria-label={r.name}>
             {r.photo_id?<img src={`/api/closet/photos/${r.photo_id}?w=240`} alt={r.name} loading="lazy"/>:<span className="cover-empty">✦</span>}
           </Link>
         ))}
       </div>
       <div className="action-row">
         <Link href="/closet/revisao"><strong>Revisar agora</strong></Link>
         <form action={snoozeClosetReview}><input type="hidden" name="return_path" value="/home"/><button className="link">Agora não (lembrar em 30 dias)</button></form>
       </div>
     </div>}
     <div className="section-head feed-head"><h2>Novidades pra você</h2><span className="look-meta">O que mudou por aqui.</span></div>
     <Link href="/bazar" className="trend-teaser bazar-teaser">
       <div className="bazar-teaser-body">
         <span className="eyebrow">BAZAR &amp; ALUGUEL{bazar.novas>0?" · NOVIDADE":""}</span>
         <strong>{bazar.total===0?(bazar.meus>0?"Seus anúncios estão no ar":"Ainda não tem peças por aqui. Anuncie a sua!"):bazar.novas>0?`${bazar.novas} peça${bazar.novas===1?"":"s"} nova${bazar.novas===1?"":"s"} esta semana`:`${bazar.total} peça${bazar.total===1?"":"s"} disponíve${bazar.total===1?"l":"is"}`}</strong>
         <p className="look-meta">{bazar.total===0?(bazar.meus>0?"Quando outras usuárias anunciarem, as novidades aparecem aqui.":"Alugue ou venda peças do seu closet para outras mulheres."):`${bazar.alugueis} para alugar · ${bazar.bazar} no bazar${bazar.novas>0?` · ${bazar.total} no total`:""}`}</p>
         {bazar.meus>0&&<p className="look-meta"><strong>Seus anúncios:</strong> {bazar.meus} no ar{bazar.meus_contatos>0?` · ${bazar.meus_contatos} pessoa${bazar.meus_contatos==1?"":"s"} chamou${bazar.meus_contatos==1?"":"ram"} no WhatsApp`:""}</p>}
         {(bazar.latest.length>0||bazar.meus_latest.length>0)&&<div className="bazar-teaser-thumbs">
           {(bazar.latest.length>0?bazar.latest:bazar.meus_latest).map((p:any)=><img key={p.id} src={`/api/bazar/foto/${p.photo_id}?w=200`} alt={p.title} loading="lazy"/>)}
         </div>}
       </div>
     </Link>
     {(vitrine.length>0||finds.length>0)&&<Link href="/vitrine" className="trend-teaser bazar-teaser">
       <div className="bazar-teaser-body">
         <span className="eyebrow">VITRINE &amp; ACHADINHOS</span>
         <strong>{vitrine.length>0?`${vitrine.length} peça${vitrine.length===1?"":"s"} com desconto exclusivo`:`${finds.length} achadinho${finds.length===1?"":"s"} para você`}</strong>
         <p className="look-meta">{vitrine.length>0?"Lojas parceiras, contato direto pelo WhatsApp":"Dicas de amiga, para comprar direto na loja"}{vitrine.length>0&&finds.length>0?` · ${finds.length} achadinho${finds.length===1?"":"s"}`:""}</p>
         {(vitrine.some((v:any)=>v.object_key)||finds.some((f:any)=>f.object_key))&&<div className="bazar-teaser-thumbs">
           {vitrine.filter((v:any)=>v.object_key).slice(0,4).map((v:any)=><img key={v.item_id} src={`/api/vitrine/photos/${v.item_id}`} alt={v.item_name} loading="lazy"/>)}
           {vitrine.filter((v:any)=>v.object_key).length<4&&finds.filter((f:any)=>f.object_key).slice(0,4-Math.min(4,vitrine.filter((v:any)=>v.object_key).length)).map((f:any)=><img key={f.id} src={`/api/achadinhos/photos/${f.id}`} alt={f.title} loading="lazy"/>)}
         </div>}
       </div>
     </Link>}
     {trend&&<Link href="/tendencias" className="trend-teaser">
       {trend.object_key&&<img src={`/api/tendencias/photos/${trend.id}`} alt={trend.title}/>}
       <div>
         <span className="eyebrow">TENDÊNCIA PARA VOCÊ</span>
         <strong>{trend.title}</strong>
       </div>
     </Link>}
   </section>
 </main>}
