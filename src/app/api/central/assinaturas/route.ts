import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { getPool } from "@/server/db";

/** Leitura SOMENTE LEITURA para a Central de Sistemas da Desenvolva: quem assina o Closet, plano, valor, forma de pagamento,
 * próxima renovação e situação (em dia, atrasada, suspensa, teste...). Não altera assinatura, cobrança nem pagamento, e não devolve
 * e-mail, telefone, CPF, fotos ou qualquer outro dado da conta. Só responde a quem manda o token combinado (CENTRAL_READ_TOKEN);
 * sem o token configurado a rota nem existe (404). Quem cobra continua sendo o Closet, pelo Mercado Pago dele. */

const NO_STORE = { "Cache-Control": "no-store" };
const sha = (v: string) => createHash("sha256").update(v).digest();

const SITUACAO: Record<string, string> = {
  ACTIVE: "EM_DIA", PAST_DUE: "ATRASADA", SUSPENDED: "SUSPENSA", TRIAL: "TESTE", TRIAL_EXPIRED: "TESTE_ENCERRADO", CANCELED: "CANCELADA", BLOCKED: "BLOQUEADA",
};

function autorizado(req: Request, esperado: string) {
  const m = /^Bearer (.+)$/.exec(req.headers.get("authorization") || "");
  if (!m) return false;
  return timingSafeEqual(sha(m[1]), sha(esperado));
}

export async function GET(req: Request) {
  const esperado = process.env.CENTRAL_READ_TOKEN || "";
  if (esperado.length < 32) return new NextResponse(null, { status: 404, headers: NO_STORE });
  if (!autorizado(req, esperado)) return NextResponse.json({ erro: "Não autorizado." }, { status: 401, headers: NO_STORE });
  const c = await getPool().connect();
  try {
    const rows = (await c.query("SELECT * FROM central_read_subscriptions()")).rows as any[];
    const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : null);
    return NextResponse.json({
      versao: 1,
      gerado_em: new Date().toISOString(),
      assinaturas: rows.map((r) => ({
        ref: r.ref,
        nome: r.nome,
        plano: r.plano,
        valor_centavos: Number(r.valor_cents || 0),
        forma_pagamento: r.forma_pagamento || null,
        proxima_renovacao: iso(r.proxima_renovacao),
        situacao: SITUACAO[r.situacao] || "DESCONHECIDA",
        vence_em: iso(r.vence_em),
        cancela_no_fim: !!r.cancela_no_fim,
        cortesia: !!r.cortesia,
        closet_extra: !!r.closet_extra,
      })),
    }, { headers: NO_STORE });
  } catch (e) {
    console.error("central/assinaturas falhou:", e);
    return NextResponse.json({ erro: "Não foi possível ler agora." }, { status: 500, headers: NO_STORE });
  } finally {
    c.release();
  }
}
