import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPool } from "@/server/db";
import { withProfile } from "@/server/profile-session";
import { register, login } from "@/server/auth-actions";
import { startExtraPix } from "@/server/extras-actions";
import { reconcileExtraPix } from "@/server/billing-sync";
import { brl, closetDays, consultoriaPrice, extraPricing, myConsultoria, type Extra } from "@/server/extras";
import { SUPPORT_URL, FORGOT_URL } from "@/components/support";
import AutoRefresh from "@/components/auto-refresh";
import SubmitButton from "@/components/submit-button";

type Slug = "colorimetria" | "consultoria";

const TEXTO = {
  colorimetria: {
    titulo: "Descubra as cores que iluminam você",
    sub: "Colorimetria pessoal a partir da sua foto e dos seus traços, cruzada com as roupas que você já tem.",
    fotos: ["retrato"],
    recebe: ["Sua estação, subtom, contraste e intensidade", "A sua paleta de cores, com os neutros que funcionam", "Metais, maquiagem e combinações que favorecem você", "Como usar, com estratégia, as cores que favorecem menos"],
    passos: ["Crie o seu acesso", "Pague no Pix", "Envie a foto e responda as perguntas", "Receba a sua cartela na hora"],
  },
  consultoria: {
    titulo: "Consultoria de imagem feita para você, não para qualquer pessoa",
    sub: "Partimos das suas medidas, da sua rotina, do que você quer transmitir e das roupas que já tem. Uma profissional revisa tudo antes de chegar até você.",
    fotos: ["trabalho", "evento", "casual"],
    recebe: ["Colorimetria completa (incluída)", "Seu estilo e a sua silhueta, explicando de onde saiu cada conclusão", "Cortes de cabelo, decotes, óculos e acessórios para o seu rosto", "Modelagens e comprimentos para as suas proporções", "Looks com as SUAS peças, para as suas ocasiões", "Triagem do guarda-roupa: o que manter, o que ajustar e o que desapegar", "O que comprar (dentro do seu orçamento) e um plano de 4 semanas", "Uma rodada de ajustes em até 15 dias, para tirar dúvidas ou trocar um look"],
    passos: ["Crie o seu acesso e pague no Pix", "Faça a Colorimetria e cadastre pelo menos 15 peças", "Responda as perguntas e envie as fotos", "Em até 5 dias úteis a profissional entrega o seu dossiê"],
  },
} as const;

export const metadata: Metadata = { title: "Colorimetria e Consultoria de Imagem | Closet Inteligente" };

export default async function Comprar({ params, searchParams }: { params: Promise<{ produto: string }>; searchParams: Promise<{ error?: string }> }) {
  const { produto } = await params;
  if (produto !== "colorimetria" && produto !== "consultoria") notFound();
  const slug = produto as Slug;
  const product = slug.toUpperCase() as Extra;
  const { error } = await searchParams;
  const t = TEXTO[slug];

  const logged = await withProfile(async (c, userId) => {
    let pend = (await c.query("SELECT * FROM extra_my_pending_charge($1,$2)", [userId, product])).rows[0] || null;
    if (await reconcileExtraPix(c, pend)) pend = (await c.query("SELECT * FROM extra_my_pending_charge($1,$2)", [userId, product])).rows[0] || null;
    let owned: boolean;
    if (product === "CONSULTORIA") owned = !!(await myConsultoria(c, userId));
    else { const s = (await c.query("SELECT status FROM my_module_status($1,'COLORIMETRIA')", [userId])).rows[0]?.status; owned = !!s && s !== "NAO_ADQUIRIDA"; }
    const price = product === "CONSULTORIA" ? await consultoriaPrice(c, userId) : { price_cents: (await extraPricing(c, product)).price_cents, discount_cents: 0 };
    const onboarded = !!(await c.query("SELECT 1 FROM profiles WHERE user_id=$1 AND onboarding_completed", [userId])).rows[0];
    const until = (await c.query("SELECT status, trial_ends_at FROM my_subscription($1)", [userId])).rows[0];
    return { pend, owned, price, onboarded, until, dias: await closetDays(c, product) };
  }, { allowSuspended: true });

  const publico = logged ? null : {
    price: Number((await getPool().query("SELECT price_cents FROM extra_price_info($1)", [product])).rows[0]?.price_cents || 0),
    dias: Number((await getPool().query("SELECT extra_closet_days($1) n", [product])).rows[0]?.n || 0),
  };
  const preco = logged ? logged.price.price_cents : publico!.price;
  const dias = logged ? logged.dias : publico!.dias;
  const pix = logged?.pend && logged.pend.kind === "PIX" && logged.pend.status === "pending" && (!logged.pend.pix_expires_at || new Date(logged.pend.pix_expires_at) > new Date()) ? logged.pend : null;
  const brinde = logged?.until?.status === "TRIAL" && logged.until.trial_ends_at && new Date(logged.until.trial_ends_at) > new Date() ? new Date(logged.until.trial_ends_at).toLocaleDateString("pt-BR") : "";

  return <main className="shell narrow vd">
    <header className="brand-bar"><span className="brand-mark" aria-hidden="true">CI</span><span className="brand-name">Closet Inteligente</span></header>
    <h1>{t.titulo}</h1>
    <p className="vd-sub">{t.sub}</p>
    {error && <p role="alert" className="trial-banner">{error}</p>}

    {logged?.owned ? <section className="card">
      <h2>Liberado na sua conta ✓</h2>
      {brinde && <p>O seu closet está liberado até <strong>{brinde}</strong>.</p>}
      <div className="action-row">
        {!logged.onboarded && <Link href="/onboarding" className="active">1º Montar meu perfil</Link>}
        <Link href={`/${slug}`} className={logged.onboarded ? "active" : ""}>{slug === "consultoria" ? "Começar a consultoria" : "Abrir a Colorimetria"}</Link>
        <Link href="/closet">Cadastrar peças</Link>
      </div>
    </section> : pix ? <section className="card">
      <h2>Pague {brl(pix.amount_cents)} no Pix</h2>
      <p>Escaneie o QR code ou copie o código no app do seu banco. Esta tela se atualiza sozinha quando o pagamento for confirmado.</p>
      {pix.pix_qr_code_base64 && <img src={`data:image/png;base64,${pix.pix_qr_code_base64}`} alt="QR code Pix" className="vd-qr" />}
      {pix.pix_qr_code && <textarea readOnly defaultValue={pix.pix_qr_code} rows={3} style={{ width: "100%", fontSize: 12 }} aria-label="Código Pix copia e cola" />}
      <p className="action-row"><a href={`/comprar/${slug}`}>Já paguei, atualizar</a></p>
      <AutoRefresh everyMs={6000} times={100} />
    </section> : <>
      <section className="card vd-preco">
        <p className="vd-valor">{brl(preco)}</p>
        <p>Pagamento único no Pix.{logged && logged.price.discount_cents > 0 && ` Já descontamos ${brl(logged.price.discount_cents)} da sua Colorimetria.`}</p>
        {dias > 0 && <p className="vd-brinde">🎁 De brinde: {dias} dias do Closet Inteligente</p>}
        {logged ? <form action={startExtraPix}><input type="hidden" name="product" value={product} /><SubmitButton pendingText="Gerando Pix...">Pagar com Pix</SubmitButton></form>
          : <a href="#criar" className="cs-cta">Quero a minha</a>}
      </section>
    </>}

    <div className={`vd-fotos n${t.fotos.length}`}>{t.fotos.map((f) => <img key={f} src={`/consultoria/${f}.jpg`} alt="Imagem ilustrativa" />)}</div>
    <p className="look-meta">Imagens ilustrativas.</p>

    <section className="card"><h2>O que você recebe</h2><ul className="cs-lista">{t.recebe.map((r) => <li key={r}>{r}</li>)}</ul></section>
    <section className="card"><h2>Como funciona</h2><ol className="cs-lista">{t.passos.map((r) => <li key={r}>{r}</li>)}</ol>
      <p className="look-meta">Desistiu? Em até 7 dias da compra devolvemos o valor. É só <a href={SUPPORT_URL} target="_blank" rel="noreferrer">falar com o suporte</a>.</p>
    </section>

    <p className="look-meta vd-outro">{slug === "colorimetria"
      ? <>Quer ir além das cores? A <Link href="/comprar/consultoria">Consultoria de imagem</Link> já inclui a Colorimetria.</>
      : <>Só quer saber as suas cores? Veja a <Link href="/comprar/colorimetria">Colorimetria pessoal</Link>.</>}</p>

    {!logged && <>
      <form action={register} className="card" id="criar">
        <h2>Crie o seu acesso</h2>
        <input type="hidden" name="produto" value={slug} />
        <label>Seu nome<input name="name" autoComplete="name" required /></label>
        <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
        <label>Seu WhatsApp (com DDD)<input name="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="81 98888-7777" required /></label>
        <label>Senha<input name="password" type="password" autoComplete="new-password" minLength={6} required /></label>
        <label className="checkbox"><input type="checkbox" name="terms" required /><span>Li e aceito os <a href="/termos" target="_blank">Termos de Uso</a> e a <a href="/privacidade" target="_blank">Política de Privacidade</a>.</span></label>
        <SubmitButton pendingText="Criando...">Criar acesso e pagar</SubmitButton>
      </form>
      <details className="card">
        <summary>Já tenho conta</summary>
        <form action={login}>
          <input type="hidden" name="destino" value={`/comprar/${slug}`} />
          <label>E-mail<input name="email" type="email" required autoComplete="username" /></label>
          <label>Senha<input name="password" type="password" required autoComplete="current-password" /></label>
          <button>Entrar</button>
          <p className="look-meta"><a href={FORGOT_URL} target="_blank" rel="noreferrer">Esqueci minha senha</a></p>
        </form>
      </details>
    </>}
    <footer className="landing-foot"><span>© Closet Inteligente</span><a href="/termos">Termos de Uso</a><a href="/privacidade">Privacidade</a></footer>
  </main>;
}
