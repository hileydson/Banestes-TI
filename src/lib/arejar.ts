// Areja textos longos só na exibição (o banco de questões não muda): põe cada item enumerado
// ((1), (I), I., 1., a)…) em sua própria linha e divide blocos grandes em parágrafos.
// Só troca espaços por quebras de linha; nenhuma palavra é alterada. Linha em branco = novo parágrafo.

const LONGO = 320 // a partir daqui um bloco corrido é dividido em parágrafos
const PARAGRAFO = 220 // tamanho aproximado de cada parágrafo

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
const NUMEROS = ROMANOS.map((_, i) => String(i + 1))
const LETRAS_ITEM = 'abcdefgh'.split('')

// cada família de marcadores, na ordem em que aparecem no texto
const FAMILIAS: string[][] = [
  NUMEROS.map((n) => `\\(${n}\\)`),
  ROMANOS.map((r) => `\\(${r}\\)`),
  LETRAS_ITEM.map((l) => `\\(${l}\\)`),
  ROMANOS.map((r) => `(?<![\\wÀ-ú(])${r}(?:\\s?[.)]|\\s[−–-])`),
  NUMEROS.map((n) => `(?<![\\wÀ-ú(.,])${n}[.)]`),
  LETRAS_ITEM.map((l) => `(?<![\\wÀ-ú(])${l}\\)`)
]

// um item só começa depois de pontuação (assim “O (II) é um modelo” não é quebrado)
const FIM_DE_ITEM = /[.;:!?]["”')]*(\s+(e|ou))?$/

function posicoes(linha: string, fonte: string) {
  return [...linha.matchAll(new RegExp(`${fonte}(?=\\s)`, 'g'))].map((m) => m.index)
}

function cortar(linha: string, cortes: number[]) {
  const limites = [0, ...cortes, linha.length]
  return limites.slice(0, -1).map((ini, i) => linha.slice(ini, limites[i + 1]).trim()).filter(Boolean)
}

function enumerar(linha: string): string[] {
  for (const familia of FAMILIAS) {
    const cortes: number[] = []
    let desde = 0
    for (let k = 1; k < familia.length; k++) {
      const prox = posicoes(linha, familia[k]).find((p) => p > desde && FIM_DE_ITEM.test(linha.slice(0, p).trimEnd()))
      if (prox === undefined) break
      if (k === 1) {
        const primeiro = posicoes(linha, familia[0]).filter((p) => p < prox).pop()
        if (primeiro === undefined) break
        cortes.push(primeiro)
      }
      cortes.push(prox)
      desde = prox
    }
    if (cortes.length) return cortar(linha, cortes)
  }
  return [linha]
}

const ABREVIATURAS = /(^|[\s(])([A-ZÀ-Ú]|Sr|Sra|Dr|Dra|Prof|art|Art|inc|ex|Ex|p|pág|n|no|núm|cf|Cia|Ltda|etc|aprox|máx|mín|obs|Obs|vs)\.$/

// frases da linha, sem cortar dentro de parênteses, aspas, `código` ou **negrito**
export function frases(linha: string): string[] {
  const cortes: number[] = []
  let ultimo = 0
  for (const m of linha.matchAll(/[.!?]["”']?\s+(?=["“'(*]*[A-ZÀ-Ú])/g)) {
    const fim = m.index + m[0].length
    const antes = linha.slice(0, fim).trimEnd()
    if (ABREVIATURAS.test(antes)) continue
    if (fim - ultimo < 7) continue // só o marcador do item (“II. ”)
    let parenteses = 0
    for (const c of antes) parenteses = c === '(' ? parenteses + 1 : c === ')' ? Math.max(0, parenteses - 1) : parenteses
    const conta = (re: RegExp) => antes.match(re)?.length ?? 0
    if (parenteses || conta(/“/g) > conta(/”/g) || conta(/"/g) % 2 || conta(/`/g) % 2 || conta(/\*\*/g) % 2) continue
    cortes.push(fim)
    ultimo = fim
  }
  return cortar(linha, cortes)
}

// a frase final que pede a resposta (“Está correto o que se afirma em”, “O texto se refere a…”)
const COMANDO = /^(O texto|O fragmento|Ess[ea]s? |Est[ea]s? |Nes[st][ea]s? |Dess[ea]s? |É correto|Está corret|Estão corret|Assinale|Marque|Considerando|Com base|Diante|A sequência|A ordem|As lacunas|Trata-se|Qual |Quais |Sobre |De acordo|Em relação|A correspondência|Os itens|Escolhendo|Sabendo|Com essas)/
const ehComando = (f: string) => COMANDO.test(f) || !/[.;]["”')]*$/.test(f)

const EH_ITEM = /^(\((\d{1,2}|[IVX]+|[a-h])\)|(I{1,3}|IV|V|VI{1,3}|IX|X)\s?[.)−–-]|\d{1,2}[.)]|[a-h]\)|−)\s/

function paragrafos(linha: string, comando: boolean): string[] {
  const fs = frases(linha)
  if (fs.length < 2) return [linha]
  const final = comando && ehComando(fs[fs.length - 1]) ? fs.pop()! : undefined
  // item de lista fica inteiro; só o comando da questão é separado dele
  if (EH_ITEM.test(linha) || linha.length <= LONGO) return final ? [fs.join(' '), final] : [linha]
  const blocos: string[] = []
  for (const f of fs) {
    const atual = blocos[blocos.length - 1]
    if (atual !== undefined && atual.length < PARAGRAFO) blocos[blocos.length - 1] = `${atual} ${f}`
    else blocos.push(f)
  }
  // evita um último parágrafo com uma frase solta e curta
  if (blocos.length > 1 && blocos[blocos.length - 1].length < 90) {
    const resto = blocos.pop()!
    blocos[blocos.length - 1] += ` ${resto}`
  }
  return final ? [...blocos, final] : blocos
}

const INTOCAVEL = /^( {4}|\t|\s*\||\s+[a-z][.)]\s)/ // código, tabela e subitens já recuados

/** `comando: true` (enunciado) separa também a frase que faz a pergunta */
export function arejar(texto: string, comando = false): string {
  const saida: string[] = []
  const linhas = texto.split('\n')
  // a pergunta só pode estar no fim do texto
  const ultima = linhas.reduce((u, l, i) => (l.trim() ? i : u), 0)
  for (const [n, linha] of linhas.entries()) {
    if (!linha.trim() || INTOCAVEL.test(linha)) {
      saida.push(linha)
      continue
    }
    // a fonte do texto, “(Adaptado de: …)”, ganha uma linha própria
    const trechos = linha.split(/(\((?:Adaptad[oa]|Disponível|Fonte)\b[^()]*\))/).map((t) => t.trim()).filter(Boolean)
    trechos.forEach((trecho, t) => {
      const itens = enumerar(trecho)
      itens.forEach((item, i) => {
        const blocos = paragrafos(item, comando && n === ultima && t === trechos.length - 1 && i === itens.length - 1)
        // linha em branco separa os parágrafos; itens seguidos de uma lista ficam juntos
        if (saida.length && saida[saida.length - 1] !== '' && i === 0 && (trechos.length > 1 || itens.length > 1)) saida.push('')
        blocos.forEach((b, j) => {
          if (j > 0) saida.push('')
          saida.push(b)
        })
      })
    })
  }
  return saida.join('\n')
}
