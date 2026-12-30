import { useRef, useState } from 'react'
import { Download, LogOut, Plus, Trash2, Upload } from 'lucide-react'
import { brl, desgastePorHora, hojeISO } from '../calc.js'
import { CampoNumero, Rotulo } from '../campos.jsx'
import { temaEscuro, usarTemaEscuro } from '../tema.js'
import { baixar, dadosValidos, novoId } from '../store.js'

export default function Configuracoes({ dados, setDados, mudarConfig, email, aoSair }) {
  const c = dados.config
  const arquivo = useRef(null)
  const [aviso, setAviso] = useState('')
  const [escuro, setEscuro] = useState(temaEscuro)
  const n = (chave) => ({ valor: c[chave], aoMudar: (v) => mudarConfig({ ...c, [chave]: v }) })
  const m = (chave) => ({ valor: c.maquina[chave], aoMudar: (v) => mudarConfig({ ...c, maquina: { ...c.maquina, [chave]: v } }) })
  const filamento = (id, parte) => mudarConfig({ ...c, filamentos: c.filamentos.map((f) => (f.id === id ? { ...f, ...parte } : f)) })

  const restaurar = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      const d = JSON.parse(await f.text())
      if (!dadosValidos(d)) throw new Error('formato')
      if (!confirm(`Trocar tudo pelo backup (${d.vendas.length} vendas, ${d.clientes.length} clientes)? Os dados atuais serão substituídos.`)) return
      setDados(d)
      mudarConfig(d.config)
      setAviso('Backup restaurado.')
    } catch { setAviso('Esse arquivo não é um backup válido.') }
  }

  return (
    <>
      <header className="topo"><h1>Configurações</h1><span className="suave">Salva sozinho</span></header>
      <div className="colunas">
        <section className="cartao">
          <h2>Aparência</h2>
          <label className="opcao">
            <input type="checkbox" checked={escuro} onChange={(e) => { setEscuro(e.target.checked); usarTemaEscuro(e.target.checked) }} />
            Modo escuro
          </label>
          <p className="suave">Vale para este aparelho.</p>
        </section>
        <section className="cartao">
          <h2>Filamentos</h2>
          <p className="suave">Preço médio que você paga por kg.</p>
          {c.filamentos.map((f) => (
            <div className="filamento-config" key={f.id}>
              <input aria-label="Nome do filamento" placeholder="Nome" value={f.nome} onChange={(e) => filamento(f.id, { nome: e.target.value })} />
              <CampoNumero aria-label={`Preço do ${f.nome}`} antes="R$" depois="/kg" valor={f.precoKg} aoMudar={(precoKg) => filamento(f.id, { precoKg })} />
              <button className="icone" disabled={c.filamentos.length === 1} aria-label={`Excluir ${f.nome}`} title="Excluir filamento" onClick={() => mudarConfig({ ...c, filamentos: c.filamentos.filter((x) => x.id !== f.id) })}><Trash2 size={16} /></button>
            </div>
          ))}
          <button onClick={() => mudarConfig({ ...c, filamentos: [...c.filamentos, { id: novoId(), nome: '', precoKg: null }] })}><Plus size={16} />Outro filamento</button>
        </section>
        <section className="cartao">
          <h2>Energia, falhas e lucro</h2>
          <div className="grade">
            <Rotulo nome="Energia" dica="Tarifa da conta de luz"><CampoNumero antes="R$" depois="/kWh" {...n('precoKwh')} /></Rotulo>
            <Rotulo nome="Falhas" dica="Acrescentado ao custo"><CampoNumero depois="%" {...n('falhaPct')} /></Rotulo>
            <Rotulo nome="Lucro" dica="Sobre o custo: 100% dobra"><CampoNumero depois="%" {...n('lucroPct')} /></Rotulo>
          </div>
        </section>
        <section className="cartao">
          <h2>Máquina</h2>
          <div className="grade">
            <Rotulo nome="Nome"><input value={c.maquina.nome} onChange={(e) => mudarConfig({ ...c, maquina: { ...c.maquina, nome: e.target.value } })} /></Rotulo>
            <Rotulo nome="Consumo médio"><CampoNumero depois="W" {...m('potenciaW')} /></Rotulo>
            <Rotulo nome="Preço de compra"><CampoNumero antes="R$" {...m('preco')} /></Rotulo>
            <Rotulo nome="Manutenção prevista"><CampoNumero antes="R$" {...m('manutencao')} /></Rotulo>
            <Rotulo nome="Vida útil"><CampoNumero depois="h" {...m('vidaUtilHoras')} /></Rotulo>
          </div>
          <p>Desgaste: <b>{brl(desgastePorHora(c.maquina))} por hora</b></p>
        </section>
        <section className="cartao">
          <h2>{email ? 'Conta e backup' : 'Backup'}</h2>
          <p className="suave">{email ? `Salvo na nuvem, na conta ${email}.` : 'Tudo fica salvo só neste navegador. Baixe uma cópia de vez em quando.'}</p>
          <div className="acoes">
            <button onClick={() => baixar(`backup-impressao3d-${hojeISO()}.json`, JSON.stringify(dados, null, 2), 'application/json')}><Download size={16} />Baixar backup</button>
            <button onClick={() => arquivo.current.click()}><Upload size={16} />Restaurar</button>
            {aoSair && <button onClick={aoSair}><LogOut size={16} />Sair da conta</button>}
            <input ref={arquivo} type="file" accept=".json" hidden onChange={restaurar} />
          </div>
          {aviso && <p role="status">{aviso}</p>}
        </section>
      </div>
    </>
  )
}
