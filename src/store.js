import { useCallback, useEffect, useRef, useState } from 'react'
import { contaNova, gravar, ouvir, trazerDoLugarAntigo } from './nuvem.js'

const CHAVE = 'precificacao-3d'
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

export const PADRAO = {
  config: {
    filamentos: [
      { id: 'pla', nome: 'PLA', precoKg: 100 },
      { id: 'petg', nome: 'PETG', precoKg: 70 },
    ],
    precoKwh: 1,
    maquina: { nome: 'Bambu Lab A2L com AMS', preco: 6400, manutencao: 600, vidaUtilHoras: 5000, potenciaW: 150 },
    falhaPct: 10,
    lucroPct: 50,
  },
  clientes: [],
  vendas: [],
}

export const dadosValidos = (d) =>
  Boolean(
    d?.config?.maquina && Array.isArray(d.config.filamentos) && Array.isArray(d.clientes) &&
    Array.isArray(d.vendas) && d.vendas.every((v) => v.id && typeof v.data === 'string' && Array.isArray(v.filamentos)),
  )

function carregar() {
  const bruto = localStorage.getItem(CHAVE)
  if (!bruto) return PADRAO
  try {
    const d = JSON.parse(bruto)
    if (dadosValidos(d)) return d
  } catch { /* cai na cópia abaixo */ }
  localStorage.setItem(`${CHAVE}-corrompido`, bruto) // não perde o que estava salvo
  return PADRAO
}

export function useDadosLocais() {
  const [dados, setDados] = useState(carregar)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(dados))
      setErro(false)
    } catch { setErro(true) }
  }, [dados])
  // Outra aba aberta gravou: acompanha, para uma não apagar a outra.
  useEffect(() => {
    const aoMudar = (e) => { if (e.key === CHAVE && e.newValue) setDados(JSON.parse(e.newValue)) }
    window.addEventListener('storage', aoMudar)
    return () => window.removeEventListener('storage', aoMudar)
  }, [])
  return [dados, setDados, erro && 'O navegador não conseguiu salvar. Baixe um backup em Configurações antes de fechar.']
}

// O que mudou entre dois estados, como Map de "colecao/id" para conteúdo (null = apagar).
export function diferencas(antes, depois) {
  const m = new Map()
  for (const nome of ['vendas', 'clientes']) {
    const velhos = new Map((antes?.[nome] ?? []).map((x) => [x.id, x]))
    for (const x of depois[nome]) {
      if (velhos.get(x.id) !== x) m.set(`${nome}/${x.id}`, x)
      velhos.delete(x.id)
    }
    for (const id of velhos.keys()) m.set(`${nome}/${id}`, null)
  }
  if (antes?.config !== depois.config) m.set('ajustes/config', depois.config)
  return m
}

// Junta o que chegou da nuvem, sem mexer no que ainda está sendo editado aqui.
export function juntar(dados, nome, recebidos, pendentes) {
  const validos = recebidos.filter((r) => !r.minha && !pendentes.has(`${nome}/${r.id}`))
  if (!validos.length) return dados
  if (nome === 'ajustes') return { ...dados, config: validos.find((r) => r.id === 'config')?.valor ?? dados.config }
  const mapa = new Map(dados[nome].map((x) => [x.id, x]))
  for (const { id, valor } of validos) valor ? mapa.set(id, valor) : mapa.delete(id)
  // O id começa pela hora de criação: o mais novo fica em cima.
  return { ...dados, [nome]: [...mapa.values()].sort((a, b) => (a.id < b.id ? 1 : -1)) }
}

export function useDadosNuvem(uid) {
  const [dados, mostrar] = useState(null)
  const [erro, setErro] = useState('')
  const atual = useRef(PADRAO)
  const pendentes = useRef(new Map())
  const relogio = useRef()

  const enviar = useCallback(() => {
    clearTimeout(relogio.current)
    if (!pendentes.current.size) return
    const lote = pendentes.current
    pendentes.current = new Map()
    gravar(uid, lote).then(() => setErro(''), () => setErro('A última mudança não foi salva na nuvem. Baixe um backup em Configurações.'))
  }, [uid])

  const setDados = useCallback((mudanca) => {
    const antes = atual.current
    atual.current = typeof mudanca === 'function' ? mudanca(antes) : mudanca
    for (const [k, v] of diferencas(antes, atual.current)) pendentes.current.set(k, v)
    mostrar(atual.current)
    clearTimeout(relogio.current)
    relogio.current = setTimeout(enviar, 500) // espera parar de digitar
  }, [enviar])

  useEffect(() => {
    let vivo = true
    const paradas = []
    const falhou = () => vivo && setErro('Não consegui carregar seus dados da nuvem. Confira a internet e recarregue a página.')
    const comecar = async () => {
      if ((await contaNova(uid)) && !(await trazerDoLugarAntigo(uid))) {
        // Primeira entrada: leva para a nuvem o que já estava neste navegador.
        const locais = carregar()
        await gravar(uid, diferencas(null, locais))
        const bruto = localStorage.getItem(CHAVE)
        if (bruto) localStorage.setItem(`${CHAVE}-enviado`, bruto)
        localStorage.removeItem(CHAVE)
      }
      if (!vivo) return
      const faltam = new Set(['ajustes', 'vendas', 'clientes'])
      for (const nome of [...faltam]) {
        paradas.push(ouvir(uid, nome, (recebidos) => {
          atual.current = juntar(atual.current, nome, recebidos, pendentes.current)
          faltam.delete(nome)
          if (!faltam.size) mostrar(atual.current)
        }, falhou))
      }
    }
    comecar().catch(falhou)
    const aoEsconder = () => document.visibilityState === 'hidden' && enviar()
    document.addEventListener('visibilitychange', aoEsconder)
    window.addEventListener('pagehide', enviar)
    return () => {
      vivo = false
      enviar()
      paradas.forEach((p) => p())
      document.removeEventListener('visibilitychange', aoEsconder)
      window.removeEventListener('pagehide', enviar)
    }
  }, [uid, enviar])

  return [dados, setDados, erro, enviar]
}

export const CLIENTE_PADRAO = { id: 'cliente-padrao', nome: 'Cliente Padrão', contato: '', obs: '' }

// Acha o cliente pelo nome ou cria. Sem nome, usa o Cliente Padrão. Devolve [clientes, id].
export function acharOuCriarCliente(clientes, nome) {
  const limpo = nome.trim()
  if (!limpo || limpo.toLowerCase() === CLIENTE_PADRAO.nome.toLowerCase()) {
    const existe = clientes.some((c) => c.id === CLIENTE_PADRAO.id)
    return [existe ? clientes : [...clientes, CLIENTE_PADRAO], CLIENTE_PADRAO.id]
  }
  const achado = clientes.find((c) => c.nome.toLowerCase() === limpo.toLowerCase())
  if (achado) return [clientes, achado.id]
  const novo = { id: novoId(), nome: limpo, contato: '', obs: '' }
  return [[...clientes, novo], novo.id]
}

export function baixar(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
