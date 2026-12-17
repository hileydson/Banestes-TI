import { useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { MATERIA_BY_ID } from '../lib/materias'
import { materiaDaQuestao } from '../lib/cargos'
import { useSession } from '../lib/session'
import { HelpCircle, X } from 'lucide-react'
import { LETRAS, NAO_SEI, type Question } from '../lib/questions'
import SeloReal from './SeloReal'
import { arejar } from '../lib/arejar'

interface Props {
  q: Question
  numero: number
  total: number
  ordem: number[]
  marcada?: number
  onMarcar(original: number): void
  onDesmarcar(): void
  permitirNaoSei?: boolean
  modoReal?: boolean // teste prova real: marca também as questões que só completam o teste
}

export default function QuestionView({ q, numero, total, ordem, marcada, onMarcar, onDesmarcar, permitirNaoSei, modoReal }: Props) {
  const { cargo } = useSession()
  // nome e cor da matéria como aparecem no perfil (ex.: Matemática Financeira no Técnico Bancário)
  const m = materiaDaQuestao(q, cargo) ?? MATERIA_BY_ID[q.m]
  // Riscar alternativas é só um recurso visual para eliminar hipóteses: não afeta a resposta nem a pontuação
  const [riscadas, setRiscadas] = useState<{ id: string; set: number[] }>({ id: q.id, set: [] })
  const set = riscadas.id === q.id ? riscadas.set : []
  const riscar = (orig: number) => setRiscadas({ id: q.id, set: set.includes(orig) ? set.filter((x) => x !== orig) : [...set, orig] })
  return (
    <motion.div
      key={q.id}
      className="question glass"
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -40 }}
      transition={{ duration: 0.25 }}
    >
      <div className="q-head">
        <span className="badge" style={{ background: m.cor + '26', color: m.cor, borderColor: m.cor + '55' }}>
          {m.nome}
        </span>
        <SeloReal q={q} modoReal={modoReal} />
        <span className="q-num">
          Questão {numero} de {total}
        </span>
      </div>
      {/* O assunto e a área ficam escondidos durante o teste e a prova (na prova real não há essa dica); só aparecem na correção (Review) */}
      {q.t && <div className="q-texto">{renderLongo(q.t)}</div>}
      <div className="q-enunciado">{renderLongo(q.q, true)}</div>
      <div className="options">
        {ordem.map((orig, i) => (
          <div key={orig} className={'option-row' + (set.includes(orig) ? ' riscada' : '')}>
            <motion.button
              className={'option' + (marcada === orig ? ' selected' : '')}
              onClick={() => {
                // marcar uma alternativa que estava riscada tira o risco: ela volta a ser uma opção válida
                if (set.includes(orig)) riscar(orig)
                onMarcar(orig)
              }}
              whileTap={{ scale: 0.98 }}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 * i }}
            >
              <span className="letter">{LETRAS[i]}</span>
              <span className="opt-text">{renderText(q.o[orig])}</span>
            </motion.button>
            <button
              type="button"
              className="riscar-btn"
              onClick={() => {
                // riscar a alternativa marcada tira a seleção dela
                if (!set.includes(orig) && marcada === orig) onDesmarcar()
                riscar(orig)
              }}
              aria-pressed={set.includes(orig)}
              aria-label={`Riscar alternativa ${LETRAS[i]}`}
              title="Riscar (só visual)"
            >
              <X size={16} />
            </button>
          </div>
        ))}
        {permitirNaoSei && (
          <motion.button
            className={'option nao-sei' + (marcada === NAO_SEI ? ' selected' : '')}
            onClick={() => onMarcar(NAO_SEI)}
            whileTap={{ scale: 0.98 }}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <span className="letter">
              <HelpCircle size={16} />
            </span>
            <span className="opt-text">Não sei responder</span>
          </motion.button>
        )}
      </div>
    </motion.div>
  )
}

// `código` e **negrito** inline simples (o negrito só vale fora do código)
function inline(s: string) {
  return s.split(/(`[^`]+`)/g).map((part, j) =>
    part.startsWith('`') && part.endsWith('`') && part.length > 1 ? (
      <code key={j}>{part.slice(1, -1)}</code>
    ) : (
      <span key={j}>{part.split(/(\*\*[^*\n]+\*\*)/g).map((t, k) => (t.length > 4 && t.startsWith('**') && t.endsWith('**') ? <strong key={k}>{t.slice(2, -2)}</strong> : t))}</span>
    )
  )
}

const ehCodigo = (l: string) => l.startsWith('    ') || l.startsWith('\t')
const ehTabela = (l: string) => l.trimStart().startsWith('|')
const celulas = (l: string) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
// Itens de enunciado (I., II., 1., 1), a., − ...) ganham recuo próprio
const ehItem = (l: string) => /^(\((\d{1,2}|[IVX]+|[a-h])\)|(I{1,3}|IV|V|VI{1,3}|IX|X|XI{1,2})\s*[.)−–-]|\d{1,2}[.)]|[a-h]\)|−)\s/.test(l)
const ehSubitem = (l: string) => /^\s+[a-z][.)]\s/.test(l)

// Enunciados e explicações longos: itens enumerados e parágrafos em linhas separadas
export const renderLongo = (s: string, comando = false) => renderText(arejar(s, comando))

// Texto do banco de questões: linhas, blocos de código (4 espaços), tabelas (| a | b |) e itens
export function renderText(s: string) {
  if (!s.includes('\n')) return inline(s)
  const linhas = s.split('\n')
  const out: ReactNode[] = []
  let i = 0
  let novoParagrafo = false
  while (i < linhas.length) {
    const l = linhas[i]
    if (!l.trim()) {
      novoParagrafo = true
      i++
      continue
    }
    if (ehCodigo(l)) {
      const bloco: string[] = []
      while (i < linhas.length && (ehCodigo(linhas[i]) || (linhas[i] === '' && ehCodigo(linhas[i + 1] ?? '')))) {
        bloco.push(linhas[i].replace(/^( {4}|\t)/, ''))
        i++
      }
      out.push(
        <pre key={`codigo-${i}`} className="code-block">
          <code>{bloco.join('\n')}</code>
        </pre>
      )
      continue
    }
    if (ehTabela(l)) {
      const linhasTab: string[][] = []
      while (i < linhas.length && ehTabela(linhas[i])) linhasTab.push(celulas(linhas[i++]))
      const [cab, ...corpo] = linhasTab
      out.push(
        <div key={`tabela-${i}`} className="tabela-wrap">
          <table className="q-tabela">
            <thead>
              <tr>
                {cab.map((c, k) => (
                  <th key={k}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {corpo.map((r, k) => (
                <tr key={k}>
                  {r.map((c, m) => (
                    <td key={m}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }
    out.push(
      <span key={i} className={'q-linha' + (ehSubitem(l) ? ' q-subitem' : ehItem(l) ? ' q-item' : '') + (novoParagrafo ? ' q-par' : '')}>
        {inline(ehSubitem(l) ? l.trim() : l)}
      </span>
    )
    novoParagrafo = false
    i++
  }
  return out
}
