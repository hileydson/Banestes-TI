import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, CheckCircle2, Circle, ExternalLink, GraduationCap, X } from 'lucide-react'
import { useSession } from '../lib/session'
import { materiaDaQuestao } from '../lib/cargos'
import { blocos, loadEstudo, type Assunto } from '../lib/estudo'
import { assuntoDaQuestao } from '../lib/estudoDaQuestao'
import type { Question } from '../lib/questions'
import { BlocoView } from './BlocoEstudo'

// “Estudar matéria” na revisão: mostra num popup o texto da aba Estudo que explica o assunto da questão.
// Sem texto de estudo para o assunto, o botão fica bloqueado.
export default function BotaoEstudar({ q }: { q: Question }) {
  const { cargo } = useSession()
  const [assuntos, setAssuntos] = useState<Assunto[] | null>(null)
  const [aberto, setAberto] = useState(false)
  useEffect(() => {
    let vivo = true
    loadEstudo(cargo.id).then((a) => vivo && setAssuntos(a))
    return () => {
      vivo = false
    }
  }, [cargo.id])

  const assunto = useMemo(() => {
    if (!assuntos) return undefined
    const m = materiaDaQuestao(q, cargo)
    return m ? assuntoDaQuestao(q, m.id, assuntos) : undefined
  }, [assuntos, q, cargo])

  const bloqueado = !assunto
  return (
    <>
      <button
        type="button"
        className="btn ghost sm estudar-btn"
        disabled={bloqueado}
        onClick={() => setAberto(true)}
        title={assuntos && bloqueado ? 'Ainda não temos conteúdo de estudo para o assunto desta questão' : 'Ver o resumo desta matéria'}
      >
        <GraduationCap size={16} /> Estudar matéria
      </button>
      {assunto && <PopupEstudo assunto={assunto} aberto={aberto} onClose={() => setAberto(false)} />}
    </>
  )
}

function PopupEstudo({ assunto, aberto, onClose }: { assunto: Assunto; aberto: boolean; onClose(): void }) {
  const nav = useNavigate()
  const { cargo, estudo, updateEstudo } = useSession()
  const bs = useMemo(() => blocos(assunto.corpo), [assunto])
  const materia = cargo.materias.find((m) => m.id === assunto.materia)
  const entendido = !!estudo.entendidos[assunto.id]
  // Mesmo “Já entendi este assunto” da aba Estudo: marca/desmarca o assunto como estudado
  const marcar = () =>
    updateEstudo((e) => {
      const ent = { ...e.entendidos }
      if (ent[assunto.id]) delete ent[assunto.id]
      else ent[assunto.id] = Date.now()
      return { ...e, entendidos: ent }
    })

  useEffect(() => {
    if (!aberto) return
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aberto, onClose])

  return createPortal(
    <AnimatePresence>
      {aberto && (
        <motion.div className="modal-scrim estudo-pop-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="modal glass estudo-pop"
            role="dialog"
            aria-label={`Estudar: ${assunto.titulo}`}
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button className="icon-btn modal-x" onClick={onClose} aria-label="Fechar">
              <X size={18} />
            </button>
            <div className="estudo-pop-topo">
              {materia && (
                <span className="materia-tag" style={{ borderColor: materia.cor, color: materia.cor }}>
                  {materia.curto}
                </span>
              )}
              <small className="muted">{assunto.grupo}</small>
              <h3>{assunto.titulo}</h3>
            </div>
            <div className="estudo-pop-corpo estudo-texto">
              {bs.map((b, i) => (
                <BlocoView key={i} b={b} />
              ))}
            </div>
            <motion.button className={'btn estudo-entendi estudo-pop-entendi' + (entendido ? ' feito' : '')} onClick={marcar} whileTap={{ scale: 0.97 }}>
              {entendido ? <CheckCircle2 size={18} /> : <Circle size={18} />}
              {entendido ? 'Entendido! (toque para desmarcar)' : 'Já entendi este assunto'}
            </motion.button>
            <div className="estudo-pop-rodape">
              <button className="btn ghost sm" onClick={onClose}>
                <BookOpen size={16} /> Voltar à revisão
              </button>
              <button
                className="btn primary sm"
                onClick={() => {
                  onClose()
                  nav(`/estudo?m=${assunto.materia}&a=${assunto.id}`)
                }}
              >
                <ExternalLink size={16} /> Ir para a aba Estudo
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
