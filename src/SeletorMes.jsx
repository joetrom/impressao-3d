import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { hojeISO } from './calc.js'

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const chave = (ano, i) => `${ano}-${String(i + 1).padStart(2, '0')}`
const porExtenso = (m) => new Date(`${m}-15T12:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
const mover = (m, n) => {
  const [ano, mes] = m.split('-').map(Number)
  return hojeISO(new Date(ano, mes - 1 + n, 1)).slice(0, 7)
}

export const RECENTES = '30dias'
export const noPeriodo = (data, periodo) => {
  if (periodo !== RECENTES) return data.startsWith(periodo)
  const inicio = new Date()
  inicio.setDate(inicio.getDate() - 30)
  return data >= hojeISO(inicio)
}

// Período no formato "2026-12". Com "opcional", aceita também RECENTES e vazio (todos os meses).
export default function SeletorMes({ valor: periodo, aoMudar, opcional }) {
  const valor = periodo === RECENTES ? '' : periodo
  const hoje = hojeISO().slice(0, 7)
  const [aberto, setAberto] = useState(false)
  const [ano, setAno] = useState(Number((valor || hoje).slice(0, 4)))
  const caixa = useRef(null)
  const botao = useRef(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (e) => !caixa.current.contains(e.target) && setAberto(false)
    const tecla = (e) => { if (e.key === 'Escape') { setAberto(false); botao.current.focus() } }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', tecla) }
  }, [aberto])

  const escolher = (m) => { aoMudar(m); setAberto(false); botao.current.focus() }

  return (
    <div className="mes" ref={caixa}>
      {valor && <button type="button" aria-label="Mês anterior" onClick={() => aoMudar(mover(valor, -1))}><ChevronLeft size={18} /></button>}
      <button
        type="button" className="mes-nome" ref={botao} aria-haspopup="dialog" aria-expanded={aberto}
        onClick={() => { setAno(Number((valor || hoje).slice(0, 4))); setAberto(!aberto) }}
      ><CalendarDays size={18} />{valor ? porExtenso(valor) : periodo === RECENTES ? 'Últimos 30 dias' : 'Todos os meses'}</button>
      {valor && <button type="button" aria-label="Próximo mês" onClick={() => aoMudar(mover(valor, 1))}><ChevronRight size={18} /></button>}
      {aberto && (
        <div className="mes-painel" role="dialog" aria-label="Escolher mês">
          <div className="linha-titulo">
            <button type="button" aria-label="Ano anterior" onClick={() => setAno(ano - 1)}><ChevronLeft size={18} /></button>
            <b aria-live="polite">{ano}</b>
            <button type="button" aria-label="Próximo ano" onClick={() => setAno(ano + 1)}><ChevronRight size={18} /></button>
          </div>
          <div className="mes-grade">
            {MESES.map((nome, i) => {
              const m = chave(ano, i)
              return <button type="button" key={m} className={m === hoje ? 'atual' : ''} aria-pressed={m === valor} aria-label={porExtenso(m)} onClick={() => escolher(m)}>{nome}</button>
            })}
          </div>
          <div className="linha-titulo">
            {opcional && <button type="button" onClick={() => escolher(RECENTES)}>Últimos 30 dias</button>}
            {opcional && <button type="button" onClick={() => escolher('')}>Todos os meses</button>}
            <button type="button" onClick={() => escolher(hoje)}>Este mês</button>
          </div>
        </div>
      )}
    </div>
  )
}
