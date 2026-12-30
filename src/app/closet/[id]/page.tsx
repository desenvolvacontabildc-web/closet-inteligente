import { redirect } from "next/navigation"; import { withProfile } from "@/server/profile-session"; import { updateItem,deleteItem } from "@/server/closet-actions"; import { generateLooksWithItem } from "@/server/look-actions"; import { standardizeOneItem } from "@/server/closet-standardize-actions"; import { uploadPhoto,confirmPhoto,deletePhoto } from "@/server/photo-actions"; import { analyzePhoto } from "@/server/vision-actions"; import SubmitButton from "@/components/submit-button"; import ConfirmButton from "@/components/confirm-button"; import { CATEGORIES,COLORS,STATUS_LABEL,capital,normalizeColor,colorFamily } from "@/components/closet-options"; import { linkSet,unlinkSet } from "@/server/set-actions";
import Link from "next/link";
import { Grupo,Abre } from "@/components/linhas";
import { categoryLabel,COLOR_FAMILIES } from "@/components/closet-options";
export default async function Item({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{error?:string}>}){const {id}=await params;const {error}=await searchParams;const item=await withProfile(async(c,userId)=>{const i=(await c.query("SELECT id,code,name,category,color,description,condition_notes,photo_url,confidence,status,standard_status,set_id FROM closet_items WHERE id=$1 AND user_id=$2",[id,userId])).rows[0];if(!i)return null;const photos=(await c.query("SELECT id,confidence FROM closet_item_photos WHERE item_id=$1 AND user_id=$2 ORDER BY created_at DESC",[id,userId])).rows;const usedIn=(await c.query("SELECT count(DISTINCT look_id)::int n FROM look_items WHERE item_id=$1",[id])).rows[0].n as number;const bazarPost=(await c.query("SELECT bazar_item_post($1,$2) p",[userId,id])).rows[0].p as string|null;const others=(await c.query("SELECT ci.id,ci.name,ci.color,ci.set_id,(SELECT p.id FROM closet_item_photos p WHERE p.item_id=ci.id ORDER BY p.created_at DESC LIMIT 1) AS photo_id FROM closet_items ci WHERE ci.user_id=$1 AND ci.id<>$2 AND ci.status='ACTIVE' ORDER BY ci.name",[userId,id])).rows;return {...i,photos,usedIn,bazarPost,others};});if(!item)redirect("/closet");
const owned=["ACTIVE","EVALUATION","ALTERATION"].includes(item.status);
const color=normalizeColor(item.color)||item.color||"";
const partners=item.set_id?item.others.filter((o:any)=>o.set_id===item.set_id):[];
const free=item.others.filter((o:any)=>!partners.includes(o));
const sameColor=free.filter((o:any)=>colorFamily(o.color)===colorFamily(item.color));
const rest=free.filter((o:any)=>!sameColor.includes(o));
const hex=COLOR_FAMILIES.find((f)=>f.key===colorFamily(item.color))?.hex;
const fotosPendentes=item.photos.length===0||item.photos.some((p:any)=>p.confidence!=="CONFIRMED");
return <main className="shell narrow">
  <a href="/closet">← Meu closet</a>
  <h1 className="piece-title">{item.name}</h1>
  {error&&<p role="alert" className="trial-banner">{error}</p>}
  {item.condition_notes&&<p role="alert" className="trial-banner">Atenção: {item.condition_notes}</p>}
  <div className="piece-hero">{item.photos.length>0?<img src={`/api/closet/photos/${item.photos[0].id}?w=960`} alt={item.name}/>:<span aria-hidden="true">✦</span>}</div>
  <ul className="ux-chips">
    <li>{categoryLabel(item.category)}</li>
    {color&&<li>{hex&&<i style={{background:hex}} aria-hidden="true"/>}{capital(color)}</li>}
    <li>{STATUS_LABEL[item.status]||item.status}</li>
    <li>{item.usedIn>0?<Link href={`/looks?peca=${item.id}`}>Em {item.usedIn} look{item.usedIn===1?"":"s"}</Link>:"Em nenhum look ainda"}</li>
  </ul>
  <div className="piece-actions">
    {item.status==="ACTIVE"&&<form action={generateLooksWithItem} className="main"><input type="hidden" name="item_id" value={item.id}/><span aria-hidden="true">✨</span><SubmitButton pendingText="Montando 3 looks... (até 30s)">Criar 3 looks com ela</SubmitButton></form>}
    {item.photos.length>0&&<form action={standardizeOneItem}><input type="hidden" name="item_id" value={item.id}/><span aria-hidden="true">🖼️</span><SubmitButton pendingText="Gerando... (até 1 minuto)">{item.standard_status==="DONE"?"Refazer foto de catálogo":"Foto de catálogo"}</SubmitButton></form>}
    {(item.bazarPost||owned)&&<a href={item.bazarPost?`/bazar/${item.bazarPost}`:`/bazar/novo?peca=${item.id}`}><span aria-hidden="true">🏷️</span>{item.bazarPost?"Ver anúncio no Bazar":"Anunciar no Bazar"}</a>}
  </div>
  <Grupo titulo="Detalhes">
    <Abre id="editar" icon="✏️" title="Editar peça" sub="Nome, cor, categoria e onde está">
  <form action={updateItem} className="form">
    <input type="hidden" name="id" value={item.id}/><input type="hidden" name="confidence" value={item.confidence}/><input type="hidden" name="photo_url" value={item.photo_url||""}/>
    <label>Nome<input name="name" defaultValue={item.name} required/></label>
    <label>Categoria<select name="category" defaultValue={item.category}>{(CATEGORIES.includes(item.category)?CATEGORIES:[item.category,...CATEGORIES]).map((c:string)=><option key={c} value={c}>{c}</option>)}</select></label>
    <label>Cor<select name="color" defaultValue={color}><option value="">Sem cor</option>{COLORS.map((c)=><option key={c} value={c}>{capital(c)}</option>)}</select></label>
    <label>Onde a peça está<select name="status" defaultValue={item.status}>{Object.entries(STATUS_LABEL).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label>Observações<textarea name="description" defaultValue={item.description||""}/></label>
    <SubmitButton pendingText="Salvando...">Salvar alterações</SubmitButton>
  </form>
    </Abre>
    <Abre id="conjunto" icon="🔗" title="Conjunto" sub={partners.length>0?`Com ${partners.map((o:any)=>o.name).join(", ")}`:"Ligar a outra peça"}>
    {partners.length>0?<>
      <p className="look-meta">Faz conjunto com {partners.length===1?"esta peça":"estas peças"}. Cada uma também pode ser usada sozinha.</p>
      {partners.map((o:any)=><a key={o.id} href={`/closet/${o.id}`} className="set-partner">{o.photo_id?<img src={`/api/closet/photos/${o.photo_id}?w=200`} alt=""/>:<span aria-hidden="true">✦</span>}<strong>{o.name}</strong></a>)}
      <form action={unlinkSet}><input type="hidden" name="id" value={item.id}/><SubmitButton className="link" pendingText="Separando...">Separar do conjunto</SubmitButton></form>
    </>:<p className="look-meta">Comprou junto com outra peça? Ligue as duas. Elas continuam separadas no closet.</p>}
    <details className="more"><summary>{partners.length>0?"Ligar mais uma peça":"Ligar a outra peça"}</summary>
      <form action={linkSet} className="form"><input type="hidden" name="id" value={item.id}/>
        <label>Qual peça?<select name="other_id" required defaultValue=""><option value="" disabled>Escolha</option>
          {sameColor.length>0&&<optgroup label="Da mesma cor">{sameColor.map((o:any)=><option key={o.id} value={o.id}>{o.name}</option>)}</optgroup>}
          {rest.length>0&&<optgroup label="Outras">{rest.map((o:any)=><option key={o.id} value={o.id}>{o.name}</option>)}</optgroup>}
        </select></label>
        <SubmitButton pendingText="Ligando...">Ligar como conjunto</SubmitButton>
      </form>
    </details>
    </Abre>
    <Abre id="fotos" icon="📸" title="Fotos originais" sub={fotosPendentes&&item.photos.length>0?"Há foto para confirmar":`${item.photos.length} foto${item.photos.length===1?"":"s"}`} open={fotosPendentes}>
    {item.photos.length>0&&<div className="piece-photos">{item.photos.map((p:any,i:number)=><figure key={p.id}>
      <a href={`/api/closet/photos/${p.id}?orig=1`} target="_blank"><img src={`/api/closet/photos/${p.id}?orig=1&w=480`} loading="lazy" alt={`Foto original ${i+1} de ${item.name}`}/></a>
      {p.confidence!=="CONFIRMED"&&<>
        <form action={analyzePhoto}><input type="hidden" name="photo_id" value={p.id}/><input type="hidden" name="item_id" value={item.id}/><SubmitButton className="link" pendingText="Analisando...">Analisar com IA</SubmitButton></form>
        <form action={confirmPhoto}><input type="hidden" name="photo_id" value={p.id}/><input type="hidden" name="item_id" value={item.id}/><button className="link">Confirmar foto</button></form>
      </>}
      <form action={deletePhoto}><input type="hidden" name="photo_id" value={p.id}/><input type="hidden" name="item_id" value={item.id}/><ConfirmButton className="danger-link" pendingText="Excluindo..." message="Excluir esta foto da peça?">Excluir foto</ConfirmButton></form>
    </figure>)}</div>}
    <form action={uploadPhoto} className="form" encType="multipart/form-data"><input type="hidden" name="item_id" value={item.id}/><label>Enviar outra foto<input type="file" name="photo" accept="image/*" required/></label><p className="photo-tip">📸 <strong>Dica:</strong> prefira uma foto <strong>vestindo a peça</strong>, de frente e com boa luz.</p><SubmitButton pendingText="Enviando... (a IA pode analisar em seguida, até 20s)">Enviar foto</SubmitButton></form>
    </Abre>
    <Abre id="apagar" perigo icon="🗑️" title="Excluir peça">
      <p className="look-meta">{item.usedIn>0?`Esta peça está em ${item.usedIn} look${item.usedIn===1?"":"s"}. Ao excluir, ela sai deles (looks que ficariam sem nenhuma peça também são excluídos).`:"Esta peça não está em nenhum look."} Não dá para desfazer. Se ela só saiu do seu guarda-roupa, prefira mudar, em Editar peça, onde ela está: Doada, Vendida ou Descartada.</p><form action={deleteItem}><input type="hidden" name="id" value={item.id}/><ConfirmButton className="danger-btn" message={`Excluir a peça "${item.name}" para sempre?${item.usedIn>0?` Ela será removida de ${item.usedIn} look${item.usedIn===1?"":"s"}.`:""} Isso não pode ser desfeito.`}>Excluir peça</ConfirmButton></form>
    </Abre>
  </Grupo>
</main>}
