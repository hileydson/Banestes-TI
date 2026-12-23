// Super Banestes Bros: modo de plataforma do Jogo do Banestes. Escolhida a matéria no hall, abre o
// mapa com as 10 fases dela; cada fase tem inimigos (a maioria da matéria, ~30% mistos) e um chefe.
// Encostou num inimigo, batalha por sangue. Itens: estrela, cura, troca de questão e arma de 1 bala.
// A cada fase concluída o progresso e o recorde vão para a conta (e para o ranking do modo).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useSession } from '../../lib/session'
import { getQuestion } from '../../lib/questions'
import type { MateriaCargo } from '../../lib/cargos'
import type { JogoStats, SbbStats } from '../../lib/types'
import type { Entrada } from '../entrada'
import type { Som } from '../som'
import type { Lutador } from '../batalha/tipos'
import type { EstadoBatalha } from '../batalha/tipos'
import Batalha from '../batalha/Batalha'
import { escolherComPeso, paraBatalha, pesoMateria, poolMateria, sortear, type QuestaoBatalha } from '../bots'
import { Joystick } from '../ui'
import { BatalhaSbb } from './batalhaSbb'
import { DANO_ACERTO, danoInimigo, gerarFase, TEMAS, VIDA_JOGADOR, type Fase } from './fases'
import { CURA, ITEM, premioLivros, qtdItem, somarItem, type ItemId } from './itens'
import { MotorSbb, type InimigoVivo } from './motor'
import { desenharMonstro, CHEFES } from './monstros'
import './sbb.css'

export const FASES = 10
const ICONES = ['🌳', '🏙️', '💎', '🏖️', '🌲', '🏜️', '🏔️', '☁️', '🌃', '🏰']
const TOQUE = typeof window !== 'undefined' && ('ontouchstart' in window || window.matchMedia?.('(pointer: coarse)').matches)

export interface ApiSbb {
  curar(): boolean
}

interface Props {
  mc: MateriaCargo
  entrada: Entrada
  som: Som
  eu: Lutador
  bloqueado: boolean // menu ou janela do jogo aberta por cima
  abrirMenu(aba: 'itens' | 'sbb' | 'perfil'): void
  aoSair(): void
  api: React.MutableRefObject<ApiSbb | null>
}

/** Progresso salvo da matéria */
export function progressoSbb(j: JogoStats | undefined, mcId: string): { fase: number; melhores: number[] } {
  const m = j?.sbb?.mats?.[mcId]
  return { fase: m?.fase ?? 0, melhores: m?.melhores ?? [] }
}

const somaRecordes = (s: SbbStats) => Object.values(s.mats ?? {}).reduce((t, m) => t + m.melhores.reduce((a, b) => a + (b || 0), 0), 0)

type Tela = 'mapa' | 'jogando' | 'resultado' | 'gameover'

interface Resultado {
  fase: number
  pontosMapa: number
  bonusTempo: number
  bonusVida: number
  conclusao: number
  total: number
  recorde: boolean
  livros: number
  inimigos: number
  topo: boolean
}

export default function SuperBanestes({ mc, entrada, som, eu, bloqueado, abrirMenu, aoSair, api }: Props) {
  const { profile, questions, cargo, progress, atualizarJogo, record } = useSession()
  const sessaoRef = useRef({ profile, progress, record, atualizarJogo })
  sessaoRef.current = { profile, progress, record, atualizarJogo }
  const j = profile?.jogo
  const prog = progressoSbb(j, mc.id)
  const [tela, setTela] = useState<Tela>('mapa')
  const [sel, setSel] = useState(Math.min(FASES - 1, prog.fase))
  const [faseN, setFaseN] = useState(0)
  const [tentativa, setTentativa] = useState(0)
  const [vida, setVida] = useState(VIDA_JOGADOR)
  const [livros, setLivros] = useState(0)
  const [pontos, setPontos] = useState(0)
  const [hud, setHud] = useState({ prog: 0, tempo: 0, mirando: false })
  const [chefe, setChefe] = useState<{ nome: string; vida: number; max: number } | null>(null)
  const [batalha, setBatalha] = useState<{ controle: BatalhaSbb; inimigo: InimigoVivo } | null>(null)
  const [pausa, setPausa] = useState(false)
  const [selPausa, setSelPausa] = useState(0)
  const [aviso, setAviso] = useState<string | null>(null)
  const [banner, setBanner] = useState(false)
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const motor = useRef<MotorSbb | null>(null)
  const vidaRef = useRef(vida)
  vidaRef.current = vida
  const livrosRef = useRef(0) // livros desta fase ainda não guardados na conta
  const pontosRef = useRef(0)
  pontosRef.current = pontos
  const estat = useRef({ inimigos: 0, topo: false })
  const fase: Fase | null = useMemo(() => (tela === 'jogando' || tela === 'resultado' || tela === 'gameover' ? gerarFase(mc.id, faseN) : null), [mc.id, faseN, tentativa, tela === 'mapa'])

  const avisar = useCallback((s: string) => {
    setAviso(s)
    window.setTimeout(() => setAviso((a) => (a === s ? null : a)), 2600)
  }, [])

  const salvoLivros = j?.sbb?.livros ?? 0
  const armaQtd = qtdItem(j, 'arma')
  const armaEquipada = !!j?.armaEquipada && armaQtd > 0

  /* ---------------- livros: guarda na conta e dá o prêmio a cada 100 ---------------- */
  const guardarLivros = useCallback(async (): Promise<ItemId[]> => {
    const n = livrosRef.current
    if (!n) return []
    livrosRef.current = 0
    const premios: ItemId[] = []
    await sessaoRef.current.atualizarJogo((jj) => {
      const sbb: SbbStats = { pontos: 0, ...(jj.sbb ?? {}) }
      let total = (sbb.livros ?? 0) + n
      premios.length = 0
      while (total >= 100) {
        total -= 100
        premios.push(premioLivros())
      }
      let novo: JogoStats = { ...jj, sbb: { ...sbb, livros: total } }
      for (const p of premios) novo = somarItem(novo, p, 1)
      return novo
    })
    return premios
  }, [])

  /* ---------------- motor ---------------- */
  useEffect(() => {
    if (tela === 'mapa' || !fase || !canvas.current) return
    const m = new MotorSbb(canvas.current, entrada, fase, eu.visual, eu.nome, mc.curto)
    motor.current = m
    m.som = (s) => som.sfx(s)
    setVida(VIDA_JOGADOR)
    setLivros(0)
    setPontos(0)
    setChefe(null)
    livrosRef.current = 0
    estat.current = { inimigos: 0, topo: false }
    som.tocar(fase.tema.musica)
    setBanner(true)
    const tb = window.setTimeout(() => setBanner(false), 2600)
    const id = window.setInterval(() => {
      const c = m.chefe()
      setHud({ prog: m.progresso(), tempo: Math.floor(m.tempo), mirando: m.mirando })
      if (c && c.vivo && c.morrendo <= 0) setChefe((x) => (x ? { nome: c.def.nome, vida: c.vida, max: c.vidaMax } : x))
    }, 150)
    return () => {
      clearInterval(id)
      clearTimeout(tb)
      m.destruir()
      motor.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase])

  // pausa do motor
  useEffect(() => {
    // na tela de fase concluída os fogos continuam; sem sangue, tudo para
    if (motor.current) motor.current.pausado = bloqueado || pausa || !!batalha || tela === 'gameover' || tela === 'mapa'
  })
  useEffect(() => {
    if (motor.current) motor.current.armaEquipada = armaEquipada
  }, [armaEquipada, tela, fase])

  const somar = useCallback((n: number) => setPontos((p) => p + n), [])

  const perderVida = useCallback(
    (n: number, motivo: string) => {
      const nova = Math.max(0, vidaRef.current - n)
      vidaRef.current = nova
      setVida(nova)
      motor.current?.machucar()
      if (nova <= 0) {
        guardarLivros()
        som.tocar(null)
        som.sfx('derrota')
        setTela('gameover')
      } else avisar(`${motivo} −${n} ❤️`)
    },
    [avisar, guardarLivros, som]
  )

  /* ---------------- cura ---------------- */
  const curar = useCallback((): boolean => {
    const qtd = qtdItem(sessaoRef.current.profile?.jogo, 'cura')
    if (tela !== 'jogando' || batalha) return false
    if (qtd <= 0) {
      avisar('Sem kit de cura. Derrote inimigos para conseguir!')
      return false
    }
    if (vidaRef.current >= VIDA_JOGADOR) {
      avisar('Seu sangue já está cheio!')
      return false
    }
    const nova = Math.min(VIDA_JOGADOR, vidaRef.current + CURA)
    vidaRef.current = nova
    setVida(nova)
    sessaoRef.current.atualizarJogo((jj) => somarItem(jj, 'cura', -1))
    som.sfx('cura')
    motor.current?.curar()
    return true
  }, [tela, batalha, avisar, som])
  useEffect(() => {
    api.current = { curar }
    return () => {
      api.current = null
    }
  }, [api, curar])

  /* ---------------- drops ---------------- */
  const sortearDrops = (chefe: boolean): ItemId[] => {
    const d: ItemId[] = []
    if (chefe || Math.random() < 0.25) d.push('estrela')
    if (chefe || Math.random() < 0.3) d.push('cura')
    if (Math.random() < (chefe ? 0.5 : 0.2)) d.push('arma')
    return d
  }
  const pontosInimigo = (i: InimigoVivo) => (i.chefe ? 1000 + 200 * faseN : (i.vidaMax / 25) * 100)

  /* ---------------- questões ---------------- */
  const proxima = useCallback(
    (misto: boolean) =>
      (usadas: Set<string>): QuestaoBatalha | null => {
        const acertadas = new Set(sessaoRef.current.progress.correct)
        const m = misto ? escolherComPeso(cargo.materias, pesoMateria) ?? mc : mc
        let [q] = sortear(poolMateria(questions, m), 1, acertadas, usadas)
        if (!q && m !== mc) [q] = sortear(poolMateria(questions, mc), 1, acertadas, usadas)
        return q ? paraBatalha(q, cargo) : null
      },
    [questions, cargo, mc]
  )

  /* ---------------- eventos do motor ---------------- */
  useEffect(() => {
    const m = motor.current
    if (!m || !fase) return
    m.eventos = {
      aoEncostar: (i) => {
        const op: Lutador = {
          nome: i.def.nome,
          nivel: faseN * 2 + 1 + (i.chefe ? 4 : 0),
          titulo: i.chefe ? 'Chefe' : i.misto ? '🎲 Misto' : mc.curto,
          visual: { inicial: i.def.nome[0], cor: i.def.visual.cor, bot: true, monstro: i.def.visual }
        }
        const controle = new BatalhaSbb(eu, op, {
          vidaEu: vidaRef.current,
          vidaEuMax: VIDA_JOGADOR,
          vidaOp: i.vida,
          vidaOpMax: i.vidaMax,
          danoEu: DANO_ACERTO,
          danoOp: danoInimigo(faseN, !!i.chefe),
          pulos: qtdItem(sessaoRef.current.profile?.jogo, 'troca'),
          chefe: i.chefe,
          proxima: proxima(i.misto),
          aoPular: () => sessaoRef.current.atualizarJogo((jj) => somarItem(jj, 'troca', -1))
        })
        som.sfx('whoosh')
        setBatalha({ controle, inimigo: i })
      },
      aoLivro: (n) => {
        livrosRef.current += n
        setLivros((l) => l + n)
        somar(10 * n)
        const total = (sessaoRef.current.profile?.jogo?.sbb?.livros ?? 0) + livrosRef.current
        if (total >= 100)
          guardarLivros().then((premios) => {
            if (!premios.length) return
            som.sfx('item')
            avisar(`📚 100 livros! Ganhou: ${premios.map((p) => ITEM[p].icone + ' ' + ITEM[p].nome).join(', ')}`)
          })
      },
      aoItem: (id) => {
        sessaoRef.current.atualizarJogo((jj) => somarItem(jj, id, 1))
        avisar(`${ITEM[id].icone} ${ITEM[id].nome} guardado no caderno!`)
        somar(200)
      },
      aoCair: () => perderVida(25, 'Caiu no buraco!'),
      aoEspinho: () => perderVida(15, 'Espinhos!'),
      aoChefe: (i) => {
        setChefe({ nome: i.def.nome, vida: i.vida, max: i.vidaMax })
        som.tocar('chefe')
        avisar(`👑 ${i.def.nome} bloqueou a saída! Derrote-o para seguir.`)
      },
      aoTiro: (alvo) => {
        sessaoRef.current.atualizarJogo((jj) => ({ ...somarItem(jj, 'arma', -1), armaEquipada: false }))
        m.armaEquipada = false
        if (!alvo) return avisar('Errou o tiro! A bala acabou.')
        if (alvo.chefe) {
          alvo.vida = Math.max(0, alvo.vida - Math.ceil(alvo.vidaMax / 2 / 25) * 25)
          setChefe({ nome: alvo.def.nome, vida: alvo.vida, max: alvo.vidaMax })
          if (alvo.vida > 0) {
            alvo.atordoado = 2
            return avisar(`🔫 Na mosca! ${alvo.def.nome} perdeu metade do sangue.`)
          }
        }
        estat.current.inimigos++
        somar(pontosInimigo(alvo))
        m.matar(alvo, sortearDrops(!!alvo.chefe))
        if (alvo.chefe) {
          setChefe(null)
          som.tocar(fase.tema.musica)
        }
        avisar(`🔫 Na mosca! ${alvo.def.nome} caiu.`)
      },
      aoBandeira: (pct, topo) => {
        somar(topo ? 5000 : Math.round(100 + pct * 4900))
        estat.current.topo = topo
        if (topo) sessaoRef.current.atualizarJogo((jj) => somarItem(jj, 'troca', 1))
        som.tocar(null)
      },
      aoCheckpoint: () => avisar('🚩 Checkpoint! Se cair num buraco, volta daqui.'),
      aoFimFase: () => terminarFase()
    }
  })

  /* ---------------- fim da batalha ---------------- */
  const aoTerminar = useCallback(
    async (e: EstadoBatalha): Promise<string | null> => {
      const b = batalhaRef.current
      if (!b) return null
      const respostas = b.controle.respostasMinhas()
      const venceu = e.vencedor === 'eu'
      try {
        if (respostas.length) await sessaoRef.current.record('jogo', respostas, { batalha: { contra: b.inimigo.def.nome, pvp: false, venceu } })
      } catch {
        return 'Não foi possível gravar agora (sem conexão?).'
      }
      const ac = respostas.filter((r) => r.marcada !== undefined && getQuestion(r.id)?.c === r.marcada).length
      const ptsFase = ac * 50 + (venceu ? pontosInimigo(b.inimigo) : 0)
      return `Ranking: +${ac} ponto${ac === 1 ? '' : 's'} (${ac} acerto${ac === 1 ? '' : 's'}). Fase: +${ptsFase} pts.`
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [faseN]
  )
  const batalhaRef = useRef(batalha)
  batalhaRef.current = batalha

  const fecharBatalha = useCallback(() => {
    const b = batalhaRef.current
    if (!b) return
    const e = b.controle.estado
    b.controle.destruir()
    setBatalha(null)
    const m = motor.current
    const i = b.inimigo
    const ac = b.controle.respostasMinhas().filter((r) => r.marcada !== undefined && getQuestion(r.id)?.c === r.marcada).length
    somar(ac * 50)
    i.vida = e.vida?.op ?? i.vida
    let novaVida = e.vida?.eu ?? vidaRef.current
    if (e.vencedor === 'eu') {
      estat.current.inimigos++
      somar(pontosInimigo(i))
      m?.resultado(i, 'venceu', sortearDrops(!!i.chefe))
      if (i.chefe) {
        setChefe(null)
        som.tocar(fase!.tema.musica)
        avisar('👑 Chefe derrotado! O portão abriu: corra para a bandeira!')
      } else som.tocar(fase!.tema.musica)
      if (i.chefe) setChefe(null)
    } else {
      if (e.motivo === 'desistencia') novaVida = Math.max(0, novaVida - danoInimigo(faseN, !!i.chefe))
      m?.resultado(i, novaVida <= 0 ? 'perdeu' : 'fugiu')
      if (i.chefe) setChefe({ nome: i.def.nome, vida: i.vida, max: i.vidaMax })
      som.tocar(i.chefe ? 'chefe' : fase!.tema.musica)
    }
    vidaRef.current = novaVida
    setVida(novaVida)
    if (novaVida <= 0) {
      guardarLivros()
      som.tocar(null)
      som.sfx('derrota')
      setTela('gameover')
    }
  }, [avisar, faseN, fase, guardarLivros, som, somar])

  /* ---------------- fim da fase: salva ---------------- */
  const terminarFase = () => {
    const m = motor.current
    if (!m || !fase) return
    guardarLivros()
    const bonusTempo = Math.max(0, Math.round(300 - m.tempo)) * 5
    const bonusVida = vidaRef.current * 10
    const conclusao = 1000 + faseN * 250
    const total = pontosRef.current + bonusTempo + bonusVida + conclusao
    const antes = progressoSbb(sessaoRef.current.profile?.jogo, mc.id)
    const recorde = total > (antes.melhores[faseN] ?? 0)
    sessaoRef.current.atualizarJogo((jj) => {
      const sbb: SbbStats = { pontos: 0, ...(jj.sbb ?? {}), mats: { ...(jj.sbb?.mats ?? {}) } }
      const atual = sbb.mats![mc.id] ?? { fase: 0, melhores: [] }
      const melhores = [...atual.melhores]
      while (melhores.length < FASES) melhores.push(0)
      melhores[faseN] = Math.max(melhores[faseN] ?? 0, total)
      sbb.mats![mc.id] = { fase: Math.max(atual.fase, faseN + 1), melhores }
      sbb.pontos = somaRecordes(sbb)
      return { ...jj, sbb }
    })
    setResultado({ fase: faseN, pontosMapa: pontosRef.current, bonusTempo, bonusVida, conclusao, total, recorde, livros, inimigos: estat.current.inimigos, topo: estat.current.topo })
    setTela('resultado')
    som.tocar('mapaSbb')
    import('canvas-confetti').then(({ default: confetti }) => confetti({ particleCount: 140, spread: 100, origin: { y: 0.4 }, zIndex: 3000 }))
  }

  /* ---------------- navegação ---------------- */
  const jogar = useCallback(
    (n: number) => {
      if (n > prog.fase) return avisar(`🔒 Conclua a fase ${n} para liberar esta.`)
      som.sfx('confirma')
      setFaseN(n)
      setTentativa((t) => t + 1)
      setPausa(false)
      setResultado(null)
      setTela('jogando')
    },
    [prog.fase, som, avisar]
  )
  const irMapa = useCallback(() => {
    guardarLivros()
    setPausa(false)
    setBatalha(null)
    setTela('mapa')
    som.tocar('mapaSbb')
  }, [guardarLivros, som])
  useEffect(() => {
    if (tela === 'mapa') som.tocar('mapaSbb')
  }, [tela, som])
  const sair = useCallback(() => {
    guardarLivros()
    aoSair()
  }, [guardarLivros, aoSair])

  const opcoesPausa = [
    { rotulo: '▶ Continuar', acao: () => setPausa(false) },
    { rotulo: '🔁 Recomeçar a fase', acao: () => jogar(faseN) },
    { rotulo: '🗺️ Mapa de fases', acao: irMapa },
    { rotulo: '🎒 Itens (caderno)', acao: () => abrirMenu('itens') },
    { rotulo: '🏠 Voltar ao hall', acao: sair }
  ]

  /* ---------------- controles ---------------- */
  const est = useRef({ tela, sel, pausa, selPausa, bloqueado, batalha, resultado, faseN })
  est.current = { tela, sel, pausa, selPausa, bloqueado, batalha, resultado, faseN }
  const acoes = useRef({ jogar, irMapa, sair, curar, opcoesPausa, abrirMenu })
  acoes.current = { jogar, irMapa, sair, curar, opcoesPausa, abrirMenu }
  useEffect(
    () =>
      entrada.empilhar((b) => {
        const s = est.current
        const a = acoes.current
        if (s.batalha) return true
        if (b === 'menu') {
          a.abrirMenu(s.tela === 'mapa' ? 'sbb' : 'itens')
          return true
        }
        if (s.tela === 'mapa') {
          if (b === 'esq' || b === 'cima') {
            setSel((x) => Math.max(0, x - 1))
            som.sfx('selecao')
          } else if (b === 'dir' || b === 'baixo') {
            setSel((x) => Math.min(FASES - 1, x + 1))
            som.sfx('selecao')
          } else if (b === 'acao') a.jogar(s.sel)
          else if (b === 'voltar') a.sair()
          else if (b === 'salvar') a.abrirMenu('sbb')
          return true
        }
        if (s.tela === 'resultado') {
          if (b === 'acao') s.faseN + 1 < FASES ? a.jogar(s.faseN + 1) : a.irMapa()
          else if (b === 'voltar') a.irMapa()
          return true
        }
        if (s.tela === 'gameover') {
          if (b === 'acao') a.jogar(s.faseN)
          else if (b === 'voltar') a.irMapa()
          return true
        }
        // jogando
        if (s.pausa) {
          const n = a.opcoesPausa.length
          if (b === 'cima') setSelPausa((x) => (x + n - 1) % n)
          else if (b === 'baixo') setSelPausa((x) => (x + 1) % n)
          else if (b === 'acao') a.opcoesPausa[s.selPausa].acao()
          else if (b === 'voltar') setPausa(false)
          if (b === 'cima' || b === 'baixo') som.sfx('selecao')
          return true
        }
        const m = motor.current
        if (b === 'voltar') {
          if (m?.mirando) m.cancelarMira()
          else {
            setSelPausa(0)
            setPausa(true)
            som.sfx('confirma')
          }
        } else if (b === 'salvar') {
          if (m?.mirando) m.atirar()
          else if (!m?.mirar()) avisar('🔫 Equipe a arma no caderno (Tab → aba Itens) para mirar.')
        } else if (b === 'acao' && m?.mirando) m.atirar()
        else if (b === 'n1') a.curar()
        return true
      }),
    [entrada, som, avisar]
  )

  /* ---------------- desenho do mapa de fases ---------------- */
  if (!profile) return null
  const totalMateria = prog.melhores.reduce((a, b) => a + (b || 0), 0)
  const tema = TEMAS[sel]
  const liberada = sel <= prog.fase
  const chefeSel = CHEFES[sel]

  return (
    <div className="sbb-modo">
      {tela === 'mapa' && (
        <div className="sbb-mapa">
          <div className="sbb-mapa-ceu" aria-hidden>
            {Array.from({ length: 7 }, (_, k) => (
              <span key={k} style={{ top: `${8 + ((k * 13) % 40)}%`, animationDuration: `${30 + k * 6}s`, animationDelay: `${-k * 7}s` }} />
            ))}
          </div>
          <header className="sbb-logo">
            <motion.h1 initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 12 }}>
              {'SUPER'.split('').map((c, k) => (
                <span key={k} style={{ animationDelay: `${k * 0.08}s` }}>
                  {c}
                </span>
              ))}
              <b>BANESTES</b>
              <em>BROS</em>
            </motion.h1>
            <p>
              Mundo de <strong style={{ ['--mc' as string]: mc.cor }}>{mc.nome}</strong> · {prog.fase}/{FASES} fases · 🏆 {totalMateria.toLocaleString('pt-BR')} pts
            </p>
          </header>
          <div className="sbb-trilha">
            <svg viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden>
              <path d="M30 160 C 120 40, 200 40, 260 120 S 400 200, 470 110 S 600 20, 680 110 S 820 200, 970 70" />
            </svg>
            {Array.from({ length: FASES }, (_, n) => {
              const pos = POS_TRILHA[n]
              const feita = n < prog.fase
              const aberta = n <= prog.fase
              return (
                <motion.button
                  key={n}
                  className={'sbb-no' + (feita ? ' feita' : '') + (aberta ? '' : ' trancada') + (n === sel ? ' sel' : '')}
                  style={{ left: `${pos[0]}%`, top: `${pos[1]}%`, ['--c' as string]: TEMAS[n].chaoTopo }}
                  onClick={() => (n === sel ? jogar(n) : (setSel(n), som.sfx('selecao')))}
                  whileHover={{ scale: 1.12 }}
                  animate={n === sel ? { y: [0, -8, 0] } : { y: 0 }}
                  transition={n === sel ? { repeat: Infinity, duration: 0.9 } : undefined}
                >
                  <span>{aberta ? ICONES[n] : '🔒'}</span>
                  <b>{n + 1}</b>
                  {feita && <i>✓</i>}
                </motion.button>
              )
            })}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={sel} className="sbb-cartao" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}>
              <canvas
                className="sbb-chefe-mini"
                width={120}
                height={120}
                ref={(c) => {
                  if (!c) return
                  const g = c.getContext('2d')!
                  g.clearRect(0, 0, 120, 120)
                  desenharMonstro(g, 60, 106, { forma: chefeSel.forma, cor: chefeSel.cor, cor2: chefeSel.cor2, olhos: 1, tam: 1.75, coroa: true }, { dir: 'esq', passo: 0, mov: false, t: 1 }, 1.25)
                }}
              />
              <div>
                <small>
                  FASE {sel + 1} · {ICONES[sel]} {tema.nome}
                </small>
                <h3>Chefe: {chefeSel.nome}</h3>
                <p>
                  {liberada ? (prog.melhores[sel] ? `Recorde: ${prog.melhores[sel].toLocaleString('pt-BR')} pts` : sel < prog.fase ? 'Concluída' : 'Nova fase!') : `🔒 Conclua a fase ${sel} para liberar`}
                  {' · '}❤️ sangue do chefe: {[50, 75, 100, 125, 150, 175, 200, 225, 250, 300][sel]}
                </p>
              </div>
              <div className="sbb-cartao-acoes">
                <button className="btn primary big" disabled={!liberada} onClick={() => jogar(sel)}>
                  ▶ Jogar <kbd>A</kbd>
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
          <footer className="sbb-rodape">
            <span className="sbb-itens-linha">
              ⭐ {qtdItem(j, 'estrela')} · ❤️ {qtdItem(j, 'cura')} · ⏭️ {qtdItem(j, 'troca')} · 🔫 {armaQtd}
              {armaEquipada ? ' (equipada)' : ''} · 📚 {salvoLivros}/100
            </span>
            <button className="btn sm" onClick={() => abrirMenu('itens')}>
              🎒 Itens <kbd>Tab</kbd>
            </button>
            <button className="btn sm" onClick={() => abrirMenu('sbb')}>
              🏆 Ranking <kbd>Y</kbd>
            </button>
            <button className="btn sm" onClick={sair}>
              🏠 Hall <kbd>B</kbd>
            </button>
          </footer>
        </div>
      )}

      {tela !== 'mapa' && fase && (
        <>
          <canvas ref={canvas} className="sbb-canvas" />
          {/* painel da fase */}
          <div className="sbb-hud">
            <div className="sbb-hud-vida">
              <span className="sbb-coracao">❤️</span>
              <div className={'sbb-barra' + (vida <= 30 ? ' baixa' : '')}>
                <motion.i initial={false} animate={{ width: `${vida}%` }} transition={{ type: 'spring', stiffness: 180, damping: 20 }} />
                <b>
                  {vida}/{VIDA_JOGADOR}
                </b>
              </div>
            </div>
            <div className="sbb-hud-numeros">
              <motion.span key={livros} initial={{ scale: 1.4 }} animate={{ scale: 1 }}>
                📚 {livros} <small>({(salvoLivros + livrosRef.current) % 100}/100)</small>
              </motion.span>
              <span>🏅 {pontos.toLocaleString('pt-BR')}</span>
              <span>⏱ {Math.floor(hud.tempo / 60)}:{String(hud.tempo % 60).padStart(2, '0')}</span>
            </div>
            <div className="sbb-hud-fase">
              {ICONES[faseN]} Fase {faseN + 1} · {fase.tema.nome} · <b style={{ color: mc.cor }}>{mc.curto}</b>
              <div className="sbb-progresso">
                <i style={{ left: `${hud.prog * 100}%` }} />
                <span>🏁</span>
              </div>
            </div>
          </div>
          <div className="sbb-hud-itens">
            <button onClick={curar} title="Usar kit de cura (+40) · tecla 1" className={qtdItem(j, 'cura') ? '' : 'zero'}>
              ❤️<b>{qtdItem(j, 'cura')}</b>
            </button>
            <button
              onClick={() => {
                const m = motor.current
                if (!m) return
                if (m.mirando) m.atirar()
                else if (!m.mirar()) avisar('🔫 Equipe a arma no caderno (aba Itens) para mirar.')
              }}
              title="Arma: mirar e atirar · tecla F"
              className={(armaEquipada ? 'equipada' : armaQtd ? '' : 'zero') + (hud.mirando ? ' mirando' : '')}
            >
              🔫<b>{hud.mirando ? 'FOGO!' : armaQtd}</b>
            </button>
            <span title="Troca de questão (use na batalha)">
              ⏭️<b>{qtdItem(j, 'troca')}</b>
            </span>
            <span title="Estrelas coringa">
              ⭐<b>{qtdItem(j, 'estrela')}</b>
            </span>
            <button onClick={() => (setSelPausa(0), setPausa(true))} title="Pausa (Esc)" className="sbb-pausa">
              <b>II</b>
            </button>
          </div>
          <AnimatePresence>
            {chefe && tela === 'jogando' && (
              <motion.div className="sbb-chefe" initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -60, opacity: 0 }}>
                <b>👑 {chefe.nome}</b>
                <div className="sbb-barra chefe">
                  <motion.i initial={false} animate={{ width: `${(chefe.vida / chefe.max) * 100}%` }} />
                  <span>
                    {chefe.vida}/{chefe.max}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {hud.mirando && <div className="sbb-mira-dica">🎯 Mire com ↑ ↓ · atire com F ou A · Esc cancela</div>}
          <AnimatePresence>
            {banner && tela === 'jogando' && (
              <motion.div className="sbb-banner" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.6, opacity: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }}>
                <small>{mc.nome}</small>
                <b>FASE {faseN + 1}</b>
                <span>
                  {ICONES[faseN]} {fase.tema.nome}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {aviso && (
              <motion.div key={aviso} className="sbb-aviso" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }}>
                {aviso}
              </motion.div>
            )}
          </AnimatePresence>
          {TOQUE && tela === 'jogando' && !batalha && !pausa && (
            <>
              <Joystick entrada={entrada} />
              <div className="sbb-toque">
                <button
                  className="sbb-pulo"
                  onPointerDown={(e) => {
                    e.preventDefault()
                    if (motor.current?.mirando) return void motor.current.atirar()
                    entrada.seguraToque.add('acao')
                  }}
                  onPointerUp={() => entrada.seguraToque.delete('acao')}
                  onPointerCancel={() => entrada.seguraToque.delete('acao')}
                  onPointerLeave={() => entrada.seguraToque.delete('acao')}
                >
                  A<small>{hud.mirando ? 'atirar' : 'pular'}</small>
                </button>
              </div>
            </>
          )}

          {/* pausa */}
          <AnimatePresence>
            {pausa && tela === 'jogando' && (
              <motion.div className="sbb-modal-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <motion.div className="sbb-modal" initial={{ scale: 0.7, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 18 }}>
                  <h2>☕ Pausa</h2>
                  <p>
                    Fase {faseN + 1} · {fase.tema.nome} · ❤️ {vida} · 📚 {livros}
                  </p>
                  <div className="sbb-lista">
                    {opcoesPausa.map((o, k) => (
                      <button key={o.rotulo} className={k === selPausa ? 'sel' : ''} onMouseEnter={() => setSelPausa(k)} onClick={o.acao}>
                        {o.rotulo}
                      </button>
                    ))}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* fase concluída */}
          <AnimatePresence>
            {tela === 'resultado' && resultado && (
              <motion.div className="sbb-modal-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <motion.div className="sbb-modal festa" initial={{ scale: 0.5, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 13 }}>
                  <h2>🏁 Fase {resultado.fase + 1} concluída!</h2>
                  {resultado.recorde && <p className="sbb-recorde">🏆 Novo recorde!</p>}
                  <table className="sbb-tabela">
                    <tbody>
                      <tr>
                        <td>Livros, inimigos, bandeira e acertos</td>
                        <td>{resultado.pontosMapa.toLocaleString('pt-BR')}</td>
                      </tr>
                      <tr>
                        <td>Bônus de tempo</td>
                        <td>{resultado.bonusTempo.toLocaleString('pt-BR')}</td>
                      </tr>
                      <tr>
                        <td>Bônus de sangue (❤️ {Math.round(resultado.bonusVida / 10)})</td>
                        <td>{resultado.bonusVida.toLocaleString('pt-BR')}</td>
                      </tr>
                      <tr>
                        <td>Fase concluída</td>
                        <td>{resultado.conclusao.toLocaleString('pt-BR')}</td>
                      </tr>
                      <tr className="total">
                        <td>Total</td>
                        <td>{resultado.total.toLocaleString('pt-BR')}</td>
                      </tr>
                    </tbody>
                  </table>
                  <p>
                    📚 {resultado.livros} livros · ⚔️ {resultado.inimigos} inimigos derrotados{resultado.topo ? ' · 🚩 topo da bandeira (+1 ⏭️ troca)' : ''}
                  </p>
                  <p className="sbb-salvo">✔ Progresso salvo na sua conta.</p>
                  <div className="sbb-modal-acoes">
                    <button className="btn" onClick={irMapa}>
                      🗺️ Mapa <kbd>B</kbd>
                    </button>
                    {resultado.fase + 1 < FASES ? (
                      <button className="btn primary" onClick={() => jogar(resultado.fase + 1)}>
                        ▶ Fase {resultado.fase + 2} <kbd>A</kbd>
                      </button>
                    ) : (
                      <button className="btn primary" onClick={irMapa}>
                        🎉 Mundo concluído! <kbd>A</kbd>
                      </button>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* sem sangue */}
          <AnimatePresence>
            {tela === 'gameover' && (
              <motion.div className="sbb-modal-fundo escuro" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <motion.div className="sbb-modal" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 14 }}>
                  <h2 className="sbb-gameover">SEM SANGUE!</h2>
                  <p>Os livros que você pegou ficaram guardados. Leia as explicações das batalhas e tente de novo!</p>
                  <div className="sbb-modal-acoes">
                    <button className="btn" onClick={irMapa}>
                      🗺️ Mapa <kbd>B</kbd>
                    </button>
                    <button className="btn primary" onClick={() => jogar(faseN)}>
                      🔁 Tentar de novo <kbd>A</kbd>
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {batalha && <Batalha key={'sbb-bt' + batalha.inimigo.id} controle={batalha.controle} entrada={entrada} som={som} aoTerminar={aoTerminar} aoFechar={fecharBatalha} />}
    </div>
  )
}

// posição (%) de cada fase na trilha do mapa
const POS_TRILHA: [number, number][] = [
  [4, 70],
  [14, 30],
  [24, 50],
  [33, 82],
  [44, 58],
  [55, 22],
  [65, 44],
  [74, 80],
  [85, 62],
  [95, 28]
]
