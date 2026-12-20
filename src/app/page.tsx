import { SUPPORT_URL, SUPPORT_PHONE, WAITLIST_URL, FORGOT_URL, ADMIN_HELP_URL } from "@/components/support";
import { register, login } from "@/server/auth-actions";
import { getPool } from "@/server/db";
const LOGIN_ERRORS = ["credentials", "blocked", "trial_expired", "wait"];
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string; ref?: string; cupom?: string; conta?: string }> }) {
  const { error, ref, cupom, conta } = await searchParams;
  const cupomOk = /^[A-Za-z0-9_-]{3,32}$/.test(cupom || "") ? cupom!.toLowerCase() : "";
  const registerError = error && !LOGIN_ERRORS.includes(error) ? error : null;
  let inviteOnly = true;
  try { inviteOnly = (await getPool().query("SELECT get_signup_mode() m")).rows[0]?.m === "INVITE"; } catch { /* na dúvida, por convite */ }
  return <main className="shell landing">
    <header className="brand-bar"><span className="brand-mark" aria-hidden="true">CI</span><span className="brand-name">Closet Inteligente</span></header>
    <section className="hero">
      <span className="eyebrow">Seu estilo, organizado</span>
      <h1>Um closet que conhece você.</h1>
      <hr className="hero-rule" />
      <p>Comece com seu perfil e receba uma experiência feita para o seu jeito.</p>
      <p>Não é só um closet: é um estilo que evolui com você -- looks pensados pro seu dia, sugestões que melhoram com o uso, e recompensas por continuar ativa (créditos de bônus no cadastro, em marcos de uso e quando você indica uma amiga).</p>
    </section>
    {conta === "excluida" && <p role="status" className="trial-banner">Sua conta e os seus dados foram excluídos. Obrigada por ter passado por aqui. Se um dia quiser voltar, é só criar uma conta nova.</p>}
    <div className="cards">
      <form action={register} className="card" id="criar-conta">
        <h2>Criar conta</h2>
        {registerError && <p role="alert">{registerError}</p>}
        <label>Seu nome<input name="name" required /></label>
        <label>E-mail<input name="email" type="email" required /></label>
        <label>Seu WhatsApp (com DDD)<input name="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="81 98888-7777" required /></label>
        <p className="look-meta">Usamos só para te dar as boas-vindas e tirar dúvidas pelo WhatsApp, com a Aura, nossa assistente.</p>
        <label>Senha<input name="password" type="password" minLength={6} required /></label>
        <label>Código de indicação (opcional)<input name="referral_code" defaultValue={ref || ""} placeholder="Se uma amiga te indicou, cole aqui" /></label>
        {inviteOnly && <p className="look-meta">Cadastro disponível só para quem recebeu um <strong>código de convite</strong>. Ainda não tem? <a href={WAITLIST_URL} target="_blank" rel="noreferrer">Entre na lista de espera pelo WhatsApp</a>.</p>}
        <label>{inviteOnly ? "Código de convite" : "Código de teste (opcional)"}<input name="offer_code" defaultValue={cupomOk} required={inviteOnly} placeholder={inviteOnly ? "Cole aqui o código que você recebeu" : "Se recebeu um código da equipe, cole aqui"} autoCapitalize="none" autoCorrect="off" /></label>
        <label className="checkbox"><input type="checkbox" name="terms" required /> Li e aceito os <a href="/termos" target="_blank">Termos de Uso</a> e a <a href="/privacidade" target="_blank">Política de Privacidade</a>.</label>
        <button>Criar meu Closet</button>
      </form>
      <form action={login} className="card secondary">
        <h2>Já tenho conta</h2>
        {error === "credentials" && <p role="alert">E-mail ou senha inválidos.</p>}
        {error === "wait" && <p role="alert">Muitas tentativas seguidas. Por segurança, aguarde alguns minutos e tente de novo.</p>}
        {error === "blocked" && <p role="alert">Acesso bloqueado. Fale com a administradora pelo botão abaixo.</p>}
        <label>E-mail<input name="email" type="email" required autoComplete="username" /></label>
        <label>Senha<input name="password" type="password" required autoComplete="current-password" /></label>
        <button>Entrar</button>
        <p className="look-meta"><a href={FORGOT_URL} target="_blank" rel="noreferrer">Esqueci minha senha</a> · <a href={ADMIN_HELP_URL} target="_blank" rel="noreferrer">Falar com a administradora</a></p>
        <p className="look-meta">Esqueceu a senha? Chame a administradora pelo WhatsApp com o e-mail do seu cadastro: ela gera uma senha temporária para você entrar e trocar depois.</p>
      </form>
    </div>
    <footer className="landing-foot"><span>© Closet Inteligente</span><a href="/termos">Termos de Uso</a><a href="/privacidade">Privacidade</a><a href={SUPPORT_URL} target="_blank" rel="noreferrer">Suporte</a></footer>
  </main>;
}
