import { useRef, useState } from 'react'
import { Download, Trash2 } from 'lucide-react'
import { brl, custoDaVenda, custoFilamento, dataBR, gramasTotal, hojeISO, lucroDaVenda, mudarFilamentos, mudarQtd, mudarRascunho, num, peso, sugeridoDaVenda } from '../calc.js'
import { CampoNumero, Filamentos, linhaFilamento } from '../campos.jsx'
import SeletorMes, { RECENTES, noPeriodo } from '../SeletorMes.jsx'
import { CLIENTE_PADRAO, baixar, comClientePadrao, novoId } from '../store.js'

export const vendaVazia = (c) => ({
  data: hojeISO(), clienteId: CLIENTE_PADRAO.id, peca: '', qtd: 1, filamentos: [linhaFilamento(c.filamentos[0])],
  custo: null, valor: null, pago: false,
})

const CADASTRAR = '+cadastrar'

function CampoCliente({ id, clientes, aoMudar, aoCadastrar }) {
  const lista = comClientePadrao(clientes).slice().sort((a, b) => a.nome.localeCompare(b.nome))
  return (
    <select aria-label="Cliente" value={id ?? ''} onChange={(e) => (e.target.value === CADASTRAR ? aoCadastrar() : aoMudar(e.target.value))}>
      {!lista.some((c) => c.id === id) && <option value={id ?? ''}>Escolha</option>}
      {lista.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
      <option value={CADASTRAR}>+ Cadastrar cliente</option>
    </select>
  )
}

// Preço sugerido e quanto o valor cobrado ficou acima ou abaixo dele.
function Comparacao({ valor, sugerido }) {
  if (!sugerido) return null
  const dif = valor == null ? null : Math.round((valor - sugerido) * 100) / 100
  return (
    <span className="comparacao">{brl(sugerido)}
      {dif !== null && <small className={dif < 0 ? 'negativo' : 'positivo'}>{dif === 0 ? 'igual' : `${brl(Math.abs(dif))} ${dif > 0 ? 'a mais' : 'a menos'}`}</small>}
    </span>
  )
}

function Celulas({ v, mudar, config, cliente }) {
  const lucro = lucroDaVenda(v)
  // Calcula a partir de como a venda estava ao entrar no campo, para não somar arredondamento a cada tecla.
  const inicio = useRef(null)
  const base = () => (inicio.current ??= v)
  const foco = { onFocus: () => { inicio.current = v }, onBlur: () => { inicio.current = null } }
  // Saiu com a quantidade vazia: volta a que estava, senão a próxima multiplicaria do zero.
  const sairDaQtd = () => {
    if (!v.qtd && inicio.current?.qtd) mudar(mudarQtd(inicio.current, inicio.current.qtd))
    inicio.current = null
  }
  return (
    <>
      <td><input type="date" aria-label="Data" value={v.data} onChange={(e) => e.target.value && mudar({ data: e.target.value })} /></td>
      <td className="larga">{cliente}</td>
      <td className="larga"><input aria-label="Peça" value={v.peca} placeholder="Peça" onChange={(e) => mudar({ peca: e.target.value })} /></td>
      <td className="curta" {...foco} onBlur={sairDaQtd}><CampoNumero aria-label="Quantidade" valor={v.qtd} aoMudar={(qtd) => mudar(mudarQtd(base(), qtd))} /></td>
      <td {...foco}><Filamentos linhas={v.filamentos} opcoes={config.filamentos} aoMudar={(filamentos) => mudar(mudarFilamentos(base(), filamentos))} /></td>
      <td className="media"><CampoNumero aria-label="Custo" antes="R$" placeholder={num(custoFilamento(v.filamentos))} valor={v.custo} aoMudar={(custo) => mudar({ custo })} /></td>
      <td className="media"><CampoNumero aria-label="Valor da venda" antes="R$" placeholder="0" valor={v.valor} aoMudar={(valor) => mudar({ valor })} /></td>
      <td className="numero"><Comparacao valor={v.valor} sugerido={sugeridoDaVenda(v, config)} /></td>
      <td className={`numero ${lucro < 0 ? 'negativo' : ''}`}>{brl(lucro)}</td>
      <td className="centro"><input type="checkbox" aria-label="Pago" checked={v.pago} onChange={(e) => mudar({ pago: e.target.checked })} /></td>
    </>
  )
}

export default function Vendas({ dados, setDados, rascunho, setRascunho, cadastrarCliente }) {
  const { config, clientes, vendas } = dados
  const [busca, setBusca] = useState('')
  const [mes, setMes] = useState(RECENTES)
  const [aviso, setAviso] = useState('')
  const nomeDe = (id) => clientes.find((c) => c.id === id)?.nome ?? ''

  const mudar = (id, parte) => setDados((d) => ({ ...d, vendas: d.vendas.map((v) => (v.id === id ? { ...v, ...parte } : v)) }))
  const mudarCliente = (id, clienteId) => setDados((d) => ({
    ...d,
    clientes: clienteId === CLIENTE_PADRAO.id ? comClientePadrao(d.clientes) : d.clientes,
    vendas: d.vendas.map((v) => (v.id === id ? { ...v, clienteId } : v)),
  }))

  const salvar = (e) => {
    e?.preventDefault()
    if (!rascunho.peca.trim()) return setAviso('Preencha o nome da peça.')
    const venda = rascunho
    // Cliente excluído enquanto a venda era preenchida: cai no padrão.
    const clienteId = clientes.some((c) => c.id === venda.clienteId) ? venda.clienteId : CLIENTE_PADRAO.id
    const lista = clienteId === CLIENTE_PADRAO.id ? comClientePadrao(clientes) : clientes
    setDados((d) => ({ ...d, clientes: lista, vendas: [{ ...venda, valor: venda.valor ?? 0, id: novoId(), clienteId }, ...d.vendas] }))
    setRascunho({ ...vendaVazia(config), data: rascunho.data })
    setAviso('')
    setBusca('')
    setMes(noPeriodo(venda.data, RECENTES) ? RECENTES : '') // a venda salva sempre aparece
  }

  const termo = busca.trim().toLowerCase()
  const visiveis = vendas.filter((v) =>
    noPeriodo(v.data, mes) &&
    (!termo || `${v.peca} ${nomeDe(v.clienteId)} ${v.filamentos.map((f) => f.tipo).join(' ')}`.toLowerCase().includes(termo)))
  const soma = (f) => visiveis.reduce((s, v) => s + f(v), 0)

  const exportar = () => {
    // Aspas em tudo; texto que começa com = + - @ ganha apóstrofo para o Excel não tratar como fórmula.
    const texto = (t) => `"${String(t).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`
    const valor = (n) => (n || 0).toFixed(2).replace('.', ',')
    const linhas = visiveis.map((v) => [
      dataBR(v.data), texto(nomeDe(v.clienteId)), texto(v.peca), num(v.qtd).replace(/\./g, ''),
      texto(v.filamentos.map((f) => `${f.tipo} ${num(f.gramas)} g`).join(' + ')), valor(gramasTotal(v.filamentos)),
      valor(custoDaVenda(v)), valor(v.valor), valor(sugeridoDaVenda(v, config)), valor(lucroDaVenda(v)), v.pago ? 'Sim' : 'Não',
    ].join(';'))
    baixar('vendas.csv', '\ufeff' + ['Data;Cliente;Peça;Qtd;Filamentos;Gramas;Custo;Valor cobrado;Preço sugerido;Lucro ao receber;Pago', ...linhas].join('\r\n'), 'text/csv')
  }

  return (
    <>
      <header className="topo">
        <h1>Vendas</h1>
        <div className="acoes">
          <input type="search" aria-label="Buscar" placeholder="Buscar peça, cliente, filamento" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <SeletorMes valor={mes} aoMudar={setMes} opcional />
          <button onClick={exportar} disabled={!visiveis.length}><Download size={16} />Baixar CSV</button>
        </div>
      </header>
      <section className="cartao planilha">
        <table>
          <thead><tr><th>Data</th><th>Cliente</th><th>Peça</th><th>Qtd</th><th>Filamento gasto (total)</th><th>Custo</th><th>Valor cobrado</th><th className="numero">Sugerido</th><th className="numero">Lucro ao receber</th><th className="centro">Pago</th><th /></tr></thead>
          <tbody>
            <tr className="nova" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && salvar(e)}>
              <Celulas
                v={rascunho} config={config} mudar={(p) => setRascunho((r) => mudarRascunho(r, p, config))}
                cliente={<CampoCliente id={rascunho.clienteId} clientes={clientes} aoMudar={(clienteId) => setRascunho((r) => ({ ...r, clienteId }))} aoCadastrar={() => cadastrarCliente('nova')} />}
              />
              <td><button className="principal" onClick={salvar}>Salvar</button></td>
            </tr>
            {visiveis.map((v) => (
              <tr key={v.id}>
                <Celulas v={v} config={config} mudar={(p) => mudar(v.id, p)} cliente={<CampoCliente id={v.clienteId} clientes={clientes} aoMudar={(clienteId) => mudarCliente(v.id, clienteId)} aoCadastrar={() => cadastrarCliente(v.id)} />} />
                <td className="centro">
                  <button className="icone" title="Excluir venda" aria-label={`Excluir venda ${v.peca}`} onClick={() => confirm(`Excluir a venda "${v.peca}"?`) && setDados((d) => ({ ...d, vendas: d.vendas.filter((x) => x.id !== v.id) }))}><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
          {visiveis.length > 0 && (
            <tfoot><tr>
              <td colSpan="4">{visiveis.length} {visiveis.length === 1 ? 'venda' : 'vendas'}</td>
              <td>{peso(soma((v) => gramasTotal(v.filamentos)))}</td><td>{brl(soma(custoDaVenda))}</td>
              <td>{brl(soma((v) => v.valor || 0))}</td><td className="numero">{brl(soma((v) => sugeridoDaVenda(v, config)))}</td><td className="numero">{brl(soma(lucroDaVenda))}</td><td colSpan="2" />
            </tr></tfoot>
          )}
        </table>
        {!visiveis.length && <p className="vazio">{vendas.length ? mes === RECENTES ? 'Nenhuma venda nos últimos 30 dias. Troque o período para ver as antigas.' : 'Nenhuma venda com esse filtro.' : 'Preencha a primeira linha e aperte Enter para salvar a venda.'}</p>}
      </section>
      {aviso && <p className="alerta" role="alert">{aviso}</p>}
      <p className="suave">Clique em qualquer célula para editar. Com o custo vazio, conta só o filamento gasto. Mudar a quantidade ajusta filamento, custo e preço sugerido. O sugerido segue o preço do filamento e o lucro das configurações.</p>
    </>
  )
}
