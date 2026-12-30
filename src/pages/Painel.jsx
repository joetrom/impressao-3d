import { useState } from 'react'
import { Calculator, Settings, Table2, Users } from 'lucide-react'
import { brl, custoDaVenda, dataBR, gramasTotal, hojeISO, num, peso, recebidoDaVenda, sugeridoDaVenda } from '../calc.js'
import SeletorMes from '../SeletorMes.jsx'

const BLOCOS = [
  ['precificacao', 'Precificação', 'Descubra por quanto vender cada peça.', Calculator],
  ['vendas', 'Vendas', 'Anote o que vendeu, gastou e recebeu.', Table2],
  ['clientes', 'Clientes', 'Veja quem comprou e quem ainda deve.', Users],
  ['configuracoes', 'Configurações', 'Ajuste filamento, energia, máquina e lucro.', Settings],
]

const soma = (l, f) => l.reduce((s, v) => s + f(v), 0)
// O que já entrou menos o custo de tudo, porque o material das vendas em aberto já foi gasto.
const lucroReal = (l) => soma(l, recebidoDaVenda) - soma(l, custoDaVenda)
const nomeMes = (m, opcoes = { month: 'short' }) => new Date(`${m}-15T12:00`).toLocaleDateString('pt-BR', opcoes).replace('.', '')

function ultimosMeses(ate, n) {
  const [ano, mes] = ate.split('-').map(Number)
  return Array.from({ length: n }, (_, i) => hojeISO(new Date(ano, mes - n + i, 1)).slice(0, 7))
}

// Passo "redondo" (1, 2 ou 5 vezes potência de 10) para o eixo.
function passoEixo(faixa) {
  const bruto = faixa / 4
  const base = 10 ** Math.floor(Math.log10(bruto))
  return [1, 2, 5, 10].map((x) => x * base).find((x) => x >= bruto)
}

function Grafico({ meses }) {
  const [ativo, setAtivo] = useState(null)
  const L = 640, A = 240, esq = 58, topo = 12, base = 210
  const valores = meses.flatMap((m) => [m.faturamento, m.lucro])
  const maxV = Math.max(...valores, 0), minV = Math.min(...valores, 0)
  const passo = passoEixo(maxV - minV || 100)
  const max = Math.ceil(maxV / passo) * passo || passo, min = Math.floor(minV / passo) * passo
  const y = (v) => topo + ((max - v) / (max - min)) * (base - topo)
  const marcas = Array.from({ length: Math.round((max - min) / passo) + 1 }, (_, i) => min + i * passo)
  const vao = (L - esq) / meses.length
  const barra = (x, v, classe) => {
    const h = Math.abs(y(v) - y(0)), r = Math.min(4, h), s = v < 0 ? -1 : 1
    if (!h) return null
    return <path className={classe} d={`M${x},${y(0)} V${y(v) + s * r} Q${x},${y(v)} ${x + r},${y(v)} H${x + 22 - r} Q${x + 22},${y(v)} ${x + 22},${y(v) + s * r} V${y(0)} Z`} />
  }
  const m = ativo === null ? null : meses[ativo]
  return (
    <div className="grafico" onMouseLeave={() => setAtivo(null)}>
      <svg viewBox={`0 0 ${L} ${A}`} role="group" aria-label="Faturamento e lucro por mês">
        {marcas.map((v) => <g key={v}><line className={Math.abs(v) < passo / 2 ? 'zero' : 'guia'} x1={esq} x2={L} y1={y(v)} y2={y(v)} /><text x={esq - 8} y={y(v) + 4} textAnchor="end">{num(v)}</text></g>)}
        {meses.map((d, i) => {
          const centro = esq + vao * (i + 0.5)
          return (
            <g key={d.mes} tabIndex={0} role="img" aria-label={`${nomeMes(d.mes, { month: 'long' })}: faturamento ${brl(d.faturamento)}, lucro ${brl(d.lucro)}`} onMouseEnter={() => setAtivo(i)} onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)}>
              <rect className={ativo === i ? 'faixa ativa' : 'faixa'} x={centro - vao / 2} y={topo} width={vao} height={base - topo} />
              {barra(centro - 23, d.faturamento, 's1')}{barra(centro + 1, d.lucro, 's2')}
              <text x={centro} y={A - 8} textAnchor="middle">{nomeMes(d.mes)}</text>
            </g>
          )
        })}
      </svg>
      {m && <div className="dica" style={{ left: `${Math.min(80, Math.max(20, ((esq + vao * (ativo + 0.5)) / L) * 100))}%` }}><b>{nomeMes(m.mes, { month: 'long', year: 'numeric' })}</b><span><i className="s1" />Faturamento {brl(m.faturamento)}</span><span><i className="s2" />Lucro {brl(m.lucro)}</span></div>}
    </div>
  )
}

export default function Painel({ dados, ir }) {
  const [mes, setMes] = useState(hojeISO().slice(0, 7))
  const { vendas, clientes } = dados
  const doMes = vendas.filter((v) => v.data.startsWith(mes))
  const aberto = vendas.filter((v) => !v.pago)
  const meses = ultimosMeses(mes, 6).map((m) => {
    const l = vendas.filter((v) => v.data.startsWith(m))
    return { mes: m, faturamento: soma(l, (v) => v.valor || 0), lucro: lucroReal(l) }
  })
  const porTipo = {}
  doMes.forEach((v) => v.filamentos.forEach((f) => { if (f.gramas) porTipo[f.tipo] = (porTipo[f.tipo] || 0) + f.gramas }))
  const tipos = Object.entries(porTipo).sort((a, b) => b[1] - a[1])
  const ultimas = [...vendas].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 5)

  const cartoes = [
    ['Faturamento', brl(soma(doMes, (v) => v.valor || 0)), `${doMes.length} ${doMes.length === 1 ? 'venda' : 'vendas'} no mês`],
    ['Lucro', brl(lucroReal(doMes)), `Recebeu ${brl(soma(doMes, recebidoDaVenda))}, gastou ${brl(soma(doMes, custoDaVenda))}`],
    ['Filamento gasto', peso(soma(doMes, (v) => gramasTotal(v.filamentos))), 'No mês'],
    ['A receber', brl(soma(aberto, (v) => v.valor || 0)), `${aberto.length} em aberto, todos os meses`],
  ]

  return (
    <>
      <header className="topo">
        <h1>Painel</h1>
        <div className="acoes"><SeletorMes valor={mes} aoMudar={setMes} /></div>
      </header>
      <div className="blocos">
        {BLOCOS.map(([id, nome, texto, Icone]) => <button key={id} data-cor={id} onClick={() => ir(id)}><Icone size={38} strokeWidth={2.25} aria-hidden="true" /><strong>{nome}</strong><span>{texto}</span></button>)}
      </div>
      <div className="indicadores">
        {cartoes.map(([nome, valor, nota]) => <section className="cartao" key={nome}><span>{nome}</span><strong>{valor}</strong><small>{nota}</small></section>)}
      </div>
      <div className="duas">
        <section className="cartao">
          <div className="linha-titulo"><h2>Últimos 6 meses (R$)</h2><div className="legenda"><span><i className="s1" />Faturamento</span><span><i className="s2" />Lucro</span></div></div>
          <Grafico meses={meses} />
          <details><summary>Ver em tabela</summary>
            <table className="simples"><thead><tr><th>Mês</th><th className="numero">Faturamento</th><th className="numero">Lucro</th></tr></thead>
              <tbody>{meses.map((m) => <tr key={m.mes}><td>{nomeMes(m.mes, { month: 'long', year: 'numeric' })}</td><td className="numero">{brl(m.faturamento)}</td><td className="numero">{brl(m.lucro)}</td></tr>)}</tbody></table>
          </details>
        </section>
        <section className="cartao">
          <h2>Filamento no mês</h2>
          {tipos.length === 0 && <p className="vazio">Nenhum filamento gasto neste mês.</p>}
          {tipos.map(([tipo, g]) => <div className="barra" key={tipo} title={`${tipo}: ${peso(g)}`}><span>{tipo || 'Sem nome'}</span><b>{peso(g)}</b><div style={{ width: `${(g / tipos[0][1]) * 100}%` }} /></div>)}
        </section>
      </div>
      <section className="cartao rolagem">
        <div className="linha-titulo"><h2>Últimas vendas</h2><button className="texto" onClick={() => ir('vendas')}>{vendas.length ? 'Ver todas' : 'Registrar a primeira'}</button></div>
        {ultimas.length === 0 ? <p className="vazio">Nenhuma venda registrada.</p> : (
          <table className="simples"><thead><tr><th>Data</th><th>Peça</th><th>Cliente</th><th>Situação</th><th className="numero">Sugerido</th><th className="numero">Cobrado</th></tr></thead>
            <tbody>{ultimas.map((v) => <tr key={v.id}><td>{dataBR(v.data)}</td><td>{v.peca}</td><td>{clientes.find((c) => c.id === v.clienteId)?.nome || 'Sem cliente'}</td><td>{v.pago ? 'Pago' : 'Em aberto'}</td><td className="numero">{brl(sugeridoDaVenda(v, dados.config))}</td><td className="numero">{brl(v.valor)}</td></tr>)}</tbody></table>
        )}
      </section>
    </>
  )
}
