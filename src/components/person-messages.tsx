"use client";
import { useMemo, useState } from "react";
import { extendTrial } from "@/server/admin-actions";

const APP = "https://closet.desenvolvacontabil.com.br";

export type Tester = {
  user_id: string; name: string; email: string; whatsapp: string; last_login_at: string | null; sub_status: string;
  pieces: number; looks: number; images: number; ai_ops: number; feedback_done: boolean;
};
type Segment = "USOU" | "POUCO" | "NAO_USOU";

export function segmentOf(t: Tester): Segment {
  if (t.pieces >= 3 || t.looks >= 2 || t.images >= 3) return "USOU";
  if (t.pieces >= 1 || t.looks >= 1 || t.ai_ops >= 1) return "POUCO";
  return "NAO_USOU";
}
const SEG_LABEL: Record<Segment, string> = { USOU: "Usou de verdade", POUCO: "Usou pouco", NAO_USOU: "Não chegou a usar" };

const first = (name: string, email: string) => {
  const f = (name || email.split("@")[0]).trim().split(/\s+/)[0].toLowerCase();
  return f.charAt(0).toUpperCase() + f.slice(1);
};
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const SUCESSO = `o Closet Inteligente foi um sucesso! 🎉 Ele rodou nos testes sem erros, e as meninas que usaram e validaram já deram o feedback delas. Com isso, já ajustamos alguns pontos, como a forma de subir as peças: agora você tira várias fotos, envia de uma vez, a I.A. vai lendo cada peça e você só corrige se precisar. Ficou muito prático! 📸`;
const PRESENTE = `E, como agradecimento, ao final todas as participantes ganham a Colorimetria 🎨 de presente (a análise das suas cores ideais).`;

/** Passo 1: convida para usar as melhorias e responder ao questionário. O texto muda conforme o jeito que a pessoa usou o app. */
function step1(t: Tester, seg: Segment): string {
  const nome = first(t.name, t.email);
  const expirado = t.sub_status === "TRIAL_EXPIRED";
  if (seg === "USOU") {
    const feitos = [t.pieces > 0 ? plural(t.pieces, "peça cadastrada", "peças cadastradas") : "", t.looks > 0 ? plural(t.looks, "look montado", "looks montados") : ""].filter(Boolean).join(" e ");
    return `Oi, ${nome}! 💛 Aqui é a Ilka.

Passando para contar que ${SUCESSO}

${feitos ? `Vi que você já tem ${feitos}. ` : ""}Agora quero muito a sua opinião sobre as melhorias. É um questionário rápido (2 minutinhos):
👉 ${APP}/feedback
${expirado ? "\nComo o seu teste já terminou, me avisa por aqui que eu renovo por mais 10 dias para você usar com calma. 🎁\n" : ""}
${PRESENTE} 🥰`;
  }
  if (t.sub_status === "ACTIVE") {
    return `Oi, ${nome}! 💛 Aqui é a Ilka.

Passando para contar que ${SUCESSO}

Como você já é assinante, eu gostaria muito que você usasse o app com as melhorias e me desse a sua opinião sincera. É um questionário rápido (2 minutinhos):
👉 ${APP}/feedback

${PRESENTE} 🥰`;
  }
  const intro = seg === "POUCO"
    ? `Vi que você entrou no app e começou a explorar, mas usou pouquinho. Eu gostaria muito que você experimentasse com as melhorias e me desse a sua opinião sincera sobre o app.`
    : `Vi que você criou a sua conta, mas ainda não teve a chance de usar. Mesmo assim, eu gostaria muito que você usasse e me desse a sua opinião sincera sobre o app.`;
  return `Oi, ${nome}! 💛 Aqui é a Ilka.

Passando para contar que ${SUCESSO}

${intro}

Se você topar, é só me confirmar por aqui: eu renovo o seu teste por mais 10 dias 🎁 e você responde a um questionário rápido sobre as melhorias (2 minutinhos).

${PRESENTE}

Você topa? 🥰`;
}

/** Passo 2: depois do questionário. Quem respondeu recebe o agradecimento e a Colorimetria; quem não respondeu recebe um lembrete. */
function step2(t: Tester): string {
  const nome = first(t.name, t.email);
  if (t.feedback_done) {
    return `Oi, ${nome}! 💛 Recebi as suas respostas, muito obrigada! Elas já estão me ajudando a decidir o que melhorar primeiro.

Como agradecimento, a sua Colorimetria 🎨 já está liberada no app: é só abrir e tocar em Colorimetria para descobrir as suas cores ideais.

E se quiser continuar com o Closet depois do teste, os planos no cartão recorrente mensal estão com valores especiais nos 3 primeiros meses. É só tocar em Assinatura:
👉 ${APP}

Sou muito grata pelo seu apoio ao projeto! 🥰`;
  }
  return `Oi, ${nome}! 💛 Aqui é a Ilka.

Ainda não recebi as suas respostas do questionário. São só 2 minutinhos e valem muito para mim:
👉 ${APP}/feedback

Assim que você enviar, a Colorimetria 🎨 é liberada na sua conta como agradecimento. 🥰`;
}

/** Mensagens individuais: cada pessoa recebe o texto certo para o jeito que usou o app. */
export default function PersonMessages({ testers }: { testers: Tester[] }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [filter, setFilter] = useState<"TODAS" | Segment>("TODAS");
  const [copied, setCopied] = useState("");
  const rows = useMemo(() => testers.map((t) => ({ t, seg: segmentOf(t) })), [testers]);
  const shown = rows.filter((r) => filter === "TODAS" || r.seg === filter);
  const count = (s: Segment) => rows.filter((r) => r.seg === s).length;
  const textOf = (r: { t: Tester; seg: Segment }) => (step === 1 ? step1(r.t, r.seg) : step2(r.t));
  const wa = (r: { t: Tester; seg: Segment }) => {
    const d = r.t.whatsapp.replace(/\D/g, "");
    return `https://wa.me/${d.length >= 10 ? (d.length <= 11 ? `55${d}` : d) : ""}?text=${encodeURIComponent(textOf(r))}`;
  };
  async function copy(r: { t: Tester; seg: Segment }) {
    try { await navigator.clipboard.writeText(textOf(r)); setCopied(r.t.user_id); setTimeout(() => setCopied(""), 2500); } catch { setCopied(""); }
  }

  return <div>
    <div className="card">
      <h2>Envio personalizado para cada testadora</h2>
      <p className="look-meta">Cada uma recebe um texto ajustado ao que fez no app. O <strong>passo 1</strong> convida a usar as melhorias e responder o questionário (quem não usou ganha 10 dias renovados quando confirmar). O <strong>passo 2</strong> agradece e avisa da Colorimetria, que é liberada sozinha quando a pessoa envia o questionário.</p>
      <div className="action-row">
        <button type="button" className={step === 1 ? "active" : ""} onClick={() => setStep(1)}>Passo 1: convite + questionário</button>
        <button type="button" className={step === 2 ? "active" : ""} onClick={() => setStep(2)}>Passo 2: depois do questionário</button>
      </div>
      <div className="action-row">
        {(["TODAS", "USOU", "POUCO", "NAO_USOU"] as const).map((s) => <button key={s} type="button" className={filter === s ? "active link" : "link"} onClick={() => setFilter(s)}>
          {s === "TODAS" ? `Todas (${rows.length})` : `${SEG_LABEL[s]} (${count(s)})`}
        </button>)}
      </div>
    </div>
    {shown.map((r) => <section className="card" key={r.t.user_id}>
      <h3>{r.t.name || r.t.email} <small>· {SEG_LABEL[r.seg]}</small></h3>
      <p className="look-meta">{plural(r.t.pieces, "peça", "peças")} · {plural(r.t.looks, "look", "looks")} · {plural(r.t.images, "imagem", "imagens")} · {r.t.last_login_at ? `último acesso ${new Date(r.t.last_login_at).toLocaleDateString("pt-BR")}` : r.seg === "NAO_USOU" ? "nunca fez login" : "sem registro de login"} · {r.t.sub_status === "TRIAL_EXPIRED" ? "teste encerrado" : r.t.sub_status === "TRIAL" ? "em teste" : r.t.sub_status === "ACTIVE" ? "assinante" : r.t.sub_status}{r.t.feedback_done ? " · já respondeu o questionário" : ""}</p>
      <pre className="msg-preview">{textOf(r)}</pre>
      <div className="action-row">
        <button type="button" onClick={() => copy(r)}>{copied === r.t.user_id ? "Copiado!" : "Copiar mensagem"}</button>
        <a className="link" href={wa(r)} target="_blank" rel="noopener noreferrer">{r.t.whatsapp ? "Abrir no WhatsApp dela" : "Abrir no WhatsApp (sem número cadastrado)"}</a>
      </div>
      {["SUSPENDED", "PAST_DUE"].includes(r.t.sub_status) && <p className="look-meta">O acesso dela terminou. Se ela aceitar, <a href={`/admin/usuarias/${r.t.user_id}`}>abra a ficha</a> e toque em "Liberar acesso agora (cortesia)" ou estenda o prazo.</p>}
      {(r.t.sub_status === "TRIAL" || r.t.sub_status === "TRIAL_EXPIRED") && <form action={extendTrial} className="action-row">
        <input type="hidden" name="user_id" value={r.t.user_id} /><input type="hidden" name="days" value="10" /><input type="hidden" name="return_to" value="/admin/mensagens" />
        <button className="link">Ela confirmou: renovar o teste por mais 10 dias</button>
      </form>}
    </section>)}
  </div>;
}
