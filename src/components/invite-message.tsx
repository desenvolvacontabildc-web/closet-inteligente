"use client";
import { useState } from "react";

const APP = "https://closet.desenvolvacontabil.com.br";

/** Mensagem padrão do convite de cortesia, pronta para copiar ou abrir no WhatsApp. */
export function inviteText(nome: string, code: string, days: number): string {
  const n = nome.trim();
  return `Oi${n ? `, ${n}` : ""}! Tudo bem? 💛 Eu sou a Aura, a assistente virtual do Closet Inteligente, e estou falando com você a convite da Ilka!

O Closet Inteligente organiza o seu guarda-roupa e monta looks prontos com as peças que você já tem. Eu sou a consultora de imagem do app: conheço o seu estilo, as suas cores e ajudo a escolher o look certo para cada ocasião. ✨

🎁 Você ganhou ${days} dias de cortesia para testar tudo, sem pagar nada e sem precisar de cartão.

Com o app você pode:
👗 Cadastrar suas peças por foto (várias de uma vez: a I.A. vai lendo e você só corrige se precisar)
✨ Pedir looks e ver em imagem antes de vestir
🧳 Montar a mala de viagem sob medida
🎨 Descobrir a sua paleta de cores
🧴 Cuidar da rotina de skincare e do cronograma capilar

Para começar, entre por este link e crie a sua conta:
👉 ${APP}/?cupom=${code}

📲 Dica: coloque o Closet como app no seu celular. É rapidinho:

🍎 iPhone (use o Safari)
1. Abra o link no Safari
2. Toque no botão Compartilhar (o quadradinho com a setinha para cima)
3. Role a lista e toque em "Adicionar à Tela de Início"
4. Toque em "Adicionar". Pronto, o ícone aparece na sua tela!

🤖 Android (use o Chrome)
1. Abra o link no Chrome
2. Toque nos três pontinhos (⋮) no canto de cima
3. Toque em "Instalar app" (ou "Adicionar à tela inicial")
4. Confirme. O ícone aparece na sua tela!

Se precisar de ajuda com qualquer passo, é só me chamar por aqui. Vou adorar te ajudar! 💛`;
}

export default function InviteMessage({ code, nome, days }: { code: string; nome: string; days: number }) {
  const [phone, setPhone] = useState("");
  const [copied, setCopied] = useState("");
  const text = inviteText(nome, code, days);
  const link = `${APP}/?cupom=${code}`;
  const digits = phone.replace(/\D/g, "");
  const num = digits.length >= 10 ? (digits.length <= 11 ? `55${digits}` : digits) : "";
  async function copy(what: "msg" | "link") {
    try { await navigator.clipboard.writeText(what === "msg" ? text : link); setCopied(what); setTimeout(() => setCopied(""), 2500); } catch { setCopied("erro"); }
  }
  return <div>
    <label>WhatsApp de quem vai receber (opcional)<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="Ex.: 81 98888-7777" /></label>
    <pre className="msg-preview">{text}</pre>
    <div className="action-row">
      <button type="button" onClick={() => copy("msg")}>{copied === "msg" ? "Copiado!" : "Copiar mensagem"}</button>
      <a className="link" href={`https://wa.me/${num}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">{num ? "Abrir no WhatsApp deste número" : "Abrir no WhatsApp (escolher contato)"}</a>
      <button type="button" className="link" onClick={() => copy("link")}>{copied === "link" ? "Link copiado!" : "Copiar só o link"}</button>
    </div>
    {copied === "erro" && <p className="look-meta" role="alert">Não consegui copiar sozinho. Selecione o texto e copie manualmente.</p>}
  </div>;
}
