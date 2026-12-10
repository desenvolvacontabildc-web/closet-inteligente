import { SUPPORT_URL, SUPPORT_PHONE } from "@/components/support";
export default function ExcluirConta() {
  return <main className="shell narrow">
    <a href="/">← Voltar</a>
    <h1>Como excluir a sua conta</h1>
    <p>Você pode excluir a sua conta do Closet Inteligente e todos os seus dados quando quiser, sem precisar falar com ninguém.</p>
    <h2>Passo a passo</h2>
    <ol>
      <li>Entre no app com o seu e-mail e a sua senha.</li>
      <li>Abra o <strong>Perfil</strong>.</li>
      <li>No fim da página, em <strong>Excluir minha conta</strong>, toque em “Quero excluir minha conta”.</li>
      <li>Digite a sua senha e a palavra <strong>EXCLUIR</strong> e confirme.</li>
    </ol>
    <h2>O que é apagado</h2>
    <p>A conta e todos os closets dela: peças, fotos, looks, avatar, respostas dos questionários (estilo, Colorimetria, Skincare e Cronograma Capilar), assinatura e histórico de pagamentos. A exclusão é definitiva e não pode ser desfeita. Se você paga no cartão, a cobrança recorrente é cancelada antes de apagar. As cópias de segurança deixam de existir em até 14 dias.</p>
    <p>Guardamos apenas um registro anônimo de que uma conta foi encerrada (data e quantidade de closets), sem nome, e-mail ou qualquer dado que identifique você.</p>
    <h2>Esqueceu a senha ou não consegue entrar?</h2>
    <p>Fale com a gente pelo WhatsApp <a href={SUPPORT_URL} target="_blank" rel="noreferrer">{SUPPORT_PHONE}</a> e pedimos a exclusão por você, depois de confirmar que a conta é sua.</p>
    <p><a href="/privacidade">Política de Privacidade</a></p>
  </main>;
}
