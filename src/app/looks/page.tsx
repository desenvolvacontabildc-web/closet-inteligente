import ShareLook from "@/components/share-look";
import Link from "next/link";
import { redirect } from "next/navigation";
import { withProfile } from "@/server/profile-session";
import { deleteLook, suggestLooks, uploadLookPhoto, generateLookIllustration, submitLookFeedback, restoreLook, markLookWorn, submitPostUseFeedback } from "@/server/look-actions";
import { generateWardrobeGaps } from "@/server/style-actions";
import { aiUsageRemaining, imageGenerationsRemaining } from "@/server/limits";
import SubmitButton from "@/components/submit-button";
import ConfirmButton from "@/components/confirm-button";
import { LookActions, LookVote } from "@/components/look-ui";

const STATUS_LABEL: Record<string, string> = { SUGGESTED: "Sugestão da IA", PHOTOGRAPHED: "Com foto e avaliação", APPROVED: "Aprovado", WORN: "Já usei", REJECTED: "Descartado", OUTDATED: "Desatualizado" };
const EVAL_LABEL: Record<string, string> = { veredito: "Opinião", caimento: "Caimento", proporcao: "Proporção", cores: "Cores", sugestao: "Sugestão", quando_usar: "Quando usar" };
const STYLE_LABEL: Record<string, string> = { REALISTA: "Fotografia realista", AVATAR: "Meu avatar", ILUSTRACAO: "Ilustração" };
const POST_USE_LABEL: Record<string, string> = { AMEI: "Amei", GOSTEI: "Gostei", MUDARIA: "Funcionou, mas mudaria algo", NAO_REPETIRIA: "Não repetiria" };
type Aba = "prontos" | "decidir" | "usados" | "descartados";
const ABAS: Aba[] = ["prontos", "decidir", "usados", "descartados"];
const POR_VEZ = 12;

function parseEvaluation(raw: string | null): Record<string, string> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed;
  } catch { /* avaliações antigas eram texto simples, não JSON */ }
  return { avaliacao: raw };
}

type LookRow = any;
type Ctx = { returnPath: string; imgRemaining: number | null; defaultVisualStyle: string };

/** Imagem de capa do look: foto real > ilustração > colagem das fotos das peças > ícone. */
function Cover({ l }: { l: LookRow }) {
  if (l.has_photo) return <img src={`/api/looks/${l.id}/photo?w=640`} alt={`Foto do look ${l.name || ""}`} loading="lazy" />;
  if (l.has_illustration) return <img src={`/api/looks/${l.id}/illustration?w=640`} alt={`Imagem do look ${l.name || ""}`} loading="lazy" />;
  const withPhoto = (l.items || []).filter((it: any) => it.photo_id).slice(0, 4);
  if (withPhoto.length > 0) {
    return <div className={`cover-collage n${withPhoto.length}`}>{withPhoto.map((it: any) => <img key={it.id} src={`/api/closet/photos/${it.photo_id}?w=480`} alt={it.name} loading="lazy" />)}</div>;
  }
  return <span className="cover-empty">✦</span>;
}

/** Botão principal para ver o look em imagem (a função que mais faz sentido para as usuárias): fica sempre à vista
 * enquanto o look ainda não tem imagem ou foto. */
function GenerateImageCta({ l, ctx }: { l: LookRow; ctx: Ctx }) {
  if (l.has_illustration || l.has_photo) return null;
  return <form action={generateLookIllustration} className="gen-cta">
    <input type="hidden" name="look_id" value={l.id} /><input type="hidden" name="return_path" value={ctx.returnPath} />
    <input type="hidden" name="visual_style" value={l.visual_style || ctx.defaultVisualStyle} />
    <SubmitButton disabled={ctx.imgRemaining === 0} pendingText="Gerando imagem... (até 2 minutos)">Ver este look em imagem</SubmitButton>
    <p className="look-meta">{ctx.imgRemaining === 0 ? "Seu limite de imagens deste mês acabou. Veja os planos em Perfil → Assinatura." : ctx.imgRemaining !== null ? `Usa 1 das suas ${ctx.imgRemaining} gerações de imagem.` : "Gerações de imagem ilimitadas no seu plano."}</p>
  </form>;
}

/** Tudo sobre um look: peças, avaliação e ações. Fica recolhido dentro dos cards/fotos. */
function LookDetails({ l, ctx, mode }: { l: LookRow; ctx: Ctx; mode: "ready" | "pending" | "rejected" }) {
  const evaluation = parseEvaluation(l.photo_evaluation);
  const rp = <input type="hidden" name="return_path" value={ctx.returnPath} />;
  return <div className="look-details">
    <h3>{l.name || "Look sem nome"}</h3>
    <p className="look-meta">{l.occasion || "Ocasião não informada"} · {STATUS_LABEL[l.status] || l.status}</p>
    <p className="look-pieces">{(l.items || []).map((it: any) => it.name).join(" + ") || "Sem peças"}</p>

    {mode !== "rejected" && <GenerateImageCta l={l} ctx={ctx} />}
    {mode !== "rejected" && (l.has_photo || l.has_illustration || (l.items || []).some((it: any) => it.photo_id)) && <ShareLook
      name={l.name || ""} occasion={l.occasion || ""} pieces={(l.items || []).map((it: any) => it.name)}
      imageUrl={l.has_photo ? `/api/looks/${l.id}/photo?w=1080` : l.has_illustration ? `/api/looks/${l.id}/illustration?w=1080` : null}
      photos={(l.items || []).filter((it: any) => it.photo_id).map((it: any) => `/api/closet/photos/${it.photo_id}?w=480`)}
      fileName={`look-${(l.name || "closet").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "closet"}.png`} />}

    {(l.items || []).length > 0 && <div className="outfit-collage">
      {(l.items || []).map((it: any) => (
        <div className="outfit-collage-item" key={it.id}>
          {it.photo_id ? <img src={`/api/closet/photos/${it.photo_id}?w=480`} loading="lazy" decoding="async" alt={it.name} /> : <span className="outfit-collage-placeholder">✦</span>}
          <span>{it.name}</span>
        </div>
      ))}
    </div>}

    {evaluation && <div className="eval-grid">
      {Object.entries(evaluation).map(([key, text]) => text && (
        <div className="eval-card" key={key}><strong>{EVAL_LABEL[key] || "Avaliação"}</strong><p>{text}</p></div>
      ))}
    </div>}

    {mode === "rejected" && <form action={restoreLook} className="action-row">
      <input type="hidden" name="look_id" value={l.id} />{rp}
      <SubmitButton pendingText="Restaurando...">Restaurar look</SubmitButton>
    </form>}

    {mode === "ready" && <>
      {l.status !== "WORN" && <form action={markLookWorn} className="action-row">
        <input type="hidden" name="look_id" value={l.id} />{rp}
        <SubmitButton pendingText="Salvando...">Usei esse look</SubmitButton>
      </form>}
      {l.status === "WORN" && <details className="more">
        <summary>{l.sentiment ? `Como você se sentiu: ${POST_USE_LABEL[l.sentiment] || l.sentiment}` : "Como você se sentiu com este look?"}</summary>
        <form action={submitPostUseFeedback} className="action-row">
          <input type="hidden" name="look_id" value={l.id} />{rp}
          {Object.entries(POST_USE_LABEL).map(([value, label]) => <button key={value} name="sentiment" value={value} className={l.sentiment === value ? "" : "ghost"}>{label}</button>)}
        </form>
      </details>}
    </>}

    {mode !== "rejected" && <details className="more">
      <summary>Mais opções</summary>
      <form action={generateLookIllustration} className="stack">
        <input type="hidden" name="look_id" value={l.id} /><input type="hidden" name="return_path" value="/looks" />
        <label>Como você quer visualizar este look?
          <select name="visual_style" defaultValue={l.visual_style || ctx.defaultVisualStyle}>
            {Object.entries(STYLE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <SubmitButton disabled={ctx.imgRemaining === 0} pendingText="Gerando imagem... (pode levar até 2 minutos)">{l.has_illustration ? "Gerar a imagem de novo" : "Gerar imagem neste estilo"}</SubmitButton>
        <p className="look-meta">{ctx.imgRemaining === 0 ? "Atenção: Seu limite de gerações de imagem deste mês acabou. Veja os planos em Perfil → Assinatura." : ctx.imgRemaining !== null ? `Usa 1 das suas ${ctx.imgRemaining} gerações de imagem restantes.` : "Gerações de imagem ilimitadas no seu plano."}</p>
      </form>
      <form action={uploadLookPhoto} encType="multipart/form-data" className="stack">
        <input type="hidden" name="look_id" value={l.id} />
        <label>{l.has_photo ? "Trocar a foto e avaliar de novo" : "Enviar uma foto minha usando este look"}<input type="file" name="photo" accept="image/*" required /></label>
        <SubmitButton pendingText="Avaliando...">{l.has_photo ? "Avaliar de novo" : "Avaliar com a minha foto"}</SubmitButton>
      </form>
    </details>}

    <form action={deleteLook} className="delete-row">
      <input type="hidden" name="id" value={l.id} /><input type="hidden" name="return_path" value={ctx.returnPath} />
      <ConfirmButton className="danger-btn" message={`Excluir o look "${l.name || "sem nome"}" para sempre? As peças do seu closet continuam guardadas, mas o look e as imagens dele serão apagados. Isso não pode ser desfeito.`}>Excluir look</ConfirmButton>
    </form>
  </div>;
}

/** Cartão de decisão de um look (foto, peças, imagem, Gostei / Não é pra mim e detalhes). `isNew` destaca o recém-gerado. */
function DecideCard({ l, ctx, isNew }: { l: LookRow; ctx: Ctx; isNew?: boolean }) {
  const decided = l.status === "APPROVED" || l.status === "WORN";
  return <article className={`decide-card${isNew ? " is-new" : ""}`} id={isNew ? `look-${l.id}` : undefined}>
    <div className="decide-cover"><Cover l={l} /></div>
    <div className="decide-body">
      {isNew && <span className="new-badge">NOVO</span>}
      <h3>{l.name || "Look sem nome"}</h3>
      <p className="look-meta">{l.occasion || "Ocasião não informada"}{decided ? ` · ${STATUS_LABEL[l.status] || l.status}` : ""}</p>
      <p className="look-pieces">{(l.items || []).map((it: any) => it.name).join(" + ") || "Sem peças"}</p>
      <GenerateImageCta l={l} ctx={ctx} />
      {!decided && <div className="decide-actions">
        <form action={submitLookFeedback}>
          <input type="hidden" name="look_id" value={l.id} /><input type="hidden" name="kind" value="LIKE" /><input type="hidden" name="return_path" value={ctx.returnPath} />
          <button className="approve">♡ Gostei</button>
        </form>
        <form action={submitLookFeedback}>
          <input type="hidden" name="look_id" value={l.id} /><input type="hidden" name="kind" value="DISLIKE" /><input type="hidden" name="return_path" value={ctx.returnPath} />
          <button className="reject">Não é pra mim</button>
        </form>
      </div>}
      <details className="more"><summary>Ver detalhes e mais opções</summary><LookDetails l={l} ctx={ctx} mode={decided ? "ready" : "pending"} /></details>
    </div>
  </article>;
}

export default async function Looks({ searchParams }: { searchParams: Promise<{ error?: string; filtro?: string; aba?: string; n?: string; peca?: string; novos?: string; visto?: string; comprar?: string }> }) {
  const sp = await searchParams;
  const { error } = sp;
  const UUID_RE = /^[0-9a-f-]{36}$/i;
  const novoIds = new Set<string>([...(sp.novos || "").split(",").filter((x) => UUID_RE.test(x)).slice(0, 10), ...(UUID_RE.test(sp.visto || "") ? [sp.visto!] : [])]);
  const peca = UUID_RE.test(sp.peca || "") ? sp.peca! : "";
  const pedida = ABAS.find((x) => x === (sp.aba || (sp.filtro === "aprovados" ? "prontos" : sp.filtro)));
  const n = Math.min(600, Math.max(POR_VEZ, Math.floor(Number(sp.n)) || POR_VEZ));

  const data = await withProfile(async (c, userId) => {
    const items = (await c.query("SELECT id,name FROM closet_items WHERE status='ACTIVE'")).rows;
    // O look do dia entra aqui quando ela aprova ou usa; o resto dele fica só na tela inicial.
    const looks = (await c.query(`SELECT l.id,l.name,l.occasion,l.status,l.created_at,l.illustration_object_key IS NOT NULL AS has_illustration,
      l.photo_object_key IS NOT NULL AS has_photo, l.photo_evaluation, l.visual_style,
      (SELECT f.sentiment FROM look_feedback f WHERE f.look_id=l.id AND f.kind='POST_USE' ORDER BY f.created_at DESC LIMIT 1) AS sentiment,
      (SELECT json_agg(json_build_object(
          'id',ci.id,'name',ci.name,'category',ci.category,
          'photo_id',(SELECT p.id FROM closet_item_photos p WHERE p.item_id=ci.id ORDER BY p.created_at DESC LIMIT 1)
        ) ORDER BY ci.category)
       FROM look_items li JOIN closet_items ci ON ci.id=li.item_id WHERE li.look_id=l.id) AS items
      FROM looks l WHERE l.kind NOT IN ('TRIP','ANALYSIS') AND (l.kind <> 'DAILY' OR l.status IN ('APPROVED','WORN')) ORDER BY l.created_at DESC`)).rows;
    const prof = (await c.query("SELECT default_visual_style, wardrobe_gap_sufficient, wardrobe_gap_reasoning, wardrobe_gap_suggestions, wardrobe_gap_trends, wardrobe_gap_updated_at FROM profiles WHERE user_id=$1", [userId])).rows[0];
    const aiRemaining = await aiUsageRemaining(c, userId);
    const imgRemaining = await imageGenerationsRemaining(c, userId);
    return { items, looks, aiRemaining, imgRemaining, defaultVisualStyle: prof?.default_visual_style || "ILUSTRACAO", wardrobeGap: prof };
  });
  if (!data) redirect("/");
  const { items, looks, aiRemaining, imgRemaining, defaultVisualStyle, wardrobeGap } = data;

  const highlighted = peca ? [] : looks.filter((l: LookRow) => novoIds.has(l.id) && l.status !== "REJECTED");
  const hiSet = new Set(highlighted.map((l: LookRow) => l.id));
  const listas: Record<Aba, LookRow[]> = {
    prontos: looks.filter((l: LookRow) => (l.status === "APPROVED" || l.status === "WORN") && !hiSet.has(l.id)),
    decidir: looks.filter((l: LookRow) => !["APPROVED", "WORN", "REJECTED"].includes(l.status) && !hiSet.has(l.id)),
    usados: looks.filter((l: LookRow) => l.status === "WORN"),
    descartados: looks.filter((l: LookRow) => l.status === "REJECTED"),
  };
  const aba: Aba = pedida || (!listas.prontos.length && listas.decidir.length ? "decidir" : "prontos");
  const lista = listas[aba];
  const ctx: Ctx = { returnPath: peca ? `/looks?peca=${peca}` : `/looks?aba=${aba}${n > POR_VEZ ? `&n=${n}` : ""}`, imgRemaining, defaultVisualStyle };
  const pecaItem = peca ? items.find((i: any) => i.id === peca) : null;
  const withPeca = peca ? looks.filter((l: LookRow) => l.status !== "REJECTED" && (l.items || []).some((it: any) => it.id === peca)) : [];

  const grade = (list: LookRow[]) => <div className="lk-grid">
    {list.map((l) => {
      const mode = l.status === "REJECTED" ? "rejected" : l.status === "APPROVED" || l.status === "WORN" ? "ready" : "pending";
      return <article className={`lk${mode === "rejected" ? " dim" : ""}`} key={l.id}>
        <details>
          <summary title="Ver detalhes">
            <span className="lk-capa"><Cover l={l} /></span>
            <strong>{l.name || "Look sem nome"}</strong>
            <small>{l.occasion || "Ocasião não informada"}{l.status === "WORN" ? " · usado" : ""}</small>
          </summary>
          <div className="lk-detalhe"><LookDetails l={l} ctx={ctx} mode={mode} /></div>
        </details>
        {mode === "pending" && <LookVote lookId={l.id} returnPath={ctx.returnPath} />}
      </article>;
    })}
  </div>;

  const vazio: Record<Aba, string> = {
    prontos: "Nenhum look aprovado ainda. Toque no coração em “Para decidir” e eles aparecem aqui.",
    decidir: "Nada para decidir agora. Peça novas ideias em “Pedir à IA”.",
    usados: "Você ainda não marcou nenhum look como usado.",
    descartados: "Nada descartado.",
  };
  const aviso = <p className="look-meta">Atenção: seu limite de IA deste mês acabou. Veja os planos em Perfil → Assinatura.</p>;

  return <main className="shell">
    <span className="eyebrow">MEUS LOOKS</span>
    <h1>Seus looks</h1>
    {error && <p role="alert" className="trial-banner">{error}</p>}

    {highlighted.length > 0 && <section className="new-looks" id="novos">
      <div className="section-head"><h2>{highlighted.length === 1 ? "Seu look está pronto" : "Acabou de ser gerado"}</h2><span className="look-meta">{highlighted.length === 1 ? "Veja como ficou." : `${highlighted.length} looks novos para você decidir.`}</span></div>
      <div className="decide-list">{highlighted.map((l: LookRow) => <DecideCard key={l.id} l={l} ctx={ctx} isNew />)}</div>
    </section>}

    {peca ? <section>
      <div className="section-head">
        <h2>Looks com {pecaItem ? pecaItem.name : "esta peça"}</h2>
        <span className="look-meta"><Link href="/looks">← Ver todos os looks</Link>{pecaItem && <> · <Link href={`/closet/${peca}`}>Voltar à peça</Link></>}</span>
      </div>
      {withPeca.length === 0 ? <p className="empty-note">Ainda não há looks com essa peça.</p> : grade(withPeca)}
    </section> : <>
      <LookActions start={looks.length === 0 || !!error}>
        <form action={suggestLooks} className="card compact">
          <p className="look-meta">Combinações só com peças do seu closet, sem gastar imagem. {aiRemaining === null ? "IA ilimitada" : `${aiRemaining} operaç${aiRemaining === 1 ? "ão" : "ões"} de IA`} · {imgRemaining === null ? "imagens ilimitadas" : `${imgRemaining} imagem${imgRemaining === 1 ? "" : "ns"} este período`}.</p>
          <input name="request" placeholder='Ex.: "3 looks pra reuniões essa semana"' required />
          <SubmitButton disabled={aiRemaining === 0} pendingText="Pensando... (até 20s)">Gerar sugestão com IA</SubmitButton>
          {aiRemaining === 0 && aviso}
        </form>
      </LookActions>

      {aba === "descartados" ? <p><Link href="/looks">← Voltar aos meus looks</Link></p> : <nav className="lk-abas" aria-label="Filtrar looks">
        {([["prontos", "Prontos"], ["decidir", "Para decidir"], ["usados", "Usados"]] as [Aba, string][]).map(([k, rotulo]) =>
          <Link key={k} href={`/looks?aba=${k}`} scroll={false} className={aba === k ? "on" : ""} aria-current={aba === k ? "page" : undefined}>{rotulo} {listas[k].length}</Link>)}
      </nav>}
      {lista.length === 0 ? <p className="empty-note">{vazio[aba]}</p> : grade(lista.slice(0, n))}
      {lista.length > n && <Link href={`/looks?aba=${aba}&n=${n + POR_VEZ}`} scroll={false} className="lk-mais">Ver mais looks ({lista.length - n})</Link>}

      <Link href="/looks/comprar" className="sc-gaveta">
        <span>🛍️ Looks com peças novas<small>Veja o que vale comprar para fechar um look</small></span><span aria-hidden="true">›</span>
      </Link>
      <details className="lk-comprar" open={sp.comprar === "1"}>
        <summary>🔎 O que vale comprar<small>Peças que faltam no seu closet</small></summary>
        {wardrobeGap?.wardrobe_gap_updated_at ? (
          wardrobeGap.wardrobe_gap_sufficient ? (
            <p className="look-meta">Você já tem peças coringa suficientes no closet. {wardrobeGap.wardrobe_gap_reasoning}</p>
          ) : (<>
            <p className="look-meta">{wardrobeGap.wardrobe_gap_reasoning}</p>
            <ul>
              {(wardrobeGap.wardrobe_gap_suggestions || []).map((g: any, idx: number) => (
                <li key={idx}><strong>{g.item}</strong> — {g.why}</li>
              ))}
            </ul>
          </>)
        ) : <p className="look-meta">Ainda não analisei seu closet pra isso.</p>}
        {(wardrobeGap?.wardrobe_gap_trends || []).length > 0 && <>
          <h3 className="sub-head">Tendências que combinam com você</h3>
          <ul>
            {wardrobeGap.wardrobe_gap_trends.map((t: any, idx: number) => (
              <li key={idx}><strong>{t.item}</strong>{t.tendencia ? <> <span className="pill-note">{t.tendencia}</span></> : null} — {t.why}</li>
            ))}
          </ul>
        </>}
        {wardrobeGap?.wardrobe_gap_updated_at && Date.now() - new Date(wardrobeGap.wardrobe_gap_updated_at).getTime() > 30 * 86400000 &&
          <p className="look-meta">⏰ Essas sugestões têm mais de 30 dias. Atualize para ver o que mudou e as tendências novas.</p>}
        <form action={generateWardrobeGaps}>
          <input type="hidden" name="return_path" value="/looks?comprar=1" />
          <SubmitButton disabled={aiRemaining === 0} pendingText="Analisando seu closet...">{wardrobeGap?.wardrobe_gap_updated_at ? "Atualizar sugestões de compra" : "Ver o que vale comprar"}</SubmitButton>
        </form>
        {aiRemaining === 0 && aviso}
      </details>
      {listas.descartados.length > 0 && aba !== "descartados" && <Link href="/looks?aba=descartados" className="sc-gaveta">
        <span>🗂️ Descartados ({listas.descartados.length})<small>Dá para restaurar</small></span><span aria-hidden="true">›</span>
      </Link>}
    </>}
  </main>;
}
