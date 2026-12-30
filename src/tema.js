// Claro é o padrão. A escolha vale para este aparelho, não para a conta.
export const temaEscuro = () => document.documentElement.dataset.tema === 'escuro'

export function usarTemaEscuro(escuro) {
  if (escuro) document.documentElement.dataset.tema = 'escuro'
  else delete document.documentElement.dataset.tema
  document.querySelector('meta[name=theme-color]').content = escuro ? '#1b1b1e' : '#f3f2f5'
  try { localStorage.setItem('tema', escuro ? 'escuro' : 'claro') } catch { /* sem armazenamento: vale até recarregar */ }
}
