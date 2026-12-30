import { initializeApp } from 'firebase/app'
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut,
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, doc, getDocFromCache, getDocFromServer, getDocsFromServer, initializeFirestore, onSnapshot,
  persistentLocalCache, persistentMultipleTabManager, writeBatch,
} from 'firebase/firestore'

const env = import.meta.env
const EMULADOR = env.VITE_FIREBASE_EMULADOR === '1'
export const TEM_NUVEM = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID)

let auth, db
if (TEM_NUVEM) {
  const app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID,
  })
  auth = getAuth(app)
  // O cache guarda as mudanças feitas sem internet e envia quando ela volta.
  db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  if (EMULADOR) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
}

export const aoMudarUsuario = (f) => onAuthStateChanged(auth, f)
export const sair = () => signOut(auth)
export const entrar = (email, senha) => signInWithEmailAndPassword(auth, email, senha)
export const criarConta = (email, senha) => createUserWithEmailAndPassword(auth, email, senha)
export function recuperarSenha(email) {
  auth.languageCode = 'pt-BR'
  return sendPasswordResetEmail(auth, email)
}

// impressao3d/{conta}/ajustes, vendas e clientes. Outros sistemas do projeto usam outra coleção.
const RAIZ = 'impressao3d'
const RAIZ_ANTIGA = 'usuarios'
const caminho = (uid, chave, raiz = RAIZ) => doc(db, raiz, uid, ...chave.split('/'))

// mudancas: Map de "colecao/id" para o conteúdo, ou null para apagar.
export async function gravar(uid, mudancas, raiz = RAIZ) {
  const lista = [...mudancas]
  // O Firestore aceita até 500 gravações por lote.
  const lotes = []
  for (let i = 0; i < lista.length; i += 450) {
    const lote = writeBatch(db)
    for (const [chave, valor] of lista.slice(i, i + 450)) {
      if (valor === null) lote.delete(caminho(uid, chave, raiz))
      else lote.set(caminho(uid, chave, raiz), valor)
    }
    lotes.push(lote.commit())
  }
  await Promise.all(lotes)
}

export async function contaNova(uid) {
  const ref = caminho(uid, 'ajustes/config')
  const noCache = await getDocFromCache(ref).catch(() => null)
  if (noCache?.exists()) return false
  return !(await getDocFromServer(ref)).exists()
}

// Leva os dados do lugar antigo para o novo. Só apaga os antigos depois que a cópia foi salva.
// Devolve false se não havia nada lá.
export async function trazerDoLugarAntigo(uid) {
  const achados = new Map()
  for (const nome of ['vendas', 'clientes', 'ajustes']) {
    const s = await getDocsFromServer(collection(db, RAIZ_ANTIGA, uid, nome))
    s.forEach((d) => achados.set(`${nome}/${d.id}`, d.data()))
  }
  if (!achados.has('ajustes/config')) return false
  await gravar(uid, achados)
  await gravar(uid, new Map([...achados.keys()].map((k) => [k, null])), RAIZ_ANTIGA)
  return true
}

export function ouvir(uid, nome, aoReceber, aoErrar) {
  return onSnapshot(collection(db, RAIZ, uid, nome), (s) => {
    aoReceber(s.docChanges().map((c) => ({
      id: c.doc.id, valor: c.type === 'removed' ? null : c.doc.data(), minha: c.doc.metadata.hasPendingWrites,
    })))
  }, aoErrar)
}
