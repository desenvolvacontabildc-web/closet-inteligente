import Link from "next/link"; import { redirect } from "next/navigation"; import { withProfile } from "@/server/profile-session"; import { createItem } from "@/server/closet-actions"; import SubmitButton from "@/components/submit-button"; import { reviewCandidates } from "@/server/closet-review";
import { standardizeProgress, isStandardizing } from "@/server/closet-standardize";
import { startStandardize } from "@/server/closet-standardize-actions";
import ClosetBrowser from "@/components/closet-browser";
import { CATEGORIES, COLORS, OUT_STATUS, capital, colorFamily } from "@/components/closet-options";
export default async function Closet({searchParams}:{searchParams:Promise<{q?:string;category?:string;cor?:string;fora?:string;manual?:string;error?:string;f_name?:string;f_category?:string;f_color?:string;f_description?:string}>}){
  const {q,category,cor,fora,manual,error,f_name,f_category,f_color,f_description}=await searchParams;
  const data=await withProfile(async (c,userId)=>{
    const items=(await c.query(`SELECT ci.id,ci.name,ci.category,ci.color,ci.status,ci.condition_notes,
      (ci.set_id IS NOT NULL AND EXISTS (SELECT 1 FROM closet_items o WHERE o.set_id=ci.set_id AND o.id<>ci.id)) AS in_set,
      (SELECT p.id FROM closet_item_photos p WHERE p.item_id=ci.id ORDER BY p.created_at DESC LIMIT 1) AS photo_id
      FROM closet_items ci ORDER BY ci.created_at DESC`)).rows;
    const reviewCount=(await reviewCandidates(c,200)).length;
    const isAdmin=!!(await c.query("SELECT is_admin FROM app_users WHERE id=$1",[userId])).rows[0]?.is_admin;
    const std=isAdmin?await standardizeProgress(c):null;
    return {items,reviewCount,std,standardizing:isStandardizing(userId)};
  });
  if(!data)redirect("/");
  const {items,reviewCount,std,standardizing}=data;
  const total=items.filter((i:any)=>!OUT_STATUS.includes(i.status)).length;
  const pieces=items.map((i:any)=>({id:i.id,name:i.name,category:i.category,family:colorFamily(i.color),status:i.status,photoId:i.photo_id||null,note:!!i.condition_notes,set:!!i.in_set}));
  return <main className="shell">
    <span className="eyebrow">MEU CLOSET</span>
    <h1 className="closet-title">{total} {total===1?"peça":"peças"}</h1>
    {error&&<p role="alert" className="trial-banner">{error}</p>}
    {items.length===0&&<Link href="/closet/rapido" className="card quick-card"><strong>Cadastre as suas peças por foto</strong><span>Envie várias fotos de uma vez, ou uma foto sua vestida, e a IA preenche tudo.</span></Link>}
    {(!!manual||!!error)&&
    <details className="add-panel" id="manual" open>
      <summary><span aria-hidden="true">＋</span> Adicionar peça</summary>
    <form action={createItem} encType="multipart/form-data" className="form">
      <input name="name" placeholder="Nome da peça" defaultValue={f_name||""} required/>
      <select name="category" defaultValue={f_category||""} required aria-label="Categoria"><option value="" disabled>Categoria</option>{CATEGORIES.map((c)=><option key={c} value={c}>{c}</option>)}</select>
      <select name="color" defaultValue={f_color||""} aria-label="Cor"><option value="">Cor (se não souber, deixe em branco)</option>{COLORS.map((c)=><option key={c} value={c}>{capital(c)}</option>)}</select>
      <label>Foto real da peça (opcional, mas ajuda a IA a identificar)<input type="file" name="photo" accept="image/*"/></label>
      <p className="photo-tip">📸 <strong>Dica:</strong> o melhor é enviar uma foto <strong>vestindo a peça</strong> (de frente, com boa luz, a peça inteira aparecendo). A IA reconhece a peça com mais precisão e cria a foto de catálogo.</p>
      <textarea name="description" placeholder="Observações" defaultValue={f_description||""}/>
      <SubmitButton pendingText="Adicionando... (se enviou foto, a IA analisa em seguida, até 20s)">Adicionar ao closet</SubmitButton>
    </form>
    </details>}
    <ClosetBrowser items={pieces} initial={{q:q||"",category:category||"",family:cor||"",out:!!fora}}>
      {reviewCount>0&&<Link href="/closet/revisao" className="closet-review"><span>{reviewCount} peça{reviewCount===1?"":"s"} parada{reviewCount===1?"":"s"} há muito tempo</span><span>Revisar ›</span></Link>}
    </ClosetBrowser>
    {std&&<details className="add-panel" open={standardizing}>
      <summary><span aria-hidden="true">✦</span> Padronizar fotos das peças (administradora)</summary>
      <div className="std-panel">
        <p className="look-meta">Gera uma foto de catálogo de cada peça (só a peça, fundo marfim, mesma luz) a partir da foto original, que continua guardada. Hoje: <strong>{std.done} de {std.total}</strong> prontas{std.failed>0?`, ${std.failed} com falha`:""}.{standardizing?" Em andamento: atualize a página para ver o progresso.":""}</p>
        <div className="action-row">
          <form action={startStandardize}><input type="hidden" name="limit" value="3"/><SubmitButton disabled={standardizing} pendingText="Iniciando...">Testar com 3 peças</SubmitButton></form>
          <form action={startStandardize}><SubmitButton disabled={standardizing||std.done>=std.total} pendingText="Iniciando...">{`Padronizar as ${Math.max(0,std.total-std.done)} restantes`}</SubmitButton></form>
        </div>
        <p className="look-meta">Cada peça usa 1 geração de imagem (custo estimado de R$ 0,17 cada).</p>
      </div>
    </details>}
  </main>;
}
