import { Chips, Question } from "@/components/q-chips";
import { PELE_OPTS, SENSIVEL_OPTS, TOM_OPTS, PONTOS_OPTS, type SkinProfile } from "@/components/maquiagem-data";

/** Perguntas sobre a pele. Componente de servidor, usado no cadastro e na etapa Maquiagem. */
export default function SkinProfileFields({ d, kind, required }: { d: Partial<SkinProfile>; kind: string; required?: boolean }) {
  return <>
    <Question title="Como é a sua pele?">
      <div className="chip-group">
        {PELE_OPTS.map((o) => <label key={o.value} className="chip">
          <input type="radio" name="pele" value={o.value} defaultChecked={d.pele === o.value} required={required} /><span>{o.label}</span>
        </label>)}
      </div>
      <p className="maq-dica"><strong>Não sabe?</strong> Lave o rosto e espere 1 hora sem passar nada. Repuxou: seca. Brilhou tudo: oleosa. Brilhou só testa e nariz: mista. Confortável: normal.</p>
    </Question>
    <Question title="Arde ou avermelha com facilidade?"><Chips name="sensibilidade" options={SENSIVEL_OPTS} value={d.sensibilidade} /></Question>
    <Question title="Tom de pele">
      <div className="chip-group">
        {TOM_OPTS.map((o) => <label key={o.value} className="chip">
          <input type="radio" name="tom_pele" value={o.value} defaultChecked={d.tom === o.value} required={required} /><span>{o.label}</span>
        </label>)}
      </div>
    </Question>
    <Question title="O que mais incomoda? (opcional)"><Chips name="pontos" options={PONTOS_OPTS} value={d.pontos} multiple /></Question>
    <Question title="Alergia a algum produto? (opcional)">
      <input name="alergias" maxLength={160} defaultValue={d.alergias || ""} placeholder="Ex.: fragrância" aria-label="Alergia a algum produto" />
      {kind !== "MASCULINO" && <label className="chip-inline"><input type="checkbox" name="gestante" value="1" defaultChecked={d.gestante} /> Estou grávida ou amamentando</label>}
    </Question>
  </>;
}
