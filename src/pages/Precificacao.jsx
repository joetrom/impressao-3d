import { RotateCcw } from 'lucide-react'
import { brl, desgastePorHora, num, precificar } from '../calc.js'
import { CampoNumero, Filamentos, Rotulo, linhaFilamento } from '../campos.jsx'

export const formInicial = (c) => ({
  peca: '', qtd: 1, horas: null, minutos: null, maoDeObra: null, extras: null,
  filamentos: [linhaFilamento(c.filamentos[0])],
})
// Energia, máquina, falhas e lucro vêm sempre das configurações.
const parametros = (c) => ({
  precoKwh: c.precoKwh, potenciaW: c.maquina.potenciaW, maquinaHora: desgastePorHora(c.maquina),
  falhaPct: c.falhaPct, lucroPct: c.lucroPct,
})

export default function Precificacao({ dados, form, setForm, registrar }) {
  const { config } = dados
  const r = precificar({ ...form, ...parametros(config) })
  const n = (chave) => ({ valor: form[chave], aoMudar: (v) => setForm((f) => ({ ...f, [chave]: v })) })
  const pronto = r.custo > 0

  const itens = [
    ['Filamento', r.material], ['Energia', r.energia], ['Desgaste da máquina', r.maquina],
    ['Mão de obra', r.maoDeObra], [`Falhas (${config.falhaPct || 0}%)`, r.falhas], ['Embalagem e extras', r.extras],
  ]

  return (
    <>
      <header className="topo">
        <h1>Precificação</h1>
        <button onClick={() => setForm(formInicial(config))}><RotateCcw size={16} />Limpar</button>
      </header>
      <div className="duas">
        <div>
          <section className="cartao">
            <h2>Peça</h2>
            <div className="grade">
              <Rotulo nome="Nome da peça"><input value={form.peca} placeholder="Ex.: suporte de headset" onChange={(e) => setForm({ ...form, peca: e.target.value })} /></Rotulo>
              <Rotulo nome="Quantidade"><CampoNumero {...n('qtd')} /></Rotulo>
            </div>
            <h3>Filamento por peça</h3>
            <Filamentos comPreco linhas={form.filamentos} opcoes={config.filamentos} aoMudar={(filamentos) => setForm({ ...form, filamentos })} />
            <div className="grade">
              <Rotulo nome="Tempo de impressão">
                <span className="par"><CampoNumero aria-label="Horas" depois="h" placeholder="0" {...n('horas')} /><CampoNumero aria-label="Minutos" depois="min" placeholder="0" {...n('minutos')} /></span>
              </Rotulo>
              <Rotulo nome="Mão de obra"><CampoNumero antes="R$" placeholder="0" {...n('maoDeObra')} /></Rotulo>
              <Rotulo nome="Embalagem e extras"><CampoNumero antes="R$" placeholder="0" {...n('extras')} /></Rotulo>
            </div>
          </section>
        </div>
        <section className="cartao resultado">
          <span className="suave">Preço sugerido{r.qtd !== 1 && ` para ${num(r.qtd)} peças`}</span>
          <strong className="preco" aria-live="polite">{brl(r.total)}</strong>
          {r.qtd !== 1 && <span className="suave">{brl(r.preco)} por peça</span>}
          <dl>
            {itens.map(([nome, v]) => <div key={nome}><dt>{nome}</dt><dd>{brl(v * r.qtd)}</dd></div>)}
            <div className="total"><dt>Custo</dt><dd>{brl(r.custoTotal)}</dd></div>
            <div><dt>Lucro</dt><dd>{brl(r.lucro * r.qtd)}</dd></div>
          </dl>
          <button
            className="principal" disabled={!pronto}
            onClick={() => {
              const { qtd } = r
              const centavos = (v) => Math.round(v * 100) / 100
              registrar({
                peca: form.peca, qtd, custo: centavos(r.custoTotal), valor: centavos(r.total), falhaPct: config.falhaPct || 0,
                filamentos: form.filamentos.map((l) => ({
                  ...l, gramas: (l.gramas || 0) * qtd,
                  precoProprio: l.precoKg !== config.filamentos.find((f) => f.nome === l.tipo)?.precoKg,
                })),
              })
            }}
          >Registrar como venda</button>
          {!pronto && <small className="suave">Preencha o peso e o tempo da peça.</small>}
        </section>
      </div>
    </>
  )
}
