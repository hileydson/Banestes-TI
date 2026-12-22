import { useState } from 'react'
import { ArrowLeft, Bookmark, BookmarkX, CheckCircle2, ChevronDown } from 'lucide-react'
import { useSession } from '../lib/session'
import { pertence } from '../lib/cargos'
import { getQuestion, LETRAS, type Question } from '../lib/questions'
import { renderLongo, renderText } from '../components/QuestionView'
import SeloReal from '../components/SeloReal'
import BotaoEstudar from '../components/BotaoEstudar'

interface Salva {
  q: Question
  ordem: number[]
  em: number
}

// Questões salvas: só para consulta. Não dá para responder e nada aqui conta na pontuação.
export default function Salvas() {
  const { salvas, cargo } = useSession()
  const [materiaId, setMateriaId] = useState<string | null>(null)
  const [aberta, setAberta] = useState<string | null>(null)

  const lista: Salva[] = Object.entries(salvas)
    .flatMap(([id, s]) => {
      const q = getQuestion(id)
      return q ? [{ q, ordem: s.ordem, em: s.em }] : []
    })
    .sort((a, b) => b.em - a.em)
  const grupos = cargo.materias.map((mc) => ({ mc, itens: lista.filter((i) => pertence(i.q, mc)) }))
  const doPerfil = grupos.reduce((n, g) => n + g.itens.length, 0)
  const grupo = grupos.find((g) => g.mc.id === materiaId)

  return (
    <div className="salvas">
      <h2 className="page-title">
        <Bookmark /> Questões salvas
      </h2>

      {!grupo ? (
        <>
          <p className="muted small">
            {lista.length
              ? 'Escolha a matéria. Aqui é só para consulta: nada é marcado nem contado.'
              : 'Você ainda não salvou nenhuma questão. Durante um teste ou prova, toque em “Salvar”, embaixo do botão Pausar.'}
          </p>
          {grupos.map(({ mc, itens }) => (
            <button key={mc.id} className="salvas-materia glass" disabled={!itens.length} onClick={() => setMateriaId(mc.id)}>
              <span className="dot" style={{ background: mc.cor }} />
              <span>{mc.nome}</span>
              <b>{itens.length}</b>
            </button>
          ))}
          {lista.length > doPerfil && (
            <p className="muted small">{lista.length - doPerfil} questão(ões) salva(s) de outro perfil aparecem quando você voltar a ele.</p>
          )}
        </>
      ) : (
        <>
          <button className="btn ghost sm" onClick={() => setMateriaId(null)}>
            <ArrowLeft size={16} /> Matérias
          </button>
          <h3 className="sub-title" style={{ color: grupo.mc.cor }}>
            {grupo.mc.nome} ({grupo.itens.length})
          </h3>
          {!grupo.itens.length && <p className="muted small">Não há mais questões salvas nesta matéria.</p>}
          {grupo.itens.map((i) => (
            <CartaoSalvo key={i.q.id} item={i} aberto={aberta === i.q.id} onAbrir={() => setAberta(aberta === i.q.id ? null : i.q.id)} />
          ))}
        </>
      )}
    </div>
  )
}

function CartaoSalvo({ item, aberto, onAbrir }: { item: Salva; aberto: boolean; onAbrir(): void }) {
  const { progress, alternarSalva } = useSession()
  const { q, ordem } = item
  // a resposta certa só aparece marcada para quem já acertou a questão num teste ou prova
  const acertou = progress.correct.includes(q.id)
  return (
    <div className="salva-card glass">
      <button className="review-head" onClick={onAbrir} aria-expanded={aberto}>
        <span className="review-title">{q.q.replace(/\*\*|`/g, '')}</span>
        {acertou && <CheckCircle2 size={18} color="var(--ok)" aria-label="Você já acertou" />}
        <ChevronDown size={18} className={'chev' + (aberto ? ' up' : '')} />
      </button>
      {aberto && (
        <div className="review-body">
          <SeloReal q={q} curto />
          {q.t && <div className="q-texto small">{renderLongo(q.t)}</div>}
          <div className="q-enunciado">{renderLongo(q.q, true)}</div>
          <ul className="review-opts">
            {ordem.map((orig, i) => (
              <li key={orig} className={acertou && orig === q.c ? 'correct' : ''}>
                <span className="letter">{LETRAS[i]}</span>
                <span>{renderText(q.o[orig])}</span>
              </li>
            ))}
          </ul>
          <details className="estudar-caso">
            <summary>Estudar o caso</summary>
            <div className="explain ok">
              <strong>Resposta correta: {LETRAS[ordem.indexOf(q.c)]}</strong>
              <p>{renderLongo(q.e)}</p>
            </div>
            <ul>
              {ordem.map((orig, i) => (
                <li key={orig} className={orig === q.c ? 'correct' : ''}>
                  <b>{LETRAS[i]})</b>{' '}
                  {renderText(q.x[orig])}
                </li>
              ))}
            </ul>
          </details>
          <div className="review-salvar">
            <BotaoEstudar q={q} />
            <button className="btn ghost sm" onClick={() => alternarSalva(q.id, ordem)}>
              <BookmarkX size={16} /> Remover das salvas
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
