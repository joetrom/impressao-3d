import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { lerNumero, num } from './calc.js'

const mostrar = (v) => (v == null ? '' : num(v, 4))

// Guarda o texto digitado e entrega número (ou null) para fora.
export function CampoNumero({ valor, aoMudar, antes, depois, ...resto }) {
  const [texto, setTexto] = useState(mostrar(valor))
  useEffect(() => {
    setTexto((t) => (lerNumero(t) === (valor ?? null) ? t : mostrar(valor)))
  }, [valor])
  const invalido = texto.trim() !== '' && lerNumero(texto) === null
  return (
    <span className={`campo ${invalido ? 'invalido' : ''}`}>
      {antes && <i>{antes}</i>}
      <input
        inputMode="decimal" value={texto} aria-invalid={invalido} {...resto}
        onChange={(e) => { setTexto(e.target.value); aoMudar(lerNumero(e.target.value)) }}
        onBlur={() => setTexto(mostrar(lerNumero(texto)))}
      />
      {depois && <i>{depois}</i>}
    </span>
  )
}

export function Rotulo({ nome, dica, children }) {
  return <label className="rotulo"><span>{nome}</span>{children}{dica && <small>{dica}</small>}</label>
}

export const linhaFilamento = (f) => ({ tipo: f?.nome ?? '', gramas: null, precoKg: f?.precoKg ?? 0 })

// Um ou mais filamentos. O preço por kg fica gravado na linha, para não mudar vendas antigas.
export function Filamentos({ linhas, aoMudar, opcoes, comPreco }) {
  const trocar = (i, parte) => aoMudar(linhas.map((l, j) => (j === i ? { ...l, ...parte } : l)))
  return (
    <div className={`filamentos ${comPreco ? 'com-preco' : ''}`}>
      {linhas.map((l, i) => (
        <div className="filamento" key={i}>
          <select
            aria-label="Tipo de filamento" value={l.tipo}
            onChange={(e) => trocar(i, { tipo: e.target.value, precoProprio: false, precoKg: opcoes.find((o) => o.nome === e.target.value)?.precoKg ?? l.precoKg })}
          >
            {!opcoes.some((o) => o.nome === l.tipo) && <option value={l.tipo}>{l.tipo || 'Escolha'}</option>}
            {opcoes.map((o) => <option key={o.id} value={o.nome}>{o.nome || 'Sem nome'}</option>)}
          </select>
          <CampoNumero aria-label="Gramas" depois="g" placeholder="0" valor={l.gramas} aoMudar={(gramas) => trocar(i, { gramas })} />
          {comPreco && <CampoNumero aria-label="Preço por kg" antes="R$" depois="/kg" valor={l.precoKg} aoMudar={(precoKg) => trocar(i, { precoKg })} />}
          {i === 0
            ? <button type="button" className="icone" title="Adicionar outro filamento" aria-label="Adicionar outro filamento" onClick={() => aoMudar([...linhas, linhaFilamento(opcoes[linhas.length] ?? opcoes[0])])}><Plus size={16} /></button>
            : <button type="button" className="icone" title="Tirar filamento" aria-label="Tirar filamento" onClick={() => aoMudar(linhas.filter((_, j) => j !== i))}><X size={16} /></button>}
        </div>
      ))}
    </div>
  )
}
