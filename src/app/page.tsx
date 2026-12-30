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
  const abaEntrar = !!error && LOGIN_ERRORS.includes(error);
  const gratis = !cupomOk;
  return <main className="shell landing ent">
    <header className="brand-bar"><span className="brand-mark" aria-hidden="true">CI</span><span className="brand-name">Closet Inteligente</span></header>
    <h1 className="ent-titulo">Seu armário vira look em segundos.</h1>
    <p className="ent-sub">Cadastre suas peças, receba looks prontos para o seu dia e descubra o que combina com você.</p>
    <div className="ent-fotos">{[1, 2, 3].map((n) => <img key={n} src={`/apresentacao/look-${n}.jpg`} alt="Exemplo de look montado no Closet Inteligente" />)}</div>
    {conta === "excluida" && <p role="status" className="trial-banner">Sua conta e os seus dados foram excluídos. Obrigada por ter passado por aqui. Se um dia quiser voltar, é só criar uma conta nova.</p>}
    <div className="ent-caixa">
      <input type="radio" name="ent-aba" id="ent-criar" defaultChecked={!abaEntrar} />
      <input type="radio" name="ent-aba" id="ent-entrar" defaultChecked={abaEntrar} />
      <div className="ent-abas">
        <label htmlFor="ent-criar">{gratis ? "Criar conta grátis" : "Criar conta"}</label>
        <label htmlFor="ent-entrar">Entrar</label>
      </div>
      <form action={register} className="card ent-form-criar" id="criar-conta">
        <h2 className="so-leitor">Criar conta</h2>
        {registerError && <p role="alert">{registerError}</p>}
        <label>Seu nome<input name="name" autoComplete="name" required /></label>
        <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
        <label>Seu WhatsApp (com DDD)<input name="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="81 98888-7777" required /></label>
        <p className="look-meta">Usamos só para as boas-vindas e para tirar dúvidas com a Aura, nossa assistente.</p>
        <label>Senha<input name="password" type="password" autoComplete="new-password" minLength={6} required /></label>
        {inviteOnly && <>
          <p className="look-meta">Cadastro disponível só para quem recebeu um <strong>código de convite</strong>. Ainda não tem? <a href={WAITLIST_URL} target="_blank" rel="noreferrer">Entre na lista de espera pelo WhatsApp</a>.</p>
          <label>Código de convite<input name="offer_code" defaultValue={cupomOk} required placeholder="Cole aqui o código que você recebeu" autoCapitalize="none" autoCorrect="off" /></label>
        </>}
        <details className="ent-codigo" open={!!(ref || (!inviteOnly && cupomOk))}>
          <summary>{inviteOnly ? "Tenho um código de indicação" : "Tenho um código de indicação ou convite"}</summary>
          <label>Código de indicação (opcional)<input name="referral_code" defaultValue={ref || ""} placeholder="Se uma amiga te indicou, cole aqui" autoCapitalize="none" autoCorrect="off" /></label>
          {!inviteOnly && <label>Código de teste (opcional)<input name="offer_code" defaultValue={cupomOk} placeholder="Se recebeu um código da equipe, cole aqui" autoCapitalize="none" autoCorrect="off" /></label>}
        </details>
        <label className="checkbox"><input type="checkbox" name="terms" required /><span>Li e aceito os <a href="/termos" target="_blank">Termos de Uso</a> e a <a href="/privacidade" target="_blank">Política de Privacidade</a>.</span></label>
        <button className="ent-botao">Criar meu Closet</button>
        {gratis && <ul className="ent-selos"><li>✓ 7 dias grátis</li><li>✓ Sem cartão para testar</li></ul>}
      </form>
      <form action={login} className="card ent-form-entrar">
        <h2 className="so-leitor">Já tenho conta</h2>
        {error === "credentials" && <p role="alert">E-mail ou senha inválidos.</p>}
        {error === "wait" && <p role="alert">Muitas tentativas seguidas. Por segurança, aguarde alguns minutos e tente de novo.</p>}
        {error === "blocked" && <p role="alert">Acesso bloqueado. Fale com a administradora pelo botão abaixo.</p>}
        <label>E-mail<input name="email" type="email" required autoComplete="username" /></label>
        <label>Senha<input name="password" type="password" required autoComplete="current-password" /></label>
        <button className="ent-botao">Entrar</button>
        <p className="look-meta"><a href={FORGOT_URL} target="_blank" rel="noreferrer">Esqueci minha senha</a> · <a href={ADMIN_HELP_URL} target="_blank" rel="noreferrer">Falar com a administradora</a></p>
        <p className="look-meta">Ao pedir ajuda, informe o e-mail do seu cadastro: a administradora gera uma senha temporária para você entrar e trocar depois.</p>
      </form>
    </div>
    <p className="ent-avulso">Só quer o direcionamento? Veja a <a href="/comprar/colorimetria">Colorimetria</a> ou a <a href="/comprar/consultoria">Consultoria de imagem</a>, com o closet de brinde.</p>
    <footer className="landing-foot"><span>© Closet Inteligente</span><a href="/termos">Termos de Uso</a><a href="/privacidade">Privacidade</a><a href={SUPPORT_URL} target="_blank" rel="noreferrer">Suporte</a></footer>
  </main>;
}
