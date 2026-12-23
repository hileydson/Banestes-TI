// Peças de interface do jogo que funcionam com toque, mouse, teclado e controle
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useIsPresent } from 'motion/react'
import type { Botao, Entrada } from './entrada'
import type { Som } from './som'

export interface Opcao {
  rotulo: ReactNode
  sub?: ReactNode
  cor?: string
  perigo?: boolean
  feito?: boolean // já concluído (ex.: assunto marcado como entendido)
  acao(): void
}

/** Lista de opções navegável (↑/↓ ou direcional, A confirma, B volta) */
export function Escolhas({ opcoes, entrada, som, aoVoltar, colunas, inicial = 0 }: { opcoes: Opcao[]; entrada: Entrada; som: Som; aoVoltar?(): void; colunas?: boolean; inicial?: number }) {
  const [sel, setSel] = useState(inicial)
  const ref = useRef({ sel, opcoes, aoVoltar })
  ref.current = { sel, opcoes, aoVoltar }
  const lista = useRef<HTMLDivElement>(null)
  // janela fechando (animação de saída): não recebe mais os controles
  const presente = useIsPresent()
  useEffect(
    () => {
      if (!presente) return
      return entrada.empilhar((b: Botao) => {
        const { sel, opcoes, aoVoltar } = ref.current
        if (b === 'cima' || b === 'esq') {
          setSel((s) => (s + opcoes.length - 1) % opcoes.length)
          som.sfx('selecao')
        } else if (b === 'baixo' || b === 'dir') {
          setSel((s) => (s + 1) % opcoes.length)
          som.sfx('selecao')
        } else if (b === 'acao') {
          som.sfx('confirma')
          opcoes[sel]?.acao()
        } else if (b === 'voltar' || b === 'menu') aoVoltar?.()
        return true
      })
    },
    [entrada, som, presente]
  )
  useEffect(() => {
    lista.current?.children[sel]?.scrollIntoView({ block: 'nearest' })
  }, [sel])
  return (
    <div className={'jg-escolhas' + (colunas ? ' colunas' : '')} ref={lista}>
      {opcoes.map((o, i) => (
        <button
          key={i}
          className={'jg-escolha' + (i === sel ? ' sel' : '') + (o.perigo ? ' perigo' : '') + (o.feito ? ' feito' : '')}
          style={o.cor ? { ['--cor' as string]: o.cor } : undefined}
          onMouseEnter={() => setSel(i)}
          onClick={() => {
            som.sfx('confirma')
            o.acao()
          }}
        >
          <span>{o.rotulo}</span>
          {o.sub && <small>{o.sub}</small>}
        </button>
      ))}
    </div>
  )
}

/** Caixa de diálogo com texto aparecendo letra a letra (A avança) */
export function Dialogo({ nome, falas, entrada, som, aoFim, extra }: { nome: string; falas: string[]; entrada: Entrada; som: Som; aoFim(): void; extra?: ReactNode }) {
  const [i, setI] = useState(0)
  const [n, setN] = useState(0)
  const fala = falas[i] ?? ''
  const completo = n >= fala.length
  const ref = useRef({ completo, i, fala })
  ref.current = { completo, i, fala }
  useEffect(() => {
    setN(0)
    const id = window.setInterval(() => {
      setN((x) => {
        if (x >= fala.length) {
          clearInterval(id)
          return x
        }
        if (x % 3 === 0) som.sfx('fala')
        return x + 1
      })
    }, 18)
    return () => clearInterval(id)
  }, [fala, som])
  const avancar = () => {
    const { completo, i, fala } = ref.current
    if (!completo) return setN(fala.length)
    if (i + 1 < falas.length) setI(i + 1)
    else aoFim()
  }
  const avancarRef = useRef(avancar)
  avancarRef.current = avancar
  const aoFimRef = useRef(aoFim)
  aoFimRef.current = aoFim
  const temExtra = !!extra && completo && i + 1 === falas.length
  const presente = useIsPresent()
  useEffect(() => {
    // com opções no fim da fala, quem recebe os botões é a lista de opções; fechando, ninguém
    if (temExtra || !presente) return
    return entrada.empilhar((b) => {
      if (b === 'acao') avancarRef.current()
      else if (b === 'voltar' || b === 'menu') aoFimRef.current()
      return true
    })
  }, [entrada, temExtra, presente])
  return (
    <motion.div className="jg-dialogo" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} onClick={avancar}>
      <b className="jg-dialogo-nome">{nome}</b>
      <p>
        {fala.slice(0, n)}
        <span className="jg-cursor">{completo ? (i + 1 < falas.length ? ' ▼' : ' ■') : ''}</span>
      </p>
      {completo && i + 1 === falas.length && extra}
      <small className="jg-dialogo-dica">
        {i + 1}/{falas.length} · toque ou <kbd>A</kbd> para {i + 1 < falas.length ? 'continuar' : 'fechar'}
      </small>
    </motion.div>
  )
}

/** Direcional analógico na tela (celular/tablet) */
export function Joystick({ entrada }: { entrada: Entrada }) {
  const base = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const id = useRef<number | null>(null)
  const mover = (cx: number, cy: number) => {
    const r = base.current!.getBoundingClientRect()
    const raio = r.width / 2
    let dx = cx - (r.left + raio)
    let dy = cy - (r.top + raio)
    const d = Math.hypot(dx, dy)
    if (d > raio) {
      dx = (dx / d) * raio
      dy = (dy / d) * raio
    }
    setPos({ x: dx, y: dy })
    const nx = dx / raio
    const ny = dy / raio
    entrada.toque = Math.hypot(nx, ny) < 0.2 ? { x: 0, y: 0 } : { x: nx, y: ny }
  }
  const soltar = () => {
    id.current = null
    setPos({ x: 0, y: 0 })
    entrada.toque = { x: 0, y: 0 }
  }
  useEffect(() => () => void (entrada.toque = { x: 0, y: 0 }), [entrada])
  return (
    <div
      className="jg-joy"
      ref={base}
      onPointerDown={(e) => {
        id.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        mover(e.clientX, e.clientY)
      }}
      onPointerMove={(e) => id.current === e.pointerId && mover(e.clientX, e.clientY)}
      onPointerUp={soltar}
      onPointerCancel={soltar}
    >
      <span style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }} />
    </div>
  )
}
