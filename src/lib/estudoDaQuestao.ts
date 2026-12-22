// Acha, no conteúdo da aba Estudo, o assunto que explica uma questão (botão “Estudar matéria” da revisão).
// Sem assunto parecido, devolve undefined e o botão fica bloqueado.
import type { Assunto } from './estudo'

export interface QuestaoParaEstudo {
  m: string // matéria do banco
  a?: string // área (ESP e RLE)
  s: string // assunto da questão
  q: string // enunciado
}

// Palavras sem valor para comparar assuntos
const VAZIAS = new Set(
  (
    'para como mais menos entre sobre desde ate apos sob sem com por que qual quais quando onde seja sendo sao ser foi era tem tendo ter ' +
    'uma uns umas dos das nos nas aos pelo pela pelos pelas este esta estes estas esse essa esses essas isso isto aquele aquela ' +
    'correto correta corretas corretos afirmar afirmativa assertiva alternativa alternativas considere abaixo acima seguir seguinte seguintes ' +
    'cada todo toda todos todas nao mas ou nem tambem ainda apenas somente pode podem deve devem deveria assim entao dado dada ' +
    'caso exemplo possui possuem utilizado utilizada usado usada uso usar utiliza permite permitem conforme segundo ' +
    'lacuna preenche preencher respectivamente complete completar correspondente indicada indicado ' +
    'questao assunto conceito conceitos'
  ).split(' ')
)

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Raiz curta para juntar singular/plural e flexões (testes ~ teste, normalização ~ normalizar)
const raiz = (p: string) => (p.length > 7 ? p.slice(0, 7) : p.length > 4 ? p.replace(/(s|es)$/, '') : p)

function tokens(t: string): string[] {
  const out: string[] = []
  for (const p of norm(t).replace(/ci\/cd/g, 'integracao continua entrega continua').split(/[^a-z0-9#+.]+/)) {
    const w = p.replace(/^[.]+|[.]+$/g, '')
    if (w.length < 3 || VAZIAS.has(w) || /^\d+$/.test(w)) continue
    out.push(raiz(w))
  }
  return out
}

// Área da questão -> blocos de estudo em que ela pode estar
const GRUPOS_RLE: Record<string, string[]> = {
  RL: ['Raciocínio lógico', 'Matemática básica'],
  EST: ['Estatística e contagem', 'Probabilidade e estatística'],
  MF: ['Matemática financeira']
}

interface Indexado {
  a: Assunto
  corpo: Map<string, number> // raiz -> quantas vezes aparece (título + texto)
  titulo: Set<string>
}
const indices = new WeakMap<Assunto[], { lista: Indexado[]; df: Map<string, number> }>()

function indexar(assuntos: Assunto[]) {
  let ix = indices.get(assuntos)
  if (ix) return ix
  const lista = assuntos.map((a) => {
    const corpo = new Map<string, number>()
    for (const t of tokens(a.titulo + ' ' + a.corpo)) corpo.set(t, (corpo.get(t) ?? 0) + 1)
    return { a, titulo: new Set(tokens(a.titulo)), corpo }
  })
  const df = new Map<string, number>()
  for (const i of lista) for (const t of i.corpo.keys()) df.set(t, (df.get(t) ?? 0) + 1)
  ix = { lista, df }
  indices.set(assuntos, ix)
  return ix
}

/**
 * @param materia id da matéria da questão no perfil (ex.: 'ESP', 'RLQ')
 * @param assuntos todo o conteúdo de estudo do perfil
 */
export function assuntoDaQuestao(q: QuestaoParaEstudo, materia: string, assuntos: Assunto[]): Assunto | undefined {
  const { lista, df } = indexar(assuntos)
  const N = lista.length
  const idf = (t: string) => Math.log(1 + N / (1 + (df.get(t) ?? 0)))

  const daMateria = lista.filter((i) => i.a.materia === materia)
  let daArea = daMateria
  if (q.m === 'ESP' && q.a) {
    const pref = q.a.toLowerCase() + '-'
    daArea = daMateria.filter((i) => i.a.id.startsWith(pref))
  } else if (q.m === 'RLE' && q.a && GRUPOS_RLE[q.a]) {
    const gs = GRUPOS_RLE[q.a]
    daArea = daMateria.filter((i) => gs.includes(i.a.grupo))
  }

  const doAssunto = [...new Set(tokens(q.s))]
  const doEnunciado = [...new Set(tokens(q.q))].filter((t) => !doAssunto.includes(t))
  if (!doAssunto.length) return undefined
  const principal = doAssunto[0]
  const massaAssunto = doAssunto.reduce((s, t) => s + idf(t), 0)

  const procurar = (cand: Indexado[]) => {
    let melhor: { i: Indexado; pontos: number } | undefined
    for (const i of cand) {
      let achado = 0
      let pontos = 0
      let noTitulo = false
      for (const t of doAssunto) {
        const vezes = i.corpo.get(t) ?? 0
        // citação isolada no texto não basta: precisa estar no título ou ser tratada mais de uma vez
        if (!i.titulo.has(t) && vezes < 2) continue
        achado += idf(t)
        if (i.titulo.has(t)) {
          pontos += idf(t) * 4
          noTitulo = true
        } else pontos += idf(t) * 2
      }
      for (const t of doEnunciado) if (i.corpo.has(t)) pontos += idf(t) * 0.1 // só desempata
      const cobre = achado / massaAssunto >= COBERTURA_MINIMA
      // Específicos (assuntos técnicos e granulares): o título do tópico precisa trazer o tema principal do assunto (a primeira
      // palavra dele: “Java – Stream API” cabe em “Java, C#…”) ou o tópico cobre boa parte dele; uma palavra secundária solta
      // no título (“native” em “cloud-native”) não basta. Nas demais matérias basta o assunto aparecer no título.
      const vale = q.m === 'ESP' ? i.titulo.has(principal) || (noTitulo && cobre) : noTitulo || cobre
      if (!vale) continue
      if (!melhor || pontos > melhor.pontos) melhor = { i, pontos }
    }
    return melhor?.i.a
  }
  // primeiro na área da questão; se o assunto está em outra área da matéria (ex.: Git em Nuvem), usa essa
  return procurar(daArea) ?? (daArea !== daMateria ? procurar(daMateria) : undefined)
}

export const COBERTURA_MINIMA = 0.5
