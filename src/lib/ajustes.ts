import type { AppUser } from './types'
import type { RawQuestion } from './questions'
import { firebaseConfig } from './firebaseConfig'

// Ajustes do banco de questões feitos pela tela de administrador. Ficam no Firestore (coleção
// `questoes_ajustes`, um documento por questão) e são aplicados por cima dos arquivos do app, pelo id:
// questão nova, correção de texto/gabarito/explicação ou inativação, sem precisar publicar o app.

export const COLECAO_AJUSTES = 'questoes_ajustes'
export const ADMIN_USERNAME = 'hileydson' // as regras do Firestore (firestore.rules) restringem a escrita a esta conta e ao UID Google abaixo

// No modo local (sem Firebase, só no seu computador) qualquer conta é administradora; publicado, só a conta hileydson
// UID da conta Google do dono (não é segredo; a permissão real é conferida nas regras do Firestore)
export const ADMIN_UID_GOOGLE = 'DCxpyi0tk7U3P1LTTANbhXa7hwI3'

export const ehAdmin = (u: AppUser | null | undefined) =>
  !!u && (!firebaseConfig || u.uid === ADMIN_UID_GOOGLE || (u.provider !== 'google' && u.username === ADMIN_USERNAME))

// Um ajuste é uma questão completa (nova ou substituta) ou um trecho com `id` + campos a trocar
export type Ajuste = Partial<RawQuestion> & { id: string }

const CAMPOS = ['id', 'm', 'a', 's', 't', 'q', 'o', 'c', 'e', 'x', 'r', 'rc', 'inativa'] as const
const MATERIAS = ['POR', 'RLE', 'ATU', 'ETI', 'ESP', 'BAN', 'VEN', 'INF', 'PES']
const AREAS: Record<string, string[]> = {
  RLE: ['RL', 'EST', 'MF'],
  ESP: ['PDS', 'GOV', 'PRG', 'BD', 'WEB', 'ARQ', 'DEV', 'SO', 'RED', 'SRV', 'SEG', 'NUV', 'ING']
}
const ID_RE = /^[A-Za-z0-9._-]{1,60}$/

/** Junta o ajuste à questão original (se existir). `inativa: ''` reativa uma questão inativada. */
export function aplicar(base: RawQuestion | undefined, a: Ajuste): RawQuestion {
  return { ...(base ?? {}), ...a } as RawQuestion
}

/** Confere um ajuste (já fundido com a questão original, quando há). Devolve a lista de problemas. */
export function validarAjuste(a: unknown, base?: RawQuestion): string[] {
  const erros: string[] = []
  if (!a || typeof a !== 'object' || Array.isArray(a)) return ['não é um objeto JSON']
  const obj = a as Record<string, unknown>
  for (const k of Object.keys(obj)) if (!(CAMPOS as readonly string[]).includes(k)) erros.push(`campo desconhecido “${k}”`)
  if (typeof obj.id !== 'string' || !ID_RE.test(obj.id)) return [...erros, 'id inválido (use letras, números, . _ - e até 60 caracteres)']
  const q = aplicar(base, obj as Ajuste)
  if (!MATERIAS.includes(q.m)) erros.push(`matéria inválida (${q.m ?? 'vazia'})`)
  if (AREAS[q.m] && !AREAS[q.m].includes(q.a ?? '')) erros.push(`área inválida (${q.a ?? 'vazia'})`)
  if (!q.q || typeof q.q !== 'string') erros.push('falta o enunciado (q)')
  if (!q.s || typeof q.s !== 'string') erros.push('falta o assunto (s)')
  if (!q.e || typeof q.e !== 'string') erros.push('falta a explicação (e)')
  if (!Array.isArray(q.o) || q.o.length !== 5 || q.o.some((x) => typeof x !== 'string' || !x)) erros.push('precisa de 5 alternativas (o) em texto')
  else if (new Set(q.o).size !== q.o.length) erros.push('há alternativas repetidas')
  if (!Array.isArray(q.x) || q.x.length !== 5 || q.x.some((x) => typeof x !== 'string' || !x)) erros.push('precisa de 5 comentários (x) em texto')
  if (!Number.isInteger(q.c) || q.c < 0 || q.c > 4) erros.push('gabarito (c) deve ser de 0 a 4')
  for (const k of ['a', 't', 'r', 'rc'] as const) if (q[k] !== undefined && typeof q[k] !== 'string') erros.push(`“${k}” deve ser texto`)
  if (q.inativa !== undefined && typeof q.inativa !== 'string') erros.push('“inativa” deve ser o motivo em texto (ou vazio para reativar)')
  return erros
}

/** Remove campos vazios que o Firestore não aceita (undefined) e mantém só os campos conhecidos */
export function limpar(a: Ajuste): Ajuste {
  const out: Record<string, unknown> = {}
  for (const k of CAMPOS) if (a[k] !== undefined) out[k] = a[k]
  return out as Ajuste
}

// Cópia dos ajustes no aparelho, para valer também sem internet
const CACHE = 'bti-ajustes-cache'
export function lerCache(): Ajuste[] {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
export function gravarCache(l: Ajuste[]) {
  try {
    localStorage.setItem(CACHE, JSON.stringify(l))
  } catch {
    /* ignora */
  }
}
