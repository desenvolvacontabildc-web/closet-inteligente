import { kidCloset } from "@/server/closet-type";
import { redirect } from "next/navigation";
import { withProfile } from "@/server/profile-session";
import { generateColorimetria, saveColorStep, restartColorimetria } from "@/server/style-actions";
import SubmitButton from "@/components/submit-button";
import ColorRoulette from "@/components/color-roulette";
import { startExtraPix } from "@/server/extras-actions";
import {
  CABELO_OPCOES, TINGIDO_OPCOES, OLHOS_OPCOES, BRONZEAMENTO_OPCOES,
  PROFUNDIDADE_PELE_SWATCHES, BRANCO_SWATCHES, METAL_SWATCHES,
  SUBTOM_OPCOES, INTENSIDADE_OPCOES, CONTRASTE_OPCOES,
  CORES_PALETA, NEUTROS_PALETA,
} from "@/server/color-options";

const TOTAL_STEPS = 8;

function Chips({ name, options, defaultValue }: { name: string; options: any[]; defaultValue?: string }) {
  return <div className="chip-group">
    {options.map((o: any) => {
      const value = typeof o === "string" ? o : o.value;
      const label = typeof o === "string" ? o : o.label;
      return <label key={value} className="chip">
        <input type="radio" name={name} value={value} defaultChecked={defaultValue === value} />
        <span>{label}</span>
      </label>;
    })}
  </div>;
}

function StrategyCards({ name, options, defaultValue }: { name: string; options: any[]; defaultValue?: string }) {
  return <>{options.map((o: any) => (
    <label key={o.value} className="strategy-card">
      <input type="radio" name={name} value={o.value} defaultChecked={defaultValue === o.value} />
      <strong>{o.label}</strong> — {o.desc}
    </label>
  ))}</>;
}

function ColorPicker({ name, options, defaultValue, defaultValues, multiple }: { name: string; options: any[]; defaultValue?: string; defaultValues?: string[]; multiple?: boolean }) {
  const selected = new Set(defaultValues || []);
  return <div className="swatches">
    {options.map((o: any) => {
      const checked = multiple ? selected.has(o.value) : defaultValue === o.value;
      return <label key={o.value} className="swatch">
        <input type={multiple ? "checkbox" : "radio"} name={name} value={o.value} defaultChecked={checked} />
        {o.hex ? <span style={{ background: o.hex }} /> : <span className="ph">?</span>}
        {o.label}
      </label>;
    })}
  </div>;
}

function Progress({ step }: { step: number }) {
  return <div className="step-progress">
    {Array.from({ length: TOTAL_STEPS }).map((_, i) => <span key={i} className={i < step ? "done" : ""} />)}
  </div>;
}

function wrap(step: number, title: string, body: any, error?: string) {
  return <main className="shell narrow">
    <div className="top"><span className="eyebrow">COLORIMETRIA</span><a href="/cuidese">Sair</a></div>
    <Progress step={step - 1} />
    {error && <p role="alert" className="trial-banner">{error}</p>}
    <h1>{title}</h1>
    <form action={saveColorStep} className="form">
      <input type="hidden" name="step" value={step} />
      {body}
      <SubmitButton pendingText="Salvando...">Continuar</SubmitButton>
    </form>
  </main>;
}

function normalize(s: string): string {
  return (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}
function colorTokens(name: string): string[] {
  return normalize(name).split(/[\s/–-]+/).filter((w) => w.length > 2);
}

/** Aceita qualquer coisa em `items` (defensivo contra dossiê salvo em formato antigo, que
 * tinha campos como texto corrido em vez de lista de {name,hex}) -- nunca deixa a página
 * quebrar por causa de um dado fora do formato esperado. */
function asArray(items: any): any[] {
  return Array.isArray(items) ? items : [];
}
function asColorArray(items: any): any[] {
  return asArray(items).filter((c: any) => c && typeof c === "object" && typeof c.hex === "string");
}
function ColorSection({ title, items }: { title: string; items?: any }) {
  const arr = asColorArray(items);
  if (arr.length === 0) return null;
  return <div className="color-section">
    <h3>{title}</h3>
    <div className="swatches">
      {arr.map((c, i) => <div key={i} className="swatch-display"><span style={{ background: c.hex }} />{c.name}</div>)}
    </div>
  </div>;
}

function ResultsView({ dossier, profile, closetItems, error }: any) {
  const melhores = dossier.melhores_cores && typeof dossier.melhores_cores === "object" && !Array.isArray(dossier.melhores_cores) ? dossier.melhores_cores : {};
  const allFavorable: any[] = ([] as any[]).concat(
    asColorArray(melhores.neutros), asColorArray(melhores.claras), asColorArray(melhores.medias), asColorArray(melhores.profundas), asColorArray(melhores.destaque), asColorArray(melhores.proximas_rosto),
  );
  const favorableTokens = new Set(allFavorable.flatMap((c) => colorTokens(c.name)));
  const itemTokenSets = closetItems.map((it: any) => ({ it, tokens: new Set([...colorTokens(it.color || ""), ...colorTokens(it.name || "")]) }));
  const closetMatches = itemTokenSets.filter(({ tokens }: any) => [...tokens].some((t) => favorableTokens.has(t))).map(({ it }: any) => it);
  const allTokensInCloset = new Set(itemTokenSets.flatMap(({ tokens }: any) => [...tokens]));
  const gaps = allFavorable.filter((c) => !colorTokens(c.name).some((t) => allTokensInCloset.has(t)));
  const neutralHexes = new Set(asColorArray(melhores.neutros).map((c: any) => String(c.hex).toLowerCase()));
  const paletteForRoulette = Array.from(new Map(allFavorable.filter((c: any) => /^#[0-9a-f]{6}$/i.test(String(c.hex).trim())).map((c: any) => [String(c.hex).trim().toLowerCase(), c])).values()).map((c: any) => ({
    name: String(c.name || c.hex), hex: String(c.hex), neutral: neutralHexes.has(String(c.hex).toLowerCase()), tokens: colorTokens(c.name || ""),
  }));
  const piecesForRoulette = itemTokenSets.map(({ it, tokens }: any) => ({ id: it.id, name: it.name, category: it.category, photoId: it.photo_id || null, tokens: [...tokens] }));

  return <main className="shell narrow">
    <a href="/cuidese">← Cuide-se</a>
    <h1>Sua colorimetria</h1>
    {error && <p role="alert" className="trial-banner">{error}</p>}
    <section className="card">
      {dossier.estacao && <p className="eyebrow">{dossier.estacao}</p>}
      <p><strong>Subtom:</strong> {dossier.subtom}{dossier.confidence && ` · confiança ${dossier.confidence}`}</p>
      {dossier.profundidade && <p><strong>Profundidade:</strong> {dossier.profundidade}</p>}
      {dossier.intensidade && <p><strong>Intensidade:</strong> {dossier.intensidade}</p>}
      {dossier.contraste && <p><strong>Contraste:</strong> {dossier.contraste}</p>}
      {dossier.reasoning && <p>{dossier.reasoning}</p>}
    </section>

    <h2>Suas melhores cores</h2>
    <ColorSection title="Neutros recomendados" items={melhores.neutros} />
    <ColorSection title="Cores claras" items={melhores.claras} />
    <ColorSection title="Cores médias" items={melhores.medias} />
    <ColorSection title="Cores profundas" items={melhores.profundas} />
    <ColorSection title="Cores de destaque" items={melhores.destaque} />
    <ColorSection title="Interessantes perto do rosto" items={melhores.proximas_rosto} />
    <ColorSection title="Metais" items={dossier.metais} />

    {paletteForRoulette.length >= 4 && <>
      <h2>Roleta de combinações</h2>
      <ColorRoulette colors={paletteForRoulette} pieces={piecesForRoulette} />
    </>}

    {asArray(dossier.combinacoes_recomendadas).length > 0 && <div className="color-section">
      <h3>Combinações recomendadas</h3>
      {asArray(dossier.combinacoes_recomendadas).map((combo: any, i: number) => (
        <div key={i} className="combo-card">
          <div className="dots">{asColorArray(combo?.cores).map((c: any, j: number) => <span key={j} style={{ background: c.hex }} />)}</div>
          <p>{asColorArray(combo?.cores).map((c: any) => c.name).join(" + ")}{combo?.nota ? ` — ${combo.nota}` : ""}</p>
        </div>
      ))}
    </div>}

    {asColorArray(dossier.cores_com_estrategia).length > 0 && <div className="color-section">
      <h3>Cores para usar com mais estratégia</h3>
      <p className="hint">Não são cores proibidas -- só pedem mais cuidado perto do rosto.</p>
      {asColorArray(dossier.cores_com_estrategia).map((c: any, i: number) => (
        <div key={i} className="strategy-swatch">
          <span className="dot" style={{ background: c.hex }} />
          <p><strong>{c.name}</strong>{c.nota ? ` — ${c.nota}` : ""}</p>
        </div>
      ))}
    </div>}

    {(dossier.orientacao_maquiagem || dossier.orientacao_cabelo) && <section className="card">
      {dossier.orientacao_maquiagem && <p><strong>Maquiagem:</strong> {dossier.orientacao_maquiagem}</p>}
      {dossier.orientacao_cabelo && <p><strong>Cabelo:</strong> {dossier.orientacao_cabelo}</p>}
    </section>}

    {dossier.notes && <p className="look-meta">{dossier.notes}</p>}
    {profile.photo_consent_at && <p><small>Autorização de uso da foto registrada em {new Date(profile.photo_consent_at).toLocaleString("pt-BR")}.</small></p>}

    {(asColorArray(dossier.preferencias_pessoais?.favoritas).length > 0 || asColorArray(dossier.preferencias_pessoais?.evitar).length > 0 || asColorArray(dossier.preferencias_pessoais?.neutros_favoritos).length > 0) && <>
      <h2>Suas preferências pessoais</h2>
      <p className="hint">Isto é só o que você disse que gosta -- não é o veredito da sua colorimetria (que está em "Suas melhores cores" acima). Pode ser diferente, e tudo bem.</p>
      <ColorSection title="Cores favoritas" items={dossier.preferencias_pessoais?.favoritas} />
      <ColorSection title="Prefere evitar" items={dossier.preferencias_pessoais?.evitar} />
      <ColorSection title="Neutros favoritos" items={dossier.preferencias_pessoais?.neutros_favoritos} />
    </>}

    <h2>Sua colorimetria × seu closet</h2>
    <details className="card closet-match">
      <summary>
        <span>{closetMatches.length} peça{closetMatches.length === 1 ? "" : "s"} do seu closet na sua paleta</span>
        <small>Toque para abrir a lista</small>
      </summary>
      {closetMatches.length > 0 ? <div className="match-grid">
        {closetMatches.map((it: any) => (
          <a key={it.id} href={`/closet/${it.id}`} className="match-tile" title={it.name}>
            {it.photo_id ? <img src={`/api/closet/photos/${it.photo_id}?w=240`} loading="lazy" decoding="async" alt={it.name} /> : <span className="look-thumb-placeholder">✦</span>}
            {it.name}
          </a>
        ))}
      </div> : <p className="look-meta match-note">Nenhuma peça do closet bateu claramente com as cores da sua paleta pelo nome/cor cadastrados. Isso pode só significar que a cor não está bem descrita no cadastro.</p>}
    </details>

    {gaps.length > 0 && <div className="color-section">
      <h3>Possíveis lacunas</h3>
      <p className="hint">Cores da sua paleta que ainda não aparecem no seu closet:</p>
      <div className="swatches">{gaps.map((c, i) => <div key={i} className="swatch-display"><span style={{ background: c.hex }} />{c.name}</div>)}</div>
    </div>}

    <form action={restartColorimetria}><SubmitButton className="link" pendingText="Preparando...">Refazer minha colorimetria</SubmitButton></form>
  </main>;
}

export default async function Colorimetria({ searchParams }: { searchParams: Promise<{ error?: string; step?: string }> }) {
  if (await kidCloset()) return <main className="shell narrow"><a href="/home">← Início</a><h1>"Colorimetria pessoal"</h1><p>Este recurso é para closets feminino e masculino. No closet infantil ele fica desativado, para cuidar da privacidade das crianças.</p></main>;
  const { error, step: stepRaw } = await searchParams;
  const step = Number(stepRaw || 0);
  const data = await withProfile(async (c, userId) => {
    const mod = (await c.query("SELECT status,origin FROM my_module_status($1,'COLORIMETRIA')", [userId])).rows[0];
    const status = mod?.status || "NAO_ADQUIRIDA";
    const profile = (await c.query("SELECT subtom,favorable_colors,avoid_colors,notes,dossier,answers,photo_consent_at,updated_at FROM style_profiles WHERE user_id=$1", [userId])).rows[0] || null;
    let closetItems: any[] = [];
    if (status === "CONCLUIDA") {
      closetItems = (await c.query(
        `SELECT ci.id,ci.name,ci.category,ci.color,
          (SELECT p.id FROM closet_item_photos p WHERE p.item_id=ci.id ORDER BY p.created_at DESC LIMIT 1) AS photo_id
         FROM closet_items ci WHERE ci.status='ACTIVE'`,
      )).rows;
    }
    return { status, profile, closetItems };
  }, { allowSuspended: true });
  if (!data) redirect("/");
  const { status, profile, closetItems } = data;
  const answers = profile?.answers || {};
  const dossier = profile?.dossier && Object.keys(profile.dossier).length > 0 ? profile.dossier : null;

  if (status === "NAO_ADQUIRIDA") {
    return <main className="shell narrow">
      <a href="/cuidese">← Cuide-se</a>
      <h1>Colorimetria pessoal</h1>
      <p>Um questionário visual rápido (e, se quiser, uma foto) pra descobrir as cores que mais favorecem você -- com cruzamento com o que você já tem no closet.</p>
      {error && <p role="alert" className="trial-banner">{error}</p>}
      <div className="trial-banner"><p>Experiência avulsa, liberação única (não é recurso mensal): <strong>R$ 59,90</strong>, pagamento único.</p></div>
      <form action={startExtraPix}><input type="hidden" name="product" value="COLORIMETRIA" /><SubmitButton pendingText="Gerando Pix...">Comprar a Colorimetria no Pix</SubmitButton></form>
      <p className="look-meta">Pagamento único. A liberação é automática depois do Pix. <a href="/assinatura/extras#colorimetria">Ver detalhes</a></p>
    </main>;
  }

  if (status === "CONCLUIDA") {
    const hasNewFormat = dossier && dossier.melhores_cores && typeof dossier.melhores_cores === "object" && !Array.isArray(dossier.melhores_cores);
    if (hasNewFormat) return <ResultsView dossier={dossier} profile={profile} closetItems={closetItems} error={error} />;
    if (dossier) {
      return <main className="shell narrow">
        <a href="/cuidese">← Cuide-se</a>
        <h1>Colorimetria pessoal</h1>
        {error && <p role="alert" className="trial-banner">{error}</p>}
        <div className="trial-banner"><p>Atualizamos a Colorimetria com um questionário visual novo e paleta de cores reais (não só texto). Sua última análise foi feita na versão anterior -- refaça rapidinho pra ver sua paleta com as cores de verdade.</p></div>
        <form action={restartColorimetria}><SubmitButton pendingText="Preparando...">Refazer minha colorimetria</SubmitButton></form>
      </main>;
    }
    return <main className="shell narrow"><a href="/cuidese">← Cuide-se</a><h1>Colorimetria pessoal</h1><p>Resultado concluído anteriormente, mas sem dossiê detalhado salvo.</p></main>;
  }

  if (!step || step < 1) {
    return <main className="shell narrow">
      <a href="/cuidese">← Cuide-se</a>
      <h1>Vamos descobrir sua paleta de cores</h1>
      <p>Um questionário curto e visual -- quase tudo é só marcar a opção. No final, você pode (se quiser) enviar uma foto pra complementar. É uma estimativa por IA, não substitui uma análise presencial de uma colorista profissional.</p>
      {error && <p role="alert" className="trial-banner">{error}</p>}
      <a href="/colorimetria?step=1"><button>Começar</button></a>
    </main>;
  }

  if (step === 1) return wrap(1, "Seu cabelo", <>
    <label>Cor natural do seu cabelo</label>
    <Chips name="cabelo_natural" options={CABELO_OPCOES} defaultValue={answers.cabelo_natural} />
    <label>Seu cabelo está tingido hoje?</label>
    <Chips name="cabelo_tingido" options={TINGIDO_OPCOES} defaultValue={answers.cabelo_tingido} />
    <label>Se tingiu, qual cor está usando agora? (opcional)<input name="cabelo_atual_cor" defaultValue={answers.cabelo_atual_cor || ""} /></label>
  </>, error);

  if (step === 2) return wrap(2, "Olhos e reação ao sol", <>
    <label>Cor dos seus olhos</label>
    <Chips name="olhos" options={OLHOS_OPCOES} defaultValue={answers.olhos} />
    <label>Como sua pele reage ao sol?</label>
    <Chips name="bronzeamento" options={BRONZEAMENTO_OPCOES} defaultValue={answers.bronzeamento} />
  </>, error);

  if (step === 3) return wrap(3, "Profundidade da sua pele", <>
    <p>Escolha o tom mais parecido com o seu.</p>
    <ColorPicker name="profundidade_pele" options={PROFUNDIDADE_PELE_SWATCHES} defaultValue={answers.profundidade_pele} />
  </>, error);

  if (step === 4) return wrap(4, "Branco e metais", <>
    <label>Perto do rosto, o que mais combina com você?</label>
    <ColorPicker name="branco_pref" options={[...BRANCO_SWATCHES, { value: "nao_sei", label: "Não sei", hex: null }]} defaultValue={answers.branco_pref} />
    <label>Qual metal de joia mais harmoniza com você?</label>
    <ColorPicker name="metal_pref" options={[...METAL_SWATCHES, { value: "ambos", label: "Ambos", hex: null }, { value: "nao_sei", label: "Não sei", hex: null }]} defaultValue={answers.metal_pref} />
  </>, error);

  if (step === 5) return wrap(5, "Subtom, intensidade e contraste", <>
    <label>Qual subtom você acha que tem?</label>
    <Chips name="subtom_autodeclarado" options={SUBTOM_OPCOES} defaultValue={answers.subtom_autodeclarado} />
    <label>Comparando com outras pessoas, seu cabelo, pele e olhos (a cor natural, não a roupa) parecem...</label>
    <StrategyCards name="intensidade_pref" options={INTENSIDADE_OPCOES} defaultValue={answers.intensidade_pref} />
    <label>Qual contraste você percebe entre seu cabelo, pele e olhos?</label>
    <StrategyCards name="contraste_pref" options={CONTRASTE_OPCOES} defaultValue={answers.contraste_pref} />
  </>, error);

  if (step === 6) return wrap(6, "Cores que iluminam seu rosto", <>
    <p>Marque as cores que você sente que te iluminam, quando usadas perto do rosto.</p>
    <ColorPicker name="cores_iluminam" options={CORES_PALETA} defaultValues={answers.cores_iluminam || []} multiple />
  </>, error);

  if (step === 7) return wrap(7, "Cores que não favorecem tanto", <>
    <p>Marque as cores que você sente que não favorecem tanto perto do rosto.</p>
    <ColorPicker name="cores_nao_favorecem" options={CORES_PALETA} defaultValues={answers.cores_nao_favorecem || []} multiple />
  </>, error);

  if (step === 8) return wrap(8, "Suas preferências", <>
    <label>Cores favoritas (só por gosto pessoal)</label>
    <ColorPicker name="cores_favoritas" options={CORES_PALETA} defaultValues={answers.cores_favoritas || []} multiple />
    <label>Cores que você prefere evitar (só por gosto, não precisa ter a ver com o que fica bem)</label>
    <ColorPicker name="cores_evitar_preferencia" options={CORES_PALETA} defaultValues={answers.cores_evitar_preferencia || []} multiple />
    <label>Neutros favoritos</label>
    <ColorPicker name="neutros_favoritos" options={NEUTROS_PALETA} defaultValues={answers.neutros_favoritos || []} multiple />
  </>, error);

  return <main className="shell narrow">
    <div className="top"><span className="eyebrow">COLORIMETRIA</span><a href="/cuidese">Sair</a></div>
    <Progress step={TOTAL_STEPS} />
    {error && <p role="alert" className="trial-banner">{error}</p>}
    <h1>Revisar e descobrir sua paleta</h1>
    <p>Questionário completo! Se quiser, envie também uma foto (rosto e/ou pulso, luz natural, sem filtro, sem maquiagem pesada) pra complementar -- é opcional, e a foto não fica salva depois da análise.</p>
    <form action={generateColorimetria} encType="multipart/form-data" className="form">
      <label>Foto (opcional)<input type="file" name="photo" accept="image/*" /></label>
      <label className="checkbox"><input type="checkbox" name="consent" /> Autorizo o uso desta foto pela IA, só para esta análise.</label>
      <SubmitButton pendingText="Descobrindo sua paleta... (pode levar até 20s, um pouco mais se enviar foto)">Descobrir minha paleta</SubmitButton>
    </form>
    <a href={`/colorimetria?step=${TOTAL_STEPS}`}>← Voltar</a>
  </main>;
}
