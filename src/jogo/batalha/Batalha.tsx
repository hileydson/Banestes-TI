import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { getQuestion, LETRAS } from '../../lib/questions'
import { renderLongo, renderText } from '../../components/QuestionView'
import type { Entrada } from '../entrada'
import type { Som } from '../som'
import { ArenaFx } from './arenaFx'
import { retrato } from '../personagem'
import type { ControleBatalha, EstadoBatalha, Lado, Lutador } from './tipos'
import { PONTOS_PARA_VENCER } from './tipos'
import { useSession } from '../../lib/session'

interface Props {
  controle: ControleBatalha
  entrada: Entrada
  som: Som
  aoTerminar(e: EstadoBatalha): Promise<string | null> // grava e devolve o resumo
  aoFechar(): void
}

const CORES_LETRA = ['#3b82f6', '#22c55e', '#f59e0b', '#ec4899', '#a855f7']
const CORES_ROLETA = ['#60a5fa', '#f472b6', '#34d399', '#fbbf24', '#a78bfa', '#f87171', '#22d3ee']

function Retrato({ l, lado, grande }: { l: Lutador; lado: Lado; grande?: boolean }) {
  const v = l.visual
  return (
    <div className={'bt-retrato ' + lado + (grande ? ' grande' : '')} style={{ ['--cor' as string]: v.cor }}>
      {v.rosto ? <img src={v.rosto.src} alt="" draggable={false} /> : v.bot ? <img src={retrato(v)} alt="" draggable={false} /> : <span>{v.inicial.toUpperCase()}</span>}
    </div>
  )
}

/** Barra de sangue (Super Banestes Bros): o pedaço perdido some devagar, em amarelo */
function BarraVida({ v, max, op }: { v: number; max: number; op?: boolean }) {
  const pct = Math.max(0, Math.min(1, v / max)) * 100
  return (
    <div className={'bt-vida' + (op ? ' op' : '') + (pct <= 30 ? ' baixa' : '')}>
      <motion.i className="rastro" initial={false} animate={{ width: `${pct}%` }} transition={{ delay: 0.35, duration: 0.6 }} />
      <motion.i className="cheia" initial={false} animate={{ width: `${pct}%` }} transition={{ type: 'spring', stiffness: 200, damping: 22 }} />
      <span>
        ❤️ {v}/{max}
      </span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Sorteio da matéria: máquina com luzes, fita girando e carimbo       */
/* ------------------------------------------------------------------ */
const ALTURA_FITA = 64

function Sorteio({ nomes, final, cor, fx, som, troca }: { nomes: string[]; final: string; cor: string; fx: MutableRefObject<ArenaFx | null>; som: Som; troca?: string }) {
  const seq = useMemo(() => {
    const base = nomes.length ? nomes : [final]
    const out: string[] = []
    for (let k = 0; k < 26; k++) out.push(base[(k + Math.floor(Math.random() * 3)) % base.length])
    out.push(final)
    return out
  }, [nomes, final])
  const [parou, setParou] = useState(false)
  const ultimo = useRef(-1)
  const ultimoSom = useRef(0)
  useEffect(() => {
    fx.current?.sortear()
    som.sfx('carga')
  }, [fx, som])
  return (
    <motion.div
      className="bt-sorteio"
      initial={{ scale: 0.15, opacity: 0, rotate: -10 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      exit={{ scale: 1.8, opacity: 0, filter: 'blur(6px)' }}
      transition={{ type: 'spring', stiffness: 170, damping: 15 }}
      style={{ ['--cor' as string]: parou ? cor : '#fbbf24' }}
    >
      <div className={'bt-sorteio-raios' + (parou ? ' parou' : '')} />
      <div className="bt-sorteio-maquina">
        <div className="bt-sorteio-luzes" aria-hidden>
          {Array.from({ length: 18 }, (_, k) => (
            <span key={k} style={{ animationDelay: `${(k % 2) * 0.15}s` }} />
          ))}
        </div>
        <small>{troca ? `⭐ ${troca}` : '🎲 SORTEIO DA MATÉRIA'}</small>
        <div className="bt-sorteio-janela">
          <div className="bt-sorteio-faixa" />
          <motion.div
            className="bt-sorteio-fita"
            initial={{ y: ALTURA_FITA }}
            animate={{ y: ALTURA_FITA - (seq.length - 1) * ALTURA_FITA }}
            transition={{ duration: 2.1, delay: 0.3, ease: [0.08, 0.75, 0.12, 1] }}
            onUpdate={(l) => {
              const i = Math.round((ALTURA_FITA - Number(l.y)) / ALTURA_FITA)
              const agora = performance.now()
              if (i !== ultimo.current && agora - ultimoSom.current > 55) {
                ultimo.current = i
                ultimoSom.current = agora
                som.sfx('selecao')
              }
            }}
            onAnimationComplete={() => {
              setParou(true)
              fx.current?.sorteado(cor)
              som.sfx('impacto')
              window.setTimeout(() => som.sfx('confirma'), 120)
            }}
          >
            {seq.map((n, k) => (
              <div key={k} style={{ color: k === seq.length - 1 ? cor : CORES_ROLETA[k % CORES_ROLETA.length] }}>
                {n}
              </div>
            ))}
          </motion.div>
        </div>
        <AnimatePresence>
          {parou && (
            <motion.b
              className="bt-sorteio-carimbo"
              initial={{ scale: 3.2, opacity: 0, rotate: -24 }}
              animate={{ scale: 1, opacity: 1, rotate: -7 }}
              transition={{ type: 'spring', stiffness: 320, damping: 14 }}
              style={{ color: cor, borderColor: cor }}
            >
              {final}!
            </motion.b>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* Matéria definida (bot temático e guardião): sem sorteio, direto no meio */
/* ------------------------------------------------------------------ */
function MateriaFixa({ nome, cor, op, fx, som, rotulo }: { nome: string; cor: string; op: string; fx: MutableRefObject<ArenaFx | null>; som: Som; rotulo?: string }) {
  useEffect(() => {
    som.sfx('whoosh')
    const id = window.setTimeout(() => {
      fx.current?.sorteado(cor)
      som.sfx('impacto')
      window.setTimeout(() => som.sfx('confirma'), 120)
    }, 380)
    return () => clearTimeout(id)
  }, [fx, som, cor])
  return (
    <motion.div
      className="bt-fixa"
      style={{ ['--cor' as string]: cor }}
      initial={{ scale: 0.2, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 1.8, opacity: 0, filter: 'blur(6px)' }}
      transition={{ type: 'spring', stiffness: 200, damping: 15 }}
    >
      <div className="bt-sorteio-raios parou" />
      <div className="bt-fixa-cartao">
        <small>{rotulo ?? `📚 ${op} só pergunta de`}</small>
        <motion.b initial={{ scale: 3, rotate: -18, opacity: 0 }} animate={{ scale: 1, rotate: -4, opacity: 1 }} transition={{ delay: 0.35, type: 'spring', stiffness: 320, damping: 13 }}>
          {nome}
        </motion.b>
      </div>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* Batalha                                                             */
/* ------------------------------------------------------------------ */
export default function Batalha({ controle, entrada, som, aoTerminar, aoFechar }: Props) {
  const [e, setE] = useState<EstadoBatalha>(controle.estado)
  const [sel, setSel] = useState(0)
  const [marcada, setMarcada] = useState<number | null>(null)
  const [restante, setRestante] = useState(0)
  const [corte, setCorte] = useState<null | { lado: Lado | null; texto: string; sub: string }>(null)
  const [explicar, setExplicar] = useState(false)
  const [confirmarSaida, setConfirmarSaida] = useState(false)
  const [resumo, setResumo] = useState<string | null>(null)
  const [tremendo, setTremendo] = useState(false)
  const [saindo, setSaindo] = useState(false)
  const [, setAgora] = useState(0) // só faz a tela redesenhar enquanto há contagem
  const agora = Date.now()
  const [selEstrela, setSelEstrela] = useState(0)
  const { salvas, alternarSalva } = useSession()
  const rolagem = useRef<HTMLDivElement>(null)
  const palco = useRef<HTMLCanvasElement>(null)
  const fx = useRef<ArenaFx | null>(null)
  const ultimaRodadaVista = useRef(-1)
  const timersRef = useRef<number[]>([])
  const terminou = useRef(false)
  const { eu, op } = controle
  const q = e.q ? getQuestion(e.q.id) : undefined
  const pvp = controle.modo === 'pvp'
  const sbb = !!e.vida // Super Banestes Bros: batalha por sangue
  // o sangue só cai quando o golpe acerta: até o impacto, as barras mostram o valor de antes da resposta
  const [impactoRodada, setImpactoRodada] = useState(-1)
  const vidaAntes = useRef(e.vida)
  const segurandoVida = !!e.vida && e.fase === 'resultado' && !!e.resposta?.ponto && impactoRodada !== e.rodada
  const vida = segurandoVida ? vidaAntes.current ?? e.vida : e.vida
  if (!segurandoVida) vidaAntes.current = e.vida
  const depois = useCallback((ms: number, fn: () => void) => void timersRef.current.push(window.setTimeout(fn, ms)), [])

  useEffect(() => controle.assinar(setE), [controle])

  // palco animado
  useEffect(() => {
    if (!palco.current) return
    const f = new ArenaFx(palco.current, eu.visual, op.visual, eu.visual.cor, op.visual.cor)
    fx.current = f
    // só no computador de desenvolvimento: acesso ao palco pelo console, para testes
    if (import.meta.env.DEV) (window as unknown as { __arenaFx: ArenaFx }).__arenaFx = f
    f.intro()
    som.tocar('batalha')
    som.sfx('whoosh')
    return () => {
      f.destruir()
      som.tensao = 0
    }
  }, [eu, op, som])

  // cronômetro e tensão
  useEffect(() => {
    if (e.fase !== 'pergunta' || !e.fimEm || !e.duracao) {
      som.tensao = 0
      if (fx.current) fx.current.tensao = 0
      return
    }
    let ultSeg = -1
    const id = window.setInterval(() => {
      const r = Math.max(0, e.fimEm! - Date.now())
      setRestante(r)
      const tensao = Math.max(0, Math.min(1, 1 - r / Math.min(e.duracao!, 30_000)))
      som.tensao = tensao
      if (fx.current) fx.current.tensao = tensao
      const seg = Math.ceil(r / 1000)
      if (seg !== ultSeg && seg <= 10 && seg > 0) som.sfx('tique')
      ultSeg = seg
    }, 100)
    return () => clearInterval(id)
  }, [e.fase, e.fimEm, e.duracao, som])

  // relógio para as contagens visíveis (estrela, escolha da matéria, fechamento da explicação)
  const contando = (e.fase === 'roleta' && !!(e.estrelaAte || e.escolherAte)) || (e.fase === 'resultado' && !!e.fechaEm)
  useEffect(() => {
    if (!contando) return
    setAgora(Date.now())
    const id = window.setInterval(() => setAgora(Date.now()), 250)
    return () => clearInterval(id)
  }, [contando])

  // estrela: alguém começou a escolher / a matéria foi trocada
  useEffect(() => {
    if (e.escolhendo) {
      setSelEstrela(0)
      som.sfx('convite')
    }
  }, [e.escolhendo, som])

  // nova questão: volta a seleção para a primeira alternativa
  useEffect(() => {
    if (e.fase === 'pergunta') {
      setSel(0)
      setMarcada(null)
      fx.current?.centralizar()
    }
  }, [e.fase, e.rodada, e.pulou])

  // resultado da rodada: corte com o rosto, depois o golpe completo e então a explicação
  useEffect(() => {
    if (e.fase !== 'resultado' || !e.resposta || ultimaRodadaVista.current === e.rodada) return
    ultimaRodadaVista.current = e.rodada
    setExplicar(false)
    const r = e.resposta
    const rodada = e.rodada
    const nomeQuem = r.quem === 'eu' ? 'Você' : r.quem === 'op' ? op.nome : ''
    som.sfx(r.ponto === 'eu' ? 'acerto' : r.ponto === 'op' ? 'whoosh' : 'erro')
    depois(1150, () => {
      setCorte(null)
      if (r.ponto) {
        som.sfx('carga')
        fx.current?.atacar(r.ponto, !!r.ok, {
          aoDisparar: () => som.sfx('whoosh'),
          aoImpacto: () => {
            setImpactoRodada(rodada)
            if (vidaAntes.current && e.vida) {
              const alvo = r.ponto === 'eu' ? 'op' : 'eu'
              fx.current?.dano(alvo, r.ponto === 'eu' ? e.vida.danoEu : e.vida.danoOp)
            }
            som.sfx('impacto')
            if (r.ponto === 'op') depois(160, () => som.sfx('erro'))
            setTremendo(true)
            depois(520, () => setTremendo(false))
          },
          aoFim: () => setExplicar(true)
        })
        depois(7000, () => {
          // garantia, se a aba ficou em segundo plano
          setImpactoRodada(rodada)
          setExplicar(true)
        })
      } else {
        fx.current?.atordoar()
        depois(1600, () => setExplicar(true))
      }
    })
    const quem = nomeQuem === 'Você' ? 'VOCÊ' : nomeQuem.toUpperCase()
    setCorte({
      lado: r.ponto,
      texto: r.quem === null ? 'TEMPO ESGOTADO!' : r.ok ? `${quem} ACERTOU!` : `${quem} ERROU!`,
      sub: e.vida
        ? r.ponto === 'eu'
          ? `−${e.vida.danoEu} de sangue em ${op.nome}`
          : `Você levou o golpe: −${e.vida.danoOp} de sangue`
        : r.ponto === null
          ? pvp
            ? 'Ninguém pontua. Vem outra!'
            : 'Ponto do adversário.'
          : r.ponto === 'eu'
            ? '+1 para você'
            : `+1 para ${op.nome}`
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.fase, e.rodada, e.resposta, op.nome, pvp, som, depois])
  // os tempos da animação só são cancelados quando a batalha fecha (o estado muda várias vezes no meio)
  useEffect(() => () => timersRef.current.forEach(clearTimeout), [])

  // explicação: direcional/analógico/setas rolam o texto enquanto estiverem apertados
  useEffect(() => {
    if (!(e.fase === 'resultado' && explicar)) return
    const id = window.setInterval(() => {
      const y = entrada.eixo().y
      if (Math.abs(y) > 0.2) rolagem.current?.scrollBy({ top: y * 16 })
    }, 16)
    return () => clearInterval(id)
  }, [e.fase, explicar, entrada])

  // salvar a questão (vai para "Questões salvas" do site)
  const salvarQuestao = useCallback(() => {
    const st = estadoRef.current.e
    if (!st.q) return
    const ja = !!salvasRef.current[st.q.id]
    som.sfx(ja ? 'selecao' : 'confirma')
    alternarSalva(st.q.id, st.q.ordem)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alternarSalva, som])
  const salvasRef = useRef(salvas)
  salvasRef.current = salvas

  // fim: grava no ranking uma única vez
  useEffect(() => {
    if (e.fase !== 'fim' || terminou.current) return
    terminou.current = true
    setCorte(null)
    setExplicar(false)
    fx.current?.vitoria(e.vencedor ?? 'empate')
    som.tocar(null)
    som.sfx(e.vencedor === 'eu' ? 'vitoria' : e.vencedor === 'op' ? 'derrota' : 'confirma')
    if (e.vencedor === 'eu')
      import('canvas-confetti').then(({ default: confetti }) => confetti({ particleCount: 160, spread: 100, origin: { y: 0.45 }, zIndex: 3000 }))
    aoTerminar(e).then(setResumo)
  }, [e, aoTerminar, som])

  // saída com animação: faixas cruzando a tela e o carimbo "de volta ao mapa"
  const fechar = useCallback(() => {
    setSaindo((s) => {
      if (s) return s
      som.sfx('whoosh')
      depois(380, () => som.sfx('porta'))
      depois(1250, aoFechar)
      return true
    })
  }, [aoFechar, som, depois])

  const responder = useCallback(
    (i: number) => {
      const st = estadoRef.current
      if (st.marcada !== null || !st.e.q || st.e.enviando) return
      setMarcada(i)
      setSel(i)
      som.sfx('confirma')
      const orig = st.e.q.ordem[i]
      // contra bot dá tempo de ver a alternativa piscar; contra gente vale cada milésimo
      if (pvp) controle.responder(orig)
      else depois(520, () => controle.responder(orig))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [controle, pvp, som, depois]
  )

  // controles (teclado/controle): esta camada fica por cima do mapa
  const estadoRef = useRef({ e, sel, explicar, confirmarSaida, marcada, selEstrela })
  estadoRef.current = { e, sel, explicar, confirmarSaida, marcada, selEstrela }
  const pular = useCallback(() => {
    const st = estadoRef.current
    if (st.e.fase !== 'pergunta' || (st.e.pulos ?? 0) <= 0 || st.marcada !== null || !controle.pular) return
    som.sfx('whoosh')
    controle.pular()
  }, [controle, som])
  const usarEstrela = useCallback(() => {
    const st = estadoRef.current.e
    if (st.fase !== 'roleta' || !st.estrelaAte || Date.now() > st.estrelaAte || (st.estrelas?.eu ?? 0) <= 0 || st.escolhendo) return
    som.sfx('carga')
    controle.usarEstrela()
  }, [controle, som])
  useEffect(
    () =>
      entrada.empilhar((b) => {
        const { e, sel, explicar, confirmarSaida } = estadoRef.current
        if (confirmarSaida) {
          if (b === 'acao') {
            setConfirmarSaida(false)
            controle.desistir()
          } else if (b === 'voltar') setConfirmarSaida(false)
          return true
        }
        // escolhendo a matéria com a estrela
        if (e.fase === 'roleta' && e.escolhendo === 'eu') {
          const n = e.opcoesEstrela?.length ?? 0
          if (b === 'cima' || b === 'esq') {
            setSelEstrela((s) => (s + n - 1) % Math.max(1, n))
            som.sfx('selecao')
          } else if (b === 'baixo' || b === 'dir') {
            setSelEstrela((s) => (s + 1) % Math.max(1, n))
            som.sfx('selecao')
          } else if (b === 'acao') {
            const m = e.opcoesEstrela?.[estadoRef.current.selEstrela]
            if (m) {
              som.sfx('confirma')
              controle.escolherMateria(m)
            }
          } else if (b === 'voltar') controle.escolherMateria(null)
          return true
        }
        if (e.fase === 'roleta' && (b === 'salvar' || b === 'acao')) {
          usarEstrela()
          return true
        }
        if (b === 'voltar' || b === 'menu') {
          if (e.fase === 'fim') fechar()
          else setConfirmarSaida(true)
          return true
        }
        if (e.fase === 'pergunta' && e.q) {
          if (estadoRef.current.marcada !== null) return true
          if (b === 'cima' || b === 'esq') {
            setSel((s) => (s + 4) % 5)
            som.sfx('selecao')
          } else if (b === 'baixo' || b === 'dir') {
            setSel((s) => (s + 1) % 5)
            som.sfx('selecao')
          } else if (b === 'acao') responder(sel)
          else if (b === 'salvar') pular()
          else if (b.startsWith('n')) responder(Number(b.slice(1)) - 1)
        } else if (e.fase === 'resultado' && explicar) {
          if (b === 'acao') controle.continuar()
          else if (b === 'salvar') salvarQuestao()
          else if (b === 'esq' || b === 'dir') rolagem.current?.scrollBy({ top: b === 'dir' ? 260 : -260, behavior: 'smooth' })
        }
        else if (e.fase === 'fim' && b === 'acao') fechar()
        return true
      }),
    [entrada, controle, fechar, som, responder, salvarQuestao, usarEstrela, pular]
  )

  const pips = (n: number, cor: string) => (
    <div className="bt-pips">
      {Array.from({ length: PONTOS_PARA_VENCER }, (_, k) => (
        <span key={k} className={k < n ? 'on' : ''} style={k < n ? { background: cor, boxShadow: `0 0 10px ${cor}` } : undefined} />
      ))}
    </div>
  )

  const segs = Math.ceil(restante / 1000)
  const pctTempo = e.duracao ? Math.max(0, restante / e.duracao) : 0
  const tamTexto = q ? (q.t?.length ?? 0) + q.q.length : 0

  return (
    <div className={'bt' + (tremendo ? ' tremendo' : '')}>
      <canvas ref={palco} className="bt-palco" />

      <div className="bt-topo">
        <div className="bt-lado eu">
          <Retrato l={eu} lado="eu" />
          <div>
            <b>{eu.nome}</b>
            <small>Nv {eu.nivel}</small>
            {vida ? <BarraVida v={vida.eu} max={vida.euMax} /> : pips(e.placar[0], eu.visual.cor)}
          </div>
        </div>
        <div className="bt-centro">
          <span className="bt-rodada">{e.fase === 'fim' ? 'FIM' : `RODADA ${e.rodada + 1}`}</span>
          {sbb ? (
            <span className="bt-placar bt-placar-sbb">{e.chefe ? '👑 CHEFE' : '⚔️'}</span>
          ) : (
            <motion.span key={e.placar.join('-')} className="bt-placar" initial={{ scale: 1.8 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }}>
              {e.placar[0]} <i>×</i> {e.placar[1]}
            </motion.span>
          )}
        </div>
        <div className="bt-lado op">
          <div>
            <b>{op.nome}</b>
            <small>{op.titulo ? `${op.titulo} · ` : ''}Nv {op.nivel}</small>
            {vida ? <BarraVida v={vida.op} max={vida.opMax} op /> : pips(e.placar[1], op.visual.cor)}
          </div>
          <Retrato l={op} lado="op" />
        </div>
        {e.fase !== 'fim' && (
          <button className="bt-sair" onClick={() => setConfirmarSaida(true)} aria-label="Sair da batalha">
            ✕
          </button>
        )}
      </div>

      <AnimatePresence>
        {e.fase === 'intro' && (
          <motion.div key="vs" className="bt-vs" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.2 }}>
            <motion.div className="bt-vs-faixa eu" initial={{ x: '-110%' }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 18 }}>
              <Retrato l={eu} lado="eu" grande />
              <div>
                <b>{eu.nome}</b>
                <small>Nível {eu.nivel}</small>
              </div>
            </motion.div>
            <motion.div className="bt-vs-x" initial={{ scale: 4, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ delay: 0.45, type: 'spring' }}>
              VS
            </motion.div>
            <motion.div className="bt-vs-faixa op" initial={{ x: '110%' }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 18, delay: 0.15 }}>
              <div>
                <b>{op.nome}</b>
                <small>{op.titulo ?? 'Nível'} {op.titulo ? '' : op.nivel}</small>
              </div>
              <Retrato l={op} lado="op" grande />
            </motion.div>
            <motion.p className="bt-vs-regra" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}>
              {sbb
                ? `Acertou: o golpe tira ${e.vida!.danoEu} de sangue. Errou: você perde ${e.vida!.danoOp}. Zere o sangue de ${op.nome}!`
                : pvp
                  ? 'Quem responder primeiro vale! Acertou: ponto seu. Errou: ponto do outro.'
                  : 'Acerte 2 para vencer. Errou 2, perdeu!'}
            </motion.p>
          </motion.div>
        )}

        {e.fase === 'roleta' && e.q && e.fixa && <MateriaFixa key={'fixa' + e.rodada} nome={e.q.materia} cor={e.q.cor} op={op.nome} fx={fx} som={som} rotulo={sbb ? `📚 Questão ${e.rodada + 1} · ${op.nome} pergunta de` : undefined} />}
        {e.fase === 'roleta' && e.q && !e.fixa && (
          <Sorteio
            key={'sorteio' + e.rodada + (e.troca?.materia ?? '')}
            nomes={e.roleta?.length ? e.roleta : [e.q.materia]}
            final={e.q.materia}
            cor={e.q.cor}
            fx={fx}
            som={som}
            troca={e.troca ? `${e.troca.lado === 'eu' ? 'Você usou' : `${op.nome} usou`} uma estrela!` : undefined}
          />
        )}
        {e.fase === 'roleta' && e.estrelas && (e.estrelaAte || e.escolhendo) && (
          <motion.div key={'estrelas' + e.rodada} className="bt-estrelas" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}>
            <div className="bt-estrelas-lado eu">
              <Retrato l={eu} lado="eu" />
              <b>⭐ × {e.estrelas.eu}</b>
            </div>
            <div className="bt-estrelas-meio">
              {e.escolhendo === 'op' ? (
                <span className="bt-estrelas-aviso">
                  ⭐ {op.nome} usou uma estrela e está escolhendo a matéria… {Math.max(0, Math.ceil(((e.escolherAte ?? agora) - agora) / 1000))}s
                </span>
              ) : e.escolhendo === 'eu' ? (
                <span className="bt-estrelas-aviso">Escolha a matéria desta rodada</span>
              ) : e.estrelas.eu > 0 ? (
                <motion.button
                  className="bt-estrela-btn"
                  onClick={usarEstrela}
                  disabled={!e.estrelaAte || agora > e.estrelaAte}
                  animate={{ scale: [1, 1.06, 1] }}
                  transition={{ repeat: Infinity, duration: 1.1 }}
                >
                  ⭐ Usar estrela e escolher a matéria <kbd>Y</kbd>
                  <small>{Math.max(0, Math.ceil(((e.estrelaAte ?? agora) - agora) / 1000))}s</small>
                </motion.button>
              ) : (
                <span className="bt-estrelas-aviso">
                  {e.estrelas.op > 0 ? `${op.nome} pode usar uma estrela para trocar a matéria…` : 'Sem estrelas nesta rodada'}{' '}
                  {Math.max(0, Math.ceil(((e.estrelaAte ?? agora) - agora) / 1000))}s
                </span>
              )}
            </div>
            <div className="bt-estrelas-lado op">
              <b>⭐ × {e.estrelas.op}</b>
              <Retrato l={op} lado="op" />
            </div>
          </motion.div>
        )}
        {e.fase === 'roleta' && e.escolhendo === 'eu' && (
          <motion.div key="escolha-estrela" className="bt-escolha" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="bt-escolha-caixa" initial={{ scale: 0.6, rotate: -4 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
              <h3>⭐ Escolha a matéria</h3>
              <p>
                A estrela só é gasta se você escolher. Tempo: {Math.max(0, Math.ceil(((e.escolherAte ?? agora) - agora) / 1000))}s
              </p>
              <div className="bt-escolha-lista">
                {(e.opcoesEstrela ?? []).map((m, i) => (
                  <button
                    key={m}
                    className={i === selEstrela ? 'sel' : ''}
                    onMouseEnter={() => setSelEstrela(i)}
                    onClick={() => {
                      som.sfx('confirma')
                      controle.escolherMateria(m)
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <button className="btn" onClick={() => controle.escolherMateria(null)}>
                Manter a sorteada <kbd>B</kbd>
              </button>
            </motion.div>
          </motion.div>
        )}

        {e.fase === 'pergunta' && q && e.q && (
          <motion.div key={'q' + e.rodada + '-' + (e.pulou ?? 0)} className="bt-q2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }}>
            <motion.div
              className="bt-quadro"
              initial={{ y: -260, rotateX: 50, opacity: 0 }}
              animate={{ y: 0, rotateX: 0, opacity: 1 }}
              exit={{ y: -200, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 160, damping: 18 }}
            >
              <div className="bt-quadro-cab">
                <span className="bt-chip" style={{ background: e.q.cor }}>
                  {e.q.materia}
                </span>
                {pvp && <span className="bt-dica">⚡ Quem responder primeiro vale!</span>}
                {sbb && (e.pulos ?? 0) > 0 && (
                  <motion.button className="bt-pular" onClick={pular} disabled={marcada !== null} whileTap={{ scale: 0.92 }} title="Troca de questão: pula sem penalidade">
                    ⏭️ Pular <b>×{e.pulos}</b> <kbd>Y</kbd>
                  </motion.button>
                )}
                <span className={'bt-relogio' + (segs <= 10 ? ' urgente' : '')} style={{ ['--p' as string]: pctTempo }}>
                  <b>{segs}</b>
                </span>
              </div>
              <div className="bt-barra">
                <span style={{ width: `${pctTempo * 100}%`, background: pctTempo < 0.25 ? '#ef4444' : pctTempo < 0.5 ? '#f59e0b' : '#34d399' }} />
              </div>
              <div className={'bt-quadro-corpo' + (tamTexto > 650 ? ' longo' : tamTexto > 320 ? ' medio' : '')}>
                {q.t && <div className="bt-apoio">{renderLongo(q.t)}</div>}
                <div className="bt-enunciado">{renderLongo(q.q, true)}</div>
              </div>
            </motion.div>

            <div className="bt-opcoes">
              {e.q.ordem.map((orig, i) => {
                const ativa = sel === i
                const esta = marcada === i
                return (
                  <motion.button
                    key={orig}
                    className={'bt-opcao' + (ativa ? ' sel' : '') + (esta ? ' marcada' : '') + (marcada !== null && !esta ? ' apagada' : '')}
                    style={{ ['--c' as string]: CORES_LETRA[i] }}
                    initial={{ y: 80, opacity: 0, scale: 0.9 }}
                    animate={esta ? { y: 0, opacity: 1, scale: [1, 1.08, 1.03] } : { y: 0, opacity: 1, scale: ativa ? 1.025 : 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 20, delay: marcada === null ? 0.25 + i * 0.06 : 0 }}
                    whileTap={{ scale: 0.97 }}
                    disabled={e.enviando || marcada !== null}
                    onClick={() => responder(i)}
                    onMouseEnter={() => {
                      if (marcada === null && sel !== i) {
                        setSel(i)
                        som.sfx('selecao')
                      }
                    }}
                  >
                    {ativa && marcada === null && <motion.span layoutId="bt-cursor" className="bt-cursor" transition={{ type: 'spring', stiffness: 500, damping: 32 }} />}
                    <span className="bt-letra">{LETRAS[i]}</span>
                    <span className="bt-opcao-txt">{renderText(q.o[orig])}</span>
                    {esta && <span className="bt-brilho" />}
                  </motion.button>
                )
              })}
              {e.enviando && <p className="bt-enviando">Enviando resposta…</p>}
            </div>
          </motion.div>
        )}

        {e.fase === 'resultado' && explicar && q && e.q && e.resposta && (
          <motion.div key={'r' + e.rodada} ref={rolagem} className="bt-q2 explica" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="bt-quadro" initial={{ y: -200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 170, damping: 20 }}>
              <div className="bt-quadro-cab">
                <span className={'bt-veredito ' + (e.resposta.ponto === 'eu' ? 'ok' : e.resposta.ponto === 'op' ? 'err' : 'neutro')}>
                  {e.resposta.quem === null
                    ? '⏰ Tempo esgotado'
                    : e.resposta.quem === 'eu'
                      ? e.resposta.ok
                        ? '✅ Você acertou!'
                        : '❌ Você errou'
                      : e.resposta.ok
                        ? `⚡ ${op.nome} respondeu primeiro e acertou`
                        : `💥 ${op.nome} respondeu primeiro e errou`}
                </span>
                <span className="bt-chip" style={{ background: e.q.cor }}>
                  {e.q.materia}
                </span>
              </div>
              <div className="bt-quadro-corpo medio">
                <div className="bt-enunciado">{renderLongo(q.q, true)}</div>
              </div>
            </motion.div>
            <div className="bt-opcoes revisao">
              {e.q.ordem.map((orig, i) => {
                const certa = orig === q.c
                const errada = orig === e.resposta!.marcada && !e.resposta!.ok
                return (
                  <motion.div
                    key={orig}
                    className={'bt-opcao' + (certa ? ' certa' : '') + (errada ? ' errada' : '') + (!certa && !errada ? ' apagada' : '')}
                    style={{ ['--c' as string]: CORES_LETRA[i] }}
                    initial={{ x: errada ? 0 : -30, opacity: 0 }}
                    animate={errada ? { opacity: 1, x: [0, -10, 10, -6, 6, 0] } : { opacity: 1, x: 0 }}
                    transition={{ delay: 0.15 + i * 0.05, duration: errada ? 0.5 : 0.3 }}
                  >
                    <span className="bt-letra">{certa ? '✓' : errada ? '✗' : LETRAS[i]}</span>
                    <span className="bt-opcao-txt">{renderText(q.o[orig])}</span>
                  </motion.div>
                )
              })}
            </div>
            <motion.div className="bt-explicacao" initial={{ y: 40, opacity: 0, rotate: 1 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ delay: 0.45 }}>
              {e.resposta.marcada !== undefined && !e.resposta.ok && (
                <div className="bt-exp-bloco err">
                  <strong>Por que a {LETRAS[e.q.ordem.indexOf(e.resposta.marcada)]} está errada</strong>
                  <p>{renderText(q.x[e.resposta.marcada])}</p>
                </div>
              )}
              <div className="bt-exp-bloco ok">
                <strong>Resposta certa: {LETRAS[e.q.ordem.indexOf(q.c)]}</strong>
                <div>{renderLongo(q.e)}</div>
              </div>
            </motion.div>
            <div className="bt-acoes">
              {e.fechaEm && (
                <span className={'bt-fecha' + (e.fechaEm - agora < 10_000 ? ' urgente' : '')}>
                  ⏱ {e.aguardando ? `${op.nome} tem` : e.outroPronto ? `${op.nome} já deu OK · você tem` : 'Fecha em'}{' '}
                  <b>{Math.max(0, Math.ceil((e.fechaEm - agora) / 1000))}s</b>{e.aguardando ? ' para dar OK' : ''}
                  <i style={{ width: `${Math.max(0, Math.min(1, (e.fechaEm - agora) / 40_000)) * 100}%` }} />
                </span>
              )}
              <motion.button className={'bt-salvar' + (salvas[e.q.id] ? ' salva' : '')} onClick={salvarQuestao} whileTap={{ scale: 0.92 }}>
                <motion.span key={String(!!salvas[e.q.id])} initial={{ scale: 0.2, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 13 }}>
                  {salvas[e.q.id] ? '★' : '☆'}
                </motion.span>
                {salvas[e.q.id] ? 'Questão salva' : 'Salvar questão'} <kbd>Y</kbd>
              </motion.button>
              {e.aguardando ? (
                <span className="bt-esperando">Esperando {op.nome} terminar de ler…</span>
              ) : (
                <button className="btn primary" onClick={() => controle.continuar()}>
                  Continuar <kbd>A</kbd>
                </button>
              )}
            </div>
          </motion.div>
        )}

        {e.fase === 'fim' && (
          <motion.div key="fim" className="bt-fim" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <motion.h1
              className={e.vencedor === 'eu' ? 'vitoria' : e.vencedor === 'op' ? 'derrota' : 'empate'}
              initial={{ scale: 3, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: -3 }}
              transition={{ type: 'spring', stiffness: 180, damping: 12 }}
            >
              {sbb ? (e.vencedor === 'eu' ? (e.chefe ? 'CHEFE DERROTADO!' : 'NOCAUTE!') : e.motivo === 'desistencia' ? 'FUGIU!' : 'SEM SANGUE!') : e.vencedor === 'eu' ? 'VITÓRIA!' : e.vencedor === 'op' ? 'DERROTA' : 'EMPATE'}
            </motion.h1>
            <p className="bt-fim-placar">
              {sbb ? `${e.placar[0]} acerto${e.placar[0] === 1 ? '' : 's'} · ${e.placar[1]} erro${e.placar[1] === 1 ? '' : 's'}` : `${e.placar[0]} × ${e.placar[1]}`}
            </p>
            <p className="bt-fim-motivo">
              {sbb
                ? e.vencedor === 'eu'
                  ? `${op.nome} caiu! Pegue o que ele deixar cair no chão.`
                  : e.motivo === 'desistencia'
                    ? `Você fugiu e levou um golpe. ${op.nome} ficou tonto por uns segundos: aproveite!`
                    : 'Seu sangue acabou. Leia as explicações e tente a fase de novo!'
                : e.motivo === 'wo'
                ? `${op.nome} saiu da batalha. Vitória por W.O.!`
                : e.motivo === 'desistencia'
                  ? e.vencedor === 'eu'
                    ? `${op.nome} desistiu da batalha.`
                    : 'Você saiu da batalha.'
                  : e.vencedor === 'eu'
                    ? 'Mandou bem! O conhecimento venceu.'
                    : e.vencedor === 'op'
                      ? 'Não desanime: leia as explicações e tente de novo.'
                      : 'Ninguém fez os 2 pontos.'}
            </p>
            <p className="bt-fim-resumo">{resumo ?? 'Registrando no seu ranking…'}</p>
            <button className="btn primary" onClick={fechar}>
              {sbb ? 'Voltar à fase' : 'Voltar ao mapa'} <kbd>A</kbd>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {corte && (
          <motion.div
            key="corte"
            className={'bt-corte ' + (corte.lado ?? 'neutro')}
            initial={{ clipPath: 'polygon(0 40%, 0 40%, 0 60%, 0 60%)' }}
            animate={{ clipPath: 'polygon(0 28%, 100% 18%, 100% 72%, 0 82%)' }}
            exit={{ clipPath: 'polygon(100% 18%, 100% 18%, 100% 72%, 100% 72%)' }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            {corte.lado && <Retrato l={corte.lado === 'eu' ? eu : op} lado={corte.lado} grande />}
            <div>
              <motion.b initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.15 }}>
                {corte.texto}
              </motion.b>
              <motion.small initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.25 }}>
                {corte.sub}
              </motion.small>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmarSaida && (
          <motion.div className="jg-modal-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="jg-modal">
              <h3>{sbb ? 'Fugir da batalha?' : 'Sair da batalha?'}</h3>
              <p>
                {sbb
                  ? `Você leva um golpe (−${e.vida!.danoOp} de sangue) e foge. As questões já respondidas ficam registradas.`
                  : pvp
                    ? `Conta como derrota e ${op.nome} vence por desistência.`
                    : 'Conta como derrota. As questões já respondidas ficam registradas.'}
              </p>
              <div className="jg-modal-acoes">
                <button className="btn" onClick={() => setConfirmarSaida(false)}>
                  Continuar lutando <kbd>B</kbd>
                </button>
                <button
                  className="btn danger"
                  onClick={() => {
                    setConfirmarSaida(false)
                    controle.desistir()
                  }}
                >
                  Sair <kbd>A</kbd>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* saída: faixas diagonais cruzando, carimbo e a tela fechando */}
      {saindo && (
        <div className="bt-saida" aria-hidden>
          {[eu.visual.cor, '#fbbf24', op.visual.cor, '#0b1020'].map((c, k) => (
            <motion.span
              key={k}
              className="bt-saida-faixa"
              style={{ background: c, top: `${-20 + k * 30}%` }}
              initial={{ x: k % 2 ? '120%' : '-120%' }}
              animate={{ x: '0%' }}
              transition={{ duration: 0.42, delay: k * 0.07, ease: [0.7, 0, 0.3, 1] }}
            />
          ))}
          <motion.div
            className="bt-saida-carimbo"
            initial={{ scale: 3, opacity: 0, rotate: -20 }}
            animate={{ scale: 1, opacity: 1, rotate: -6 }}
            transition={{ delay: 0.45, type: 'spring', stiffness: 260, damping: 14 }}
          >
            <Retrato l={eu} lado="eu" grande />
            <div>
              <b>{e.vencedor === 'eu' ? 'Vitória registrada!' : e.vencedor === 'op' ? 'Bora revisar!' : 'Fim de batalha'}</b>
              <small>{sbb ? 'Voltando à fase…' : 'Voltando ao mapa…'}</small>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
