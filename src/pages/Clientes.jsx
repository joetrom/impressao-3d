import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { brl, dataBR } from '../calc.js'
import { novoId } from '../store.js'

const VAZIO = { nome: '', contato: '', obs: '' }

export default function Clientes({ dados, setDados, aoCriar }) {
  const { clientes, vendas } = dados
  const [novo, setNovo] = useState(VAZIO)
  const [aviso, setAviso] = useState('')
  const mudar = (id, parte) => setDados((d) => ({ ...d, clientes: d.clientes.map((c) => (c.id === id ? { ...c, ...parte } : c)) }))

  const salvar = (e) => {
    e.preventDefault()
    const nome = novo.nome.trim()
    if (!nome) return setAviso('Preencha o nome do cliente.')
    if (clientes.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) return setAviso('Já existe um cliente com esse nome.')
    const id = novoId()
    setDados((d) => ({ ...d, clientes: [...d.clientes, { ...novo, nome, id }] }))
    setNovo(VAZIO)
    setAviso('')
    aoCriar?.(id)
  }

  return (
    <>
      <header className="topo"><h1>Clientes</h1></header>
      <form className="cartao novo-cliente" onSubmit={salvar}>
        <input aria-label="Nome" placeholder="Nome" autoFocus={Boolean(aoCriar)} value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
        <input aria-label="Contato" placeholder="WhatsApp, Instagram ou e-mail" value={novo.contato} onChange={(e) => setNovo({ ...novo, contato: e.target.value })} />
        <input aria-label="Observação" placeholder="Observação" value={novo.obs} onChange={(e) => setNovo({ ...novo, obs: e.target.value })} />
        <button className="principal"><Plus size={16} />Criar cliente</button>
      </form>
      {aoCriar && <p className="suave">Ao criar, você volta para a venda com esse cliente escolhido.</p>}
      {aviso && <p className="alerta" role="alert">{aviso}</p>}
      <section className="cartao planilha">
        {clientes.length === 0 ? <p className="vazio">Nenhum cliente ainda. Preencha o nome acima e clique em Criar cliente.</p> : (
          <table>
            <thead><tr><th>Nome</th><th>Contato</th><th>Observação</th><th className="numero">Compras</th><th className="numero">Total</th><th className="numero">Em aberto</th><th>Última</th><th /></tr></thead>
            <tbody>
              {[...clientes].sort((a, b) => a.nome.localeCompare(b.nome)).map((c) => {
                const dele = vendas.filter((v) => v.clienteId === c.id)
                const total = (l) => l.reduce((s, v) => s + (v.valor || 0), 0)
                return (
                  <tr key={c.id}>
                    <td className="larga"><input aria-label="Nome" key={c.nome} defaultValue={c.nome} onBlur={(e) => { const nome = e.target.value.trim(); if (nome && !clientes.some((x) => x.id !== c.id && x.nome.toLowerCase() === nome.toLowerCase())) mudar(c.id, { nome }); else e.target.value = c.nome }} /></td>
                    <td className="larga"><input aria-label="Contato" value={c.contato} onChange={(e) => mudar(c.id, { contato: e.target.value })} /></td>
                    <td className="larga"><input aria-label="Observação" value={c.obs} onChange={(e) => mudar(c.id, { obs: e.target.value })} /></td>
                    <td className="numero">{dele.length}</td>
                    <td className="numero">{brl(total(dele))}</td>
                    <td className="numero">{brl(total(dele.filter((v) => !v.pago)))}</td>
                    <td>{dataBR(dele.map((v) => v.data).sort().at(-1)) || 'Nenhuma'}</td>
                    <td className="centro"><button className="icone" disabled={dele.length > 0} title={dele.length ? 'Tem vendas registradas, não dá para excluir' : 'Excluir cliente'} aria-label={`Excluir ${c.nome}`} onClick={() => confirm(`Excluir ${c.nome}?`) && setDados((d) => ({ ...d, clientes: d.clientes.filter((x) => x.id !== c.id) }))}><Trash2 size={16} /></button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
