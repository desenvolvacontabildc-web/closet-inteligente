import { SUPPORT_URL, SUPPORT_PHONE } from "@/components/support";
import { redirect } from "next/navigation";
import Link from "next/link";
import { withProfile } from "@/server/profile-session";
import { logout, deleteAccount, changePassword } from "@/server/auth-actions";
import { saveWhatsapp } from "@/server/whatsapp-actions";
import { uploadAvatar, setBodyAvatarReference, setDefaultVisualStyle, setCity } from "@/server/avatar-actions";
import { mySubscription, PLAN_LABEL } from "@/server/limits";
import { CLOSET_TYPES } from "@/server/closet-type";
import { saveClosetType } from "@/server/closet-type-actions";
import { addCloset, switchCloset } from "@/server/family-actions";
import PushToggle from "@/components/push-toggle";
import SubmitButton from "@/components/submit-button";
import { Grupo, Abre, Vai } from "@/components/linhas";
import AbrirPorHash from "@/components/abrir-por-hash";

const STYLE_LABEL: Record<string, string> = { REALISTA: "Fotografia realista", AVATAR: "Meu avatar", ILUSTRACAO: "Ilustração" };

export default async function Perfil({searchParams}:{searchParams:Promise<{error?:string}>}) {
  const {error} = await searchParams;
  const data = await withProfile(async (c, userId) => {
    const p = (await c.query("SELECT display_name, avatar_object_key, avatar_illustration_object_key, default_visual_style, city, bonus_image_credits, whatsapp, closet_type, closet_age FROM profiles WHERE user_id=$1", [userId])).rows[0];
    const u = (await c.query("SELECT email, is_admin, referral_code FROM app_users WHERE id=$1", [userId])).rows[0];
    const indicacoes = (await c.query("SELECT count(*)::int n FROM app_users WHERE referred_by=$1", [userId])).rows[0].n;
    const pagantes = (await c.query("SELECT count(*)::int n FROM credit_grants WHERE user_id=$1 AND left(reason,9)='REFERRAL_'", [userId])).rows[0].n;
    const sub = await mySubscription(c, userId);
    const partnerId = (await c.query("SELECT my_partner_id($1) id", [userId])).rows[0]?.id as string | null;
    const storeName = partnerId ? ((await c.query("SELECT * FROM partner_me($1)", [partnerId])).rows[0]?.store_name as string) : "";
    return {
      hasStore: !!partnerId, storeName,
      displayName: p?.display_name || "", hasAvatar: !!p?.avatar_object_key,
      hasStyleAvatar: !!p?.avatar_illustration_object_key, defaultVisualStyle: p?.default_visual_style || "ILUSTRACAO",
      city: p?.city || "", whatsapp: String(p?.whatsapp || ""), closetType: String(p?.closet_type || "FEMININO"), closetAge: p?.closet_age ?? null,
      family: (await c.query("SELECT * FROM my_family($1)", [userId])).rows as any[], me: userId,
      prices: Object.fromEntries(await Promise.all(["ARRUMADA", "FASHION", "SUPER_STAR"].map(async (pl) => [pl, Number((await c.query("SELECT base_price_cents FROM get_plan_pricing($1)", [pl])).rows[0]?.base_price_cents || 0)]))) as Record<string, number>, bonusCredits: p?.bonus_image_credits || 0, referralCode: u.referral_code, indicacoes, pagantes,
      email: u.email, isAdmin: u.is_admin, sub,
      unread: u.is_admin ? Number((await c.query("SELECT admin_unread_notifications($1) n", [userId])).rows[0]?.n || 0) : 0,
    };
  });
  if (!data) redirect("/");
  const { hasStore, storeName, displayName, hasAvatar, hasStyleAvatar, defaultVisualStyle, city, whatsapp, closetType, closetAge, family, me, prices, bonusCredits, referralCode, indicacoes, pagantes, email, isAdmin, sub, unread } = data;
  const referralLink = `${process.env.APP_URL || ""}/?ref=${referralCode}`;

  const nome = (displayName || "Você").toLowerCase().replace(/(^|\s)\S/g, (m: string) => m.toUpperCase());
  const plano = sub.status === "TRIAL" ? "Teste gratuito" : `Plano ${PLAN_LABEL[sub.plan]}`;
  return <main className="shell narrow">
    <AbrirPorHash />
    {error && <p role="alert" className="trial-banner">{error}</p>}
    <div className="ux-topo">
      <div>
        <h1>{nome}</h1>
        <p className="look-meta">{email}</p>
        <Link href="/assinatura" className="ux-plano">{plano} · toque para gerenciar</Link>
      </div>
      <span className="ux-av">{hasAvatar ? <img src="/api/perfil/foto" alt="" /> : <span>{nome.charAt(0)}</span>}</span>
    </div>

    <Grupo titulo="Meu estilo">
      {closetType !== "INFANTIL" && <Vai href="/colorimetria" icon="🎨" title="Minhas cores" sub="Colorimetria pessoal" />}
      {closetType !== "INFANTIL" && <Vai href="/consultoria" icon="✨" title="Consultoria de imagem" sub="Revisada por uma profissional" />}
      <Abre id="avatar" icon="🧍" title="Meu avatar e imagens" sub="Estilo das imagens de look">
        <h3>Meu avatar de estilo</h3>
        <p className="look-meta">Um avatar ilustrado com as proporções do seu corpo, usado como referência nas imagens de look geradas. É diferente da sua foto de perfil e nunca a substitui.</p>
        {hasStyleAvatar
          ? <img className="avatar" style={{ width: 120, height: 120 }} src="/api/perfil/avatar-ilustracao" alt="Seu avatar de estilo" />
          : <p className="look-meta">Você ainda não criou um avatar.</p>}
        <form action={setBodyAvatarReference} encType="multipart/form-data" className="form">
        <label>Foto de corpo inteiro, de frente (usada só como referência, nunca exibida nem compartilhada)
          <input type="file" name="body_photo" accept="image/*" required/>
        </label>
        <label className="checkbox"><input type="checkbox" name="body_photo_consent"/> Autorizo o uso desta foto só como referência para gerar meu avatar.</label>
        <SubmitButton pendingText="Gerando avatar... (pode levar até 2 minutos)">{hasStyleAvatar ? "Atualizar meu avatar" : "Criar meu avatar"}</SubmitButton>
      </form>
        <h3>Como ver as imagens</h3>
        <p className="look-meta">Pode trocar a qualquer momento na hora de gerar cada imagem.</p>
        <form action={setDefaultVisualStyle} className="form">
        <select name="default_visual_style" defaultValue={defaultVisualStyle}>
          {Object.entries(STYLE_LABEL).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>
        <button>Salvar preferência</button>
      </form>
      </Abre>
      <Abre id="closets" icon="👗" title="Meus closets" sub={family.length > 1 ? `${family.length} closets na conta` : "Adicionar ou mudar o tipo"}>
        <p className="look-meta">Você pode ter mais de um closet na mesma conta, por exemplo o seu e o do seu filho. Cada closet tem as suas peças, os seus looks e o seu próprio plano e pagamento, e você paga todos juntos num único Pix na tela Assinatura.</p>
        <ul className="family-list">
        {family.map((m: any) => (
          <li key={m.user_id}>
            <span><strong>{m.name || "Closet principal"}</strong><small>{CLOSET_TYPES.find(t => t.value === m.closet_type)?.label || "Closet"}{m.closet_age != null ? ` · ${m.closet_age} anos` : ""} · plano {({ ARRUMADA: "Arrumada", FASHION: "Fashion", SUPER_STAR: "Super Star" } as Record<string, string>)[m.plan] || m.plan}{m.user_id === me ? " · você está aqui" : ""}</small></span>
            {m.user_id !== me && <form action={switchCloset}><input type="hidden" name="closet_id" value={m.user_id} /><button type="submit" className="link">Entrar</button></form>}
          </li>
        ))}
      </ul>
        {family.length < 5 && <details className="more">
        <summary>Adicionar outro closet</summary>
        <form action={addCloset} className="form">
          <label>Nome do closet<input name="name" maxLength={40} required placeholder="Ex.: Pedro" /></label>
          <label>Tipo
            <select name="closet_type" defaultValue="INFANTIL">{CLOSET_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
          </label>
          <label>Se for infantil: idade da criança (opcional)<input name="closet_age" type="number" min={0} max={17} placeholder="Ex.: 6" /></label>
          <label>Plano deste closet
            <select name="plan" defaultValue="ARRUMADA">
              <option value="ARRUMADA">Arrumada · R$ {(prices.ARRUMADA / 100).toFixed(2).replace(".", ",")}/mês</option>
              <option value="FASHION">Fashion · R$ {(prices.FASHION / 100).toFixed(2).replace(".", ",")}/mês</option>
              <option value="SUPER_STAR">Super Star · R$ {(prices.SUPER_STAR / 100).toFixed(2).replace(".", ",")}/mês</option>
            </select>
          </label>
          <p className="look-meta">Se a sua conta está no teste grátis, o novo closet usa o mesmo teste. Depois do teste (ou se você já é assinante), o novo closet é liberado quando você paga, na tela Assinatura.</p>
          <SubmitButton pendingText="Criando...">Criar closet</SubmitButton>
        </form>
      </details>}
        <h3>Tipo deste closet</h3>
        <p className="look-meta">As sugestões de looks, mala e compras, e o estilo das imagens, se ajustam a essa escolha. Suas peças continuam as mesmas.</p>
        <form action={saveClosetType} className="form">
        {CLOSET_TYPES.map(t => (
          <label className="strategy-card" key={t.value}>
            <input type="radio" name="closet_type" value={t.value} defaultChecked={closetType === t.value} />
            <strong>{t.label}</strong>
            <p className="look-meta">{t.desc}</p>
          </label>
        ))}
        <label>Se for infantil: idade da criança (opcional)<input name="closet_age" type="number" min={0} max={17} defaultValue={closetAge ?? ""} placeholder="Ex.: 6" /></label>
        <p className="look-meta">No closet infantil não usamos foto de corpo nem avatar, e as imagens são sempre ilustrações. Colorimetria e Cuide-se não se aplicam a crianças.</p>
        <SubmitButton pendingText="Salvando...">Salvar tipo de closet</SubmitButton>
      </form>
      </Abre>
    </Grupo>

    <Grupo titulo="Minha conta">
      <Abre id="dados" icon="👤" title="Meus dados" sub="Foto, WhatsApp e cidade">
        <h3>{hasAvatar ? "Trocar foto de perfil" : "Adicionar foto de perfil"}</h3>
        <form action={uploadAvatar} encType="multipart/form-data" className="form">
        <input type="hidden" name="redirect_to" value="/perfil"/>
        <input type="file" name="avatar" accept="image/*" required/>
        <SubmitButton pendingText="Enviando...">Salvar foto</SubmitButton>
      </form>
        <form action={saveWhatsapp} className="form">
      <h3>Seu WhatsApp</h3>
      <p className="look-meta">Usamos só para as boas-vindas e para tirar dúvidas com a Aura, nossa assistente. Você pode trocar ou apagar quando quiser.</p>
      <input name="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="81 98888-7777" defaultValue={whatsapp.replace(/^55/, "")} />
      <SubmitButton pendingText="Salvando...">Salvar WhatsApp</SubmitButton>
    </form>
        <h3>Sua cidade</h3>
        <p className="look-meta">Usamos para puxar o clima na hora de sugerir looks.</p>
        <form action={setCity} className="form">
        <input name="city" placeholder="Ex.: Recife, PE" defaultValue={city}/>
        <button>Salvar cidade</button>
      </form>
      </Abre>
      <Abre id="avisos" icon="🔔" title="Avisos no celular" sub="Rotinas, teste e vencimento">
        <PushToggle />
      </Abre>
      <Abre id="senha" icon="🔒" title="Trocar minha senha">
        <form action={changePassword} className="form">
          <label>Senha atual<input name="current" type="password" autoComplete="current-password" required /></label>
          <label>Nova senha (mínimo 6 caracteres)<input name="next" type="password" minLength={6} autoComplete="new-password" required /></label>
          <label>Repita a nova senha<input name="again" type="password" minLength={6} autoComplete="new-password" required /></label>
          <SubmitButton pendingText="Salvando...">Salvar nova senha</SubmitButton>
        </form>
      </Abre>
      <Abre id="excluir" perigo icon="🗑️" title="Excluir minha conta" sub="Apaga tudo, sem volta">
        <p className="look-meta">Apaga de vez a sua conta e {family.length > 1 ? "todos os seus closets" : "o seu closet"}: peças, fotos, looks, respostas dos questionários, assinatura e histórico de pagamentos. <strong>Não dá para desfazer.</strong> Se você paga no cartão, a cobrança é cancelada antes. Cópias de segurança deixam de existir em até 14 dias.</p>
        <form action={deleteAccount} className="form">
          <label>Sua senha<input name="password" type="password" autoComplete="current-password" required /></label>
          <label>Para confirmar, digite EXCLUIR<input name="confirm" autoComplete="off" autoCapitalize="characters" required placeholder="EXCLUIR" /></label>
          <SubmitButton pendingText="Excluindo...">Excluir minha conta para sempre</SubmitButton>
        </form>
      </Abre>
    </Grupo>

    <Grupo titulo="Benefícios">
      <Vai href="/assinatura" icon="💎" title={sub.status === "TRIAL" ? "Assinar um plano" : "Assinatura"} sub={bonusCredits > 0 ? `${bonusCredits} crédito${bonusCredits === 1 ? "" : "s"} bônus de imagem` : plano} />
      <Abre id="indicar" icon="💌" title="Indicar uma amiga" sub="Ganhe créditos de imagem">
        <p className="look-meta">Quando ela virar assinante, você ganha 10 créditos bônus de geração de imagem. <strong>Com 10 amigas assinantes, você ganha a Colorimetria de presente</strong> ({Math.min(pagantes, 10)} de 10). {indicacoes > 0 ? `Já trouxe ${indicacoes} amiga${indicacoes === 1 ? "" : "s"} pro Closet.` : ""}</p>
        <p className="look-meta">Seu link: <strong>{referralLink}</strong></p>
      </Abre>
      <Vai href={SUPPORT_URL} externo icon="💬" title="Ajuda no WhatsApp" sub={SUPPORT_PHONE} />
    </Grupo>

    <Grupo titulo={isAdmin ? "Loja e gestão" : "Loja"}>
      {hasStore ? <>
        <Vai href="/minha-vitrine" icon="🏬" title={`Minha loja: ${storeName}`} sub="Peças, contatos e desempenho" />
        <Vai href="/provador" icon="🪄" title="Provador" sub="Suas peças vestidas" />
      </> : <Vai href="/parceiras" icon="🏬" title="Tem uma loja?" sub="Quero ser parceira da vitrine" />}
      {isAdmin && <Vai href="/admin" icon="📊" title="Gerenciamento do app" sub={unread > 0 ? `${unread} aviso${unread === 1 ? "" : "s"} novo${unread === 1 ? "" : "s"}` : "Painel da administradora"} />}
    </Grupo>

    <form action={logout} className="ux-sair"><button className="link">Sair da conta</button></form>
  </main>;
}
