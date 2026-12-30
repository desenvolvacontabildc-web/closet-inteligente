import Link from "next/link";
import { adminListAccounts, adminListNotifications, adminImageSpend, markNotificationsRead, adminToday } from "@/server/admin-actions";
import SubmitButton from "@/components/submit-button";

const IMAGE_SPEND_ALERT_CENTS = 10000; // R$ 100/mês — avisa quando o gasto estimado com geração de imagem passar disso
const brl = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

export default async function Admin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { accounts } = await adminListAccounts();
  if (!accounts) return <main className="shell narrow"><h1>Acesso restrito</h1><p>Esta conta não é administradora.</p><a href="/home">← Voltar</a></main>;

  const today = await adminToday();
  const notifications = await adminListNotifications();
  const unread = notifications.filter((n: any) => !n.read_at).length;
  const imageSpend = await adminImageSpend();
  const imageSpendOverLimit = Number(imageSpend.estimated_cents) >= IMAGE_SPEND_ALERT_CENTS;

  const clients = accounts.filter((a: any) => !a.is_admin);
  const active = clients.filter((a: any) => a.sub_status === "ACTIVE");
  const mrrCents = active.reduce((sum: number, a: any) => sum + Math.max(0, a.monthly_fee_cents - a.discount_cents), 0);
  const attention = clients.filter((a: any) => ["PAST_DUE", "SUSPENDED", "TRIAL_EXPIRED"].includes(a.sub_status)).length;
  const trial = clients.filter((a: any) => a.sub_status === "TRIAL").length;
  const inactive30d = clients.filter((a: any) => !a.last_login_at || new Date(a.last_login_at).getTime() < Date.now() - 30 * 86400000).length;

  return <main className="shell narrow">
    <h1>Gerenciamento</h1>
    {error && <p role="alert" className="trial-banner">{error}</p>}

    <div className="admin-tiles">
      <Link href="/admin/usuarias" className="admin-tile"><strong>Usuárias</strong><small>{clients.length} cadastrada{clients.length === 1 ? "" : "s"} · {active.length} assinante{active.length === 1 ? "" : "s"}</small>{attention > 0 && <span className="pill">{attention} precisa{attention === 1 ? "" : "m"} de atenção</span>}</Link>
      <Link href="/admin/precos" className="admin-tile"><strong>Preços e planos</strong><small>Valores e limites de cada plano</small></Link>
      <Link href="/admin/descontos" className="admin-tile"><strong>Descontos</strong><small>Desconto do cartão recorrente</small></Link>
      <Link href="/admin/beneficios" className="admin-tile"><strong>Benefícios</strong><small>Créditos de imagem e Colorimetria</small></Link>
      <Link href="/admin/parceiras" className="admin-tile"><strong>Parcerias</strong><small>Parceiras e vitrine</small></Link>
      <Link href="/admin/tendencias" className="admin-tile"><strong>Tendências</strong><small>Radar de tendências</small></Link>
      <Link href="/admin/achadinhos" className="admin-tile"><strong>Achadinhos</strong><small>Achados com desconto</small></Link>
      <Link href="/admin/bazar" className="admin-tile"><strong>Bazar & Aluguel</strong><small>Anúncios e denúncias</small></Link>
      <Link href="/admin/convite" className="admin-tile"><strong>Enviar convite</strong><small>Link com cortesia e mensagem pronta, na hora</small></Link>
      <Link href="/admin/grupo" className="admin-tile"><strong>Ações em grupo</strong><small>Estender prazo, liberar Colorimetria, créditos</small></Link>
      <Link href="/admin/mensagens" className="admin-tile"><strong>Mensagens prontas</strong><small>Convites e avisos para o WhatsApp</small></Link>
      <Link href="/admin/feedback" className="admin-tile"><strong>Feedback</strong><small>Respostas do questionário das testadoras</small></Link>
      <Link href="/admin/funil" className="admin-tile"><strong>Funil</strong><small>Cadastro, primeira peça, primeiro look e pagamento</small></Link>
      <Link href="/admin/uso" className="admin-tile"><strong>Uso e custos</strong><small>Imagens, IA e gasto estimado</small></Link>
      <Link href="/admin/comunicados" className="admin-tile"><strong>Comunicados</strong><small>Avisos na tela inicial do app</small></Link>
      <Link href="/admin/sistema" className="admin-tile"><strong>Sistema</strong><small>Pausar imagens, cadastros, planilha</small></Link>
    </div>

    <section className="card">
      <h2>Hoje</h2>
      {today.length === 0 ? <p className="look-meta">Nada pedindo atenção agora: sem cadastros novos, testes acabando ou Pix vencendo.</p> : <ul>
        {today.map((t: any, i: number) => <li key={i}>
          <Link href={`/admin/usuarias/${t.user_id}`}>{t.name}</Link>{" "}
          <small>{t.kind === "NOVA" ? "criou a conta nas últimas 24h" : t.kind === "TESTE_ACABA" ? `teste grátis termina em ${new Date(t.at).toLocaleDateString("pt-BR")}` : t.kind === "PIX_VENCE" ? `Pix vence em ${new Date(t.at).toLocaleDateString("pt-BR")}` : t.kind === "PIX_ATRASADO" ? `Pix venceu em ${new Date(t.at).toLocaleDateString("pt-BR")}` : "cartão recusado, em atraso"}</small>
        </li>)}
      </ul>}
    </section>

    <section className="card">
      <h2>Avisos {unread > 0 && <span className="chip chip-SUSPENDED">{unread} novo{unread === 1 ? "" : "s"}</span>}</h2>
      <p className="look-meta">Pagamentos recebidos já liberam a usuária automaticamente; aqui você só acompanha. Atrasos e suspensões também aparecem aqui.</p>
      {(() => {
        const renderNotif = (n: any) => (
          <div key={n.id} className={`notif ${n.kind}${n.read_at ? "" : " unread"}`}>
            <p><strong>{n.title}</strong> <small>· {new Date(n.created_at).toLocaleString("pt-BR")}</small></p>
            <p className="look-meta">{n.body}</p>
            {n.kind === "PARTNER" ? <Link href="/admin/parceiras" className="link">Abrir parcerias →</Link>
              : n.kind === "BAZAR" ? <Link href="/admin/bazar" className="link">Abrir o Bazar →</Link>
              : n.kind === "CONSULTORIA" ? <Link href="/admin/consultorias" className="link">Abrir consultorias →</Link>
              : n.user_id && <Link href={`/admin/usuarias/${n.user_id}`} className="link">Abrir ficha da usuária →</Link>}
          </div>
        );
        const newOnes = notifications.filter((n: any) => !n.read_at);
        const oldOnes = notifications.filter((n: any) => n.read_at);
        return <>
          {newOnes.length === 0 ? <p>Nenhum aviso novo. ✔</p> : newOnes.slice(0, 30).map(renderNotif)}
          {unread > 0 && <form action={markNotificationsRead}><SubmitButton pendingText="Marcando...">Marcar todos como lidos</SubmitButton></form>}
          {oldOnes.length > 0 && <details style={{ marginTop: 12 }}>
            <summary className="look-meta">Avisos já lidos ({oldOnes.length})</summary>
            {oldOnes.slice(0, 20).map(renderNotif)}
          </details>}
        </>;
      })()}
    </section>

    <section className="card">
      <h2>Resumo</h2>
      <p className="look-meta">Receita mensal ativa (MRR)</p>
      <p className="look-pieces"><strong>{brl(mrrCents)}</strong> de {active.length} assinante{active.length === 1 ? "" : "s"} ativo{active.length === 1 ? "" : "s"}</p>
      <p className="look-meta">{trial} em teste gratuito · {attention} com pagamento pendente/suspensa · {inactive30d} sem acessar há 30+ dias</p>
    </section>

    <section className={imageSpendOverLimit ? "card alert-card" : "card"}>
      <h2>Gasto estimado com ilustração de IA este mês</h2>
      <p className="look-pieces"><strong>{brl(Number(imageSpend.estimated_cents))}</strong> · {imageSpend.month_count} ilustração{Number(imageSpend.month_count) === 1 ? "" : "ões"} gerada{Number(imageSpend.month_count) === 1 ? "" : "s"} (estimativa de R$ 0,30 cada)</p>
      {imageSpendOverLimit
        ? <p role="alert">Atenção: Passou de {brl(IMAGE_SPEND_ALERT_CENTS)} este mês. Vale checar o consumo direto na OpenAI.</p>
        : <p className="look-meta">Aviso automático se passar de {brl(IMAGE_SPEND_ALERT_CENTS)}/mês.</p>}
    </section>
  </main>;
}
