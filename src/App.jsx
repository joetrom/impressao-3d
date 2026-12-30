import { useEffect, useState } from 'react'
import { Calculator, LayoutDashboard, Printer, Settings, Table2, Users } from 'lucide-react'
import { useDadosLocais, useDadosNuvem } from './store.js'
import { comPrecosAtuais, mudarFilamentos, mudarRascunho } from './calc.js'
import { TEM_NUVEM, aoMudarUsuario, criarConta, entrar, recuperarSenha, sair } from './nuvem.js'
import Painel from './pages/Painel.jsx'
import Precificacao, { formInicial, padroes } from './pages/Precificacao.jsx'
import Vendas, { vendaVazia } from './pages/Vendas.jsx'
import Clientes from './pages/Clientes.jsx'
import Configuracoes from './pages/Configuracoes.jsx'

const PAGINAS = [
  ['painel', 'Painel', LayoutDashboard],
  ['precificacao', 'Precificação', Calculator],
  ['vendas', 'Vendas', Table2],
  ['clientes', 'Clientes', Users],
  ['configuracoes', 'Configurações', Settings],
]

function Aviso({ children }) {
  return <div className="entrada"><div className="cartao"><Printer size={44} /><h1>Impressão 3D</h1>{children}</div></div>
}

const ERROS = {
  'auth/configuration-not-found': 'O login por e-mail e senha ainda não foi ativado no Firebase.',
  'auth/operation-not-allowed': 'O login por e-mail e senha ainda não foi ativado no Firebase.',
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'Esse e-mail não parece válido.',
  'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Use "Já tenho conta".',
  'auth/weak-password': 'Use uma senha com pelo menos 6 caracteres.',
  'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem conexão. Confira a internet e tente de novo.',
}

function Entrar() {
  const [nova, setNova] = useState(false)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [recado, setRecado] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const tentar = async (acao, recadoFinal = '') => {
    setErro('')
    setRecado('')
    setOcupado(true)
    try {
      await acao()
      setRecado(recadoFinal)
    } catch (e) {
      setErro(ERROS[e.code] ?? `Não deu certo (${e.code ?? e.message}).`)
    }
    setOcupado(false)
  }

  return (
    <Aviso>
      <p>Suas vendas em qualquer aparelho.</p>
      <form onSubmit={(e) => { e.preventDefault(); tentar(() => (nova ? criarConta : entrar)(email.trim(), senha)) }}>
        <label className="rotulo"><span>E-mail</span><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="rotulo"><span>Senha</span><input type="password" required minLength={nova ? 6 : undefined} autoComplete={nova ? 'new-password' : 'current-password'} value={senha} onChange={(e) => setSenha(e.target.value)} />{nova && <small>Pelo menos 6 caracteres</small>}</label>
        <button className="principal" disabled={ocupado}>{nova ? 'Criar conta' : 'Entrar'}</button>
      </form>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      {recado && <p role="status">{recado}</p>}
      <div className="acoes">
        <button className="texto" onClick={() => { setNova(!nova); setErro(''); setRecado('') }}>{nova ? 'Já tenho conta' : 'Criar conta'}</button>
        {!nova && <button className="texto" disabled={ocupado} onClick={() => (email.trim() ? tentar(() => recuperarSenha(email.trim()), 'Se houver uma conta com esse e-mail, a mensagem para trocar a senha já foi enviada.') : setErro('Digite seu e-mail primeiro.'))}>Esqueci a senha</button>}
      </div>
    </Aviso>
  )
}

function ComNuvem({ usuario }) {
  const [dados, setDados, erro, enviar] = useDadosNuvem(usuario.uid)
  if (!dados) return <Aviso>{erro ? <p className="alerta" role="alert">{erro}</p> : <p role="status">Carregando seus dados</p>}</Aviso>
  return <Sistema dados={dados} setDados={setDados} erro={erro} email={usuario.email} aoSair={() => { enviar(); sair() }} />
}

function Local() {
  const [dados, setDados, erro] = useDadosLocais()
  return <Sistema dados={dados} setDados={setDados} erro={erro} />
}

export default function App() {
  const [usuario, setUsuario] = useState()
  useEffect(() => (TEM_NUVEM ? aoMudarUsuario(setUsuario) : undefined), [])
  if (!TEM_NUVEM) return <Local />
  if (usuario === undefined) return <Aviso><p role="status">Carregando</p></Aviso>
  return usuario ? <ComNuvem key={usuario.uid} usuario={usuario} /> : <Entrar />
}

// A tela fica no endereço (#vendas): o F5 mantém e o voltar do navegador funciona.
const telaDoEndereco = () => PAGINAS.find(([id]) => `#${id}` === window.location.hash)?.[0] ?? 'painel'
function usePagina() {
  const [pagina, setPagina] = useState(telaDoEndereco)
  useEffect(() => {
    const aoMudar = () => setPagina(telaDoEndereco())
    window.addEventListener('hashchange', aoMudar)
    return () => window.removeEventListener('hashchange', aoMudar)
  }, [])
  return [pagina, (id) => { window.location.hash = id; setPagina(id) }]
}

function Sistema({ dados, setDados, erro, email, aoSair }) {
  const [pagina, setPagina] = usePagina()
  const [form, setForm] = useState(() => formInicial(dados.config))
  const [rascunho, setRascunho] = useState(() => vendaVazia(dados.config))
  // Mudou a configuração: atualiza os preços do que está sendo digitado, sem apagar o resto.
  const mudarConfig = (config) => {
    setDados((d) => ({ ...d, config }))
    setForm((f) => ({ ...f, ...padroes(config), filamentos: comPrecosAtuais(f.filamentos, config) }))
    setRascunho((r) => mudarRascunho(r, mudarFilamentos(r, comPrecosAtuais(r.filamentos, config)), config, dados.config))
  }
  // Veio do "Cadastrar cliente" de uma venda ('nova' ou o id): o cliente criado já entra nela.
  const [vendaEsperando, setVendaEsperando] = useState(null)
  useEffect(() => { if (pagina !== 'clientes') setVendaEsperando(null) }, [pagina])
  const cadastrarCliente = (venda) => { setVendaEsperando(venda); setPagina('clientes') }
  const usarCliente = (clienteId) => {
    if (vendaEsperando === 'nova') setRascunho((r) => ({ ...r, clienteId }))
    else setDados((d) => ({ ...d, vendas: d.vendas.map((v) => (v.id === vendaEsperando ? { ...v, clienteId } : v)) }))
    setPagina('vendas')
  }
  const props = { dados, setDados, ir: setPagina }

  return (
    <div className="app">
      <aside>
        <div className="marca"><Printer size={22} /><span>Impressão 3D</span></div>
        <nav>
          {PAGINAS.map(([id, nome, Icone]) => (
            <button key={id} data-cor={id} aria-current={pagina === id ? 'page' : undefined} onClick={() => setPagina(id)}>
              <Icone size={18} /><span>{nome}</span>
            </button>
          ))}
        </nav>
      </aside>
      <main data-cor={pagina}>
        {erro && <p className="alerta" role="alert">{erro}</p>}
        {pagina === 'painel' && <Painel {...props} />}
        {pagina === 'precificacao' && <Precificacao {...props} form={form} setForm={setForm} registrar={(v) => { setRascunho({ ...vendaVazia(dados.config), ...v }); setPagina('vendas') }} />}
        {pagina === 'vendas' && <Vendas {...props} rascunho={rascunho} setRascunho={setRascunho} cadastrarCliente={cadastrarCliente} />}
        {pagina === 'clientes' && <Clientes {...props} aoCriar={vendaEsperando ? usarCliente : undefined} />}
        {pagina === 'configuracoes' && <Configuracoes {...props} mudarConfig={mudarConfig} email={email} aoSair={aoSair} />}
      </main>
    </div>
  )
}
