import { adminListAccounts, adminListInvites, createInvite, setInviteActive } from "@/server/admin-actions";
import SubmitButton from "@/components/submit-button";
import InviteMessage from "@/components/invite-message";

export default async function Convite({ searchParams }: { searchParams: Promise<{ novo?: string; error?: string }> }) {
  const sp = await searchParams;
  const { accounts } = await adminListAccounts();
  if (!accounts) return <main className="shell narrow"><h1>Acesso restrito</h1><p>Esta conta não é administradora.</p><a href="/home">← Voltar</a></main>;
  const invites = await adminListInvites();
  const novo = /^[a-z0-9_-]{3,32}$/.test(sp.novo || "") ? invites.find((i: any) => i.code === sp.novo) : null;

  return <main className="shell narrow">
    <h1>Enviar convite</h1>
    <p className="look-meta">Gere um link na hora e mande a mensagem pronta. Quem receber ganha dias de cortesia para testar tudo, <strong>sem pagar nada e sem cartão</strong>. Cada link vale para a quantidade de pessoas que você escolher (por padrão, uma só).</p>
    {sp.error && <p role="alert" className="trial-banner">{sp.error}</p>}

    {novo && <section className="card start-card">
      <span className="eyebrow">CONVITE PRONTO</span>
      <h2>{novo.label ? `Para ${novo.label}` : "Link de convite"}</h2>
      <p className="look-meta">{novo.days} dias de cortesia · vale para {novo.max_uses} pessoa{novo.max_uses === 1 ? "" : "s"} · o link vale por 30 dias.</p>
      <InviteMessage code={novo.code} nome={novo.label || ""} days={novo.days} />
    </section>}

    <section className="card">
      <h2>{novo ? "Gerar outro convite" : "Novo convite"}</h2>
      <form action={createInvite} className="form">
        <label>Nome de quem vai receber (opcional, aparece na mensagem)<input name="label" maxLength={60} placeholder="Ex.: Jenifer" /></label>
        <label>Dias de cortesia<input name="days" type="number" min={1} max={30} defaultValue={7} required /></label>
        <label>Quantas pessoas podem usar este link<input name="uses" type="number" min={1} max={50} defaultValue={1} required /></label>
        <SubmitButton pendingText="Gerando...">Gerar link e mensagem</SubmitButton>
      </form>
    </section>

    <section className="card">
      <h2>Convites enviados</h2>
      {invites.length === 0 ? <p className="look-meta">Você ainda não gerou nenhum convite.</p> : <div className="adm-scroll"><table className="adm-table">
        <thead><tr><th>Para</th><th>Situação</th><th>Cortesia</th><th></th></tr></thead>
        <tbody>{invites.map((i: any) => {
          const expired = i.expires_at && new Date(i.expires_at).getTime() < Date.now();
          const used = i.uses >= i.max_uses;
          const status = !i.active ? "Desativado" : expired ? "Expirado" : used ? `Usado${i.used_by ? ` por ${i.used_by}` : ""}` : `Disponível (${i.uses}/${i.max_uses})${i.used_by ? ` · ${i.used_by}` : ""}`;
          return <tr key={i.code}>
            <td>{i.label || "—"}<br /><small>{i.code} · {new Date(i.created_at).toLocaleDateString("pt-BR")}</small></td>
            <td>{status}</td>
            <td>{i.days} dias</td>
            <td>{i.active && !used && !expired
              ? <><a className="link" href={`/admin/convite?novo=${i.code}`}>Ver mensagem</a>{" "}
                <form action={setInviteActive} style={{ display: "inline" }}><input type="hidden" name="code" value={i.code} /><input type="hidden" name="active" value="0" /><button className="link">Desativar</button></form></>
              : !i.active ? <form action={setInviteActive}><input type="hidden" name="code" value={i.code} /><input type="hidden" name="active" value="1" /><button className="link">Reativar</button></form> : null}</td>
          </tr>;
        })}</tbody>
      </table></div>}
    </section>
  </main>;
}
