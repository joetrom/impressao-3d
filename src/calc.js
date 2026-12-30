// Aceita "1.234,56", "1.500" (milhar) e "12.5" (decimal). Vazio ou inválido vira null.
export function lerNumero(texto) {
  let t = String(texto).replace(/[R$\s]/g, '')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null
}

export const brl = (n) => (n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const num = (n, casas = 2) => (n || 0).toLocaleString('pt-BR', { maximumFractionDigits: casas })
export const peso = (g) => (g >= 1000 ? `${num(g / 1000)} kg` : `${num(g, 1)} g`)

export function hojeISO(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '')

export const custoFilamento = (linhas) =>
  linhas.reduce((s, l) => s + ((l.gramas || 0) / 1000) * (l.precoKg || 0), 0)
export const gramasTotal = (linhas) => linhas.reduce((s, l) => s + (l.gramas || 0), 0)

export const desgastePorHora = (m) =>
  m.vidaUtilHoras > 0 ? ((m.preco || 0) + (m.manutencao || 0)) / m.vidaUtilHoras : 0

// Peso, tempo, mão de obra e extras são de UMA peça. Lucro é um acréscimo sobre o custo.
export function precificar(p) {
  const horas = (p.horas || 0) + (p.minutos || 0) / 60
  const material = custoFilamento(p.filamentos)
  const energia = ((p.potenciaW || 0) / 1000) * horas * (p.precoKwh || 0)
  const maquina = horas * (p.maquinaHora || 0)
  const maoDeObra = p.maoDeObra || 0
  const falhas = (material + energia + maquina + maoDeObra) * ((p.falhaPct || 0) / 100)
  const extras = p.extras || 0
  const custo = material + energia + maquina + maoDeObra + falhas + extras
  const lucro = custo * ((p.lucroPct || 0) / 100)
  const preco = custo + lucro
  const qtd = p.qtd || 1
  return { qtd, material, energia, maquina, maoDeObra, falhas, extras, custo, lucro, preco, custoTotal: custo * qtd, total: preco * qtd }
}

// Sem custo informado, vale só o filamento gasto.
export const custoDaVenda = (v) => v.custo ?? custoFilamento(v.filamentos)
// Dinheiro que já entrou: venda em aberto ainda não conta.
export const recebidoDaVenda = (v) => (v.pago ? v.valor || 0 : 0)
// Lucro da venda depois de paga. Sem valor cobrado conta como 0, ou seja, prejuízo do custo.
export const lucroDaVenda = (v) => (v.valor || 0) - custoDaVenda(v)

const centavos = (n) => Math.round(n * 100) / 100

// Mudou a quantidade: filamento e custo, que são o total da venda, acompanham na mesma proporção.
export function mudarQtd(v, qtd) {
  if (!qtd) return { qtd } // campo vazio no meio da digitação
  const vezes = qtd / (v.qtd || 1)
  return {
    qtd,
    filamentos: v.filamentos.map((l) => ({ ...l, gramas: l.gramas == null ? null : Math.round(l.gramas * vezes * 100) / 100 })),
    custo: v.custo == null ? null : centavos(v.custo * vezes),
  }
}

// Mudou o filamento: o custo preenchido sobe ou desce só a diferença do material (com as falhas do cálculo).
export function mudarFilamentos(v, filamentos) {
  if (v.custo == null) return { filamentos }
  const diferenca = (custoFilamento(filamentos) - custoFilamento(v.filamentos)) * (1 + (v.falhaPct || 0) / 100)
  return { filamentos, custo: Math.max(0, centavos(v.custo + diferenca)) }
}

// Enquanto o valor cobrado for o sugerido, ele acompanha. Se foi digitado outro, fica como está.
export function mudarRascunho(r, parte, config, configAntes = config) {
  const novo = { ...r, ...parte }
  const segue = !('valor' in parte) && r.valor != null && Math.abs(r.valor - sugeridoDaVenda(r, configAntes)) < 0.025
  return segue ? { ...novo, valor: sugeridoDaVenda(novo, config) } : novo
}

// Preço por kg das configurações de hoje, menos onde foi digitado outro na precificação.
export const comPrecosAtuais = (linhas, config) => linhas.map((l) => (l.precoProprio ? l
  : { ...l, precoKg: config.filamentos.find((f) => f.nome === l.tipo)?.precoKg ?? l.precoKg }))

// lucroProprio: só em vendas registradas quando a precificação deixava trocar o lucro.
// Segue as configurações de hoje, também nas vendas antigas. O custo e o valor cobrado delas não mudam.
export const sugeridoDaVenda = (v, config) => {
  const hoje = { ...v, ...mudarFilamentos(v, comPrecosAtuais(v.filamentos, config)) }
  return Math.round(custoDaVenda(hoje) * (100 + (v.lucroProprio ?? config.lucroPct ?? 0))) / 100
}
