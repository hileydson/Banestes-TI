// Jogo do Banestes: tela inicial, mapa (Hall, Biblioteca, salas, Arena), painel do jogador,
// diálogos, batalhas contra bots/guardiões/usuários e o menu caderno. Tela cheia, com toque,
// teclado e controle. Tudo o que for respondido aqui é gravado como nos testes do site.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useIsPresent } from 'motion/react'
import { useSession } from '../lib/session'
import { rostoDe } from '../lib/rostos'
import { AREA_BY_ID } from '../lib/materias'
import { getQuestion } from '../lib/questions'
import { CARGOS, materiaDoCargo, type CargoId, type MateriaCargo } from '../lib/cargos'
import { blocos, loadEstudo, type Assunto } from '../lib/estudo'
import { BlocoView } from '../components/BlocoEstudo'
import { liberarPaisagem } from '../lib/lockScreen'
import type { Attempt, Profile } from '../lib/types'
import { Entrada } from './entrada'
import { Som } from './som'
import { Cena, type Alvo } from './cena'
import { criarMundo, definirPodio, nomeGuardiao, T, type NpcDef, type Porta, type Sala } from './mundo'
import { corDoUid, nivelDe, posicaoNoRanking, progressoNivel, topoDoRanking } from './nivel'
import { imagem, type Visual } from './personagem'
import { botGenerico, botPorId, botsDoPerfil, gerarBot, type BotDef, paraBatalha, poolMateria, questaoDaMateria, questoesArena, questoesDoTema, sortear, temaDoBot } from './bots'
import { abrirBanco, Rede, type Convite, type InfoJogador, type Presenca } from './rede'
import { BatalhaBot } from './batalha/bot'
import { BatalhaPvp } from './batalha/pvp'
import Batalha from './batalha/Batalha'
import type { ControleBatalha, EstadoBatalha, Lutador } from './batalha/tipos'
import MenuCaderno, { type Aba } from './MenuCaderno'
import { Dialogo, Escolhas, Joystick, type Opcao } from './ui'
import SuperBanestes, { FASES, progressoSbb, type ApiSbb } from './sbb/SuperBanestes'
import './jogo.css'

type Modal =
  | { tipo: 'dialogo'; nome: string; falas: string[]; opcoes?: Opcao[] }
  | { tipo: 'escolha'; titulo: string; texto?: string; opcoes: Opcao[]; inicial?: number }
  | { tipo: 'leitura'; assunto: Assunto; voltar?(): void }
  | { tipo: 'aguardando'; alvo: string; id: string; alvoUid: string; ate: number }
  | { tipo: 'convite'; c: Convite; ate: number }

interface BatalhaAtiva {
  controle: ControleBatalha
  contra: string
  guardiao?: string
}

const TOQUE = typeof window !== 'undefined' && ('ontouchstart' in window || window.matchMedia?.('(pointer: coarse)').matches)

const visualDe = (uid: string, nick: string): Visual => {
  const src = rostoDe(uid.split('~')[0])
  return { rosto: src ? imagem(src) : null, inicial: nick[0] ?? '?', cor: corDoUid(uid.split('~')[0]) }
}

function lerUmaVez<T>(banco: Rede['banco'], path: string, ms = 6000): Promise<T | null> {
  return new Promise((res) => {
    let off = () => {}
    const t = window.setTimeout(() => {
      off()
      res(null)
    }, ms)
    off = banco.ouvir(path, (v) => {
      if (v == null) return
      clearTimeout(t)
      setTimeout(() => off(), 0)
      res(v as T)
    })
  })
}

export default function Jogo() {
  const sessao = useSession()
  const { profile, user, backend, cargo, questions } = sessao
  const sessaoRef = useRef(sessao)
  sessaoRef.current = sessao
  const navigate = useNavigate()

  const entrada = useMemo(() => new Entrada(), [])
  const som = useMemo(() => new Som(), [])
  const [tela, setTela] = useState<'titulo' | 'jogo'>('titulo')
  const canvas = useRef<HTMLCanvasElement>(null)
  const cena = useRef<Cena | null>(null)
  const rede = useRef<Rede | null>(null)
  const mundo = useMemo(() => criarMundo(cargo), [cargo])
  const [sala, setSala] = useState<Sala>(() => mundo.get('hall')!)
  const salaRef = useRef(sala)
  salaRef.current = sala
  const [alvo, setAlvo] = useState<Alvo | null>(null)
  const [modal, setModal] = useState<Modal | null>(null)
  const [menu, setMenu] = useState<Aba | null>(null)
  const [batalha, setBatalha] = useState<BatalhaAtiva | null>(null)
  const [entradaBatalha, setEntradaBatalha] = useState(false)
  const [voltaDaBatalha, setVoltaDaBatalha] = useState(0) // íris abrindo o mapa depois da batalha
  const [transicao, setTransicao] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [nomeSala, setNomeSala] = useState<string | null>(null)
  const [online, setOnline] = useState<Presenca[]>([])
  const [statusRede, setStatusRede] = useState<'conectando' | 'ok' | 'indisponivel'>('conectando')
  const [perfis, setPerfis] = useState<Profile[]>([])
  const [mudo, setMudo] = useState(som.mudo)
  const [telaCheia, setTelaCheia] = useState(!!document.fullscreenElement)
  const [sairAberto, setSairAberto] = useState(false)
  const [sbb, setSbb] = useState<MateriaCargo | null>(null) // Super Banestes Bros aberto (matéria escolhida)
  const sbbApi = useRef<ApiSbb | null>(null)
  const ocupado = useRef(false)
  ocupado.current = !!(modal || menu || batalha || sairAberto || transicao || entradaBatalha || sbb)
  // Cada janela aberta ganha uma chave nova: se a mesma janela reabrir durante a animação de saída,
  // o React monta outra (a que estava saindo já soltou os controles e ficaria travada na tela).
  const modalSeq = useRef(0)
  const chaveModal = useMemo(() => (modal ? ++modalSeq.current : 0), [modal])
  // Depois de fechar uma janela, um instante sem reabrir: apertar A várias vezes não prende na conversa
  const menuSeq = useRef(0)
  const menuAberto = !!menu
  const chaveMenu = useMemo(() => (menuAberto ? ++menuSeq.current : 0), [menuAberto])
  const fechouEm = useRef(0)
  const algoAberto = !!(modal || menu || sairAberto)
  useEffect(() => {
    if (!algoAberto) fechouEm.current = performance.now()
  }, [algoAberto])

  const meuNivel = nivelDe(profile?.pontos ?? 0)
  const local = backend?.mode === 'local'
  // no modo local, cada aba é um jogador diferente (para testar o multiplayer com duas abas)
  const abaLocal = useMemo(() => Math.random().toString(36).slice(2, 5), [])
  const meuUid = user ? (local ? `${user.uid}~${abaLocal}` : user.uid) : ''
  const meuNick = profile ? (local ? `${profile.nickname} (${abaLocal})` : profile.nickname) : ''
  const meuVisual = useMemo(() => (user && profile ? visualDe(user.uid, profile.nickname) : { inicial: '?', cor: '#60a5fa' }), [user, profile])
  const posicao = profile && perfis.length ? posicaoNoRanking(profile, perfis) : null
  const nomesSalas = useMemo(() => ({ ...Object.fromEntries([...mundo.values()].map((s) => [s.id, s.nome])), sbb: '🕹️ Super Banestes Bros' }), [mundo])

  const avisar = useCallback((s: string) => {
    setAviso(s)
    window.setTimeout(() => setAviso((a) => (a === s ? null : a)), 3200)
  }, [])

  /* ---------------- ranking (posição e batalhas) ---------------- */
  useEffect(() => {
    if (!backend) return
    const carregar = () =>
      Promise.all([backend.listProfiles(), backend.listInativos().catch((): string[] => [])])
        .then(([l, ina]) => setPerfis(l.filter((p) => !ina.includes(p.uid))))
        .catch(() => {})
    carregar()
    const id = window.setInterval(carregar, 60_000)
    return () => clearInterval(id)
  }, [backend])

  // pódio do hall: os 3 primeiros do ranking (o próprio perfil vem da sessão, mais atualizado)
  useEffect(() => {
    const todos = profile ? perfis.map((p) => (p.uid === profile.uid ? profile : p)) : perfis
    definirPodio(
      topoDoRanking(todos, 3).map((p) => {
        const v = visualDe(p.uid, p.nickname)
        return { nick: p.nickname, pontos: p.pontos, rosto: v.rosto ?? null, inicial: v.inicial, cor: v.cor }
      })
    )
  }, [perfis, profile])

  /* ---------------- limpeza geral ---------------- */
  useEffect(() => {
    const fs = () => setTelaCheia(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', fs)
    entrada.ligar()
    entrada.aoMudarControle = (c) => c && avisar('🎮 Controle conectado')
    liberarPaisagem(true)
    document.documentElement.classList.add('modo-jogo')
    return () => {
      document.removeEventListener('fullscreenchange', fs)
      entrada.desligar()
      som.parar()
      liberarPaisagem(false)
      document.documentElement.classList.remove('modo-jogo')
    }
  }, [entrada, som, avisar])

  /* ---------------- sair do jogo ---------------- */
  const sair = useCallback(async () => {
    try {
      await rede.current?.sair()
    } catch {
      /* ignora */
    }
    rede.current = null
    som.parar()
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
    navigate('/')
  }, [navigate, som])

  /* ---------------- tela inicial ---------------- */
  const jogar = useCallback(() => {
    som.iniciar()
    som.sfx('confirma')
    const el = document.documentElement
    // em tela cheia o aparelho pode girar à vontade (o jogo funciona deitado e em pé)
    if (el.requestFullscreen && !document.fullscreenElement)
      el.requestFullscreen({ navigationUI: 'hide' })
        .then(() => liberarPaisagem(true))
        .catch(() => {})
    setTela('jogo')
  }, [som])

  useEffect(() => {
    if (tela !== 'titulo') return
    return entrada.empilhar((b) => {
      if (b === 'acao') jogar()
      else if (b === 'voltar') sair()
      return true
    })
  }, [tela, entrada, jogar, sair])

  /* ---------------- trocar de sala ---------------- */
  const npcsDaSala = useCallback(
    (s: Sala): NpcDef[] => {
      if (s.id !== 'arena') return []
      // bots da Arena em lugares livres
      const livres: { x: number; y: number }[] = []
      for (let j = 3; j < s.h - 3; j++) for (let i = 2; i < s.w - 2; i++) if (!s.solido[j * s.w + i] && !s.solido[j * s.w + i + 1]) livres.push({ x: (i + 0.5) * T, y: (j + 0.8) * T })
      // a cada visita a turma muda: alguns bots fixos de matéria, 2 genéricos e vários gerados na hora
      // (gente com nome sorteado ou monstrinhos). Depois de cada batalha, chegam outros (ver renovarArena)
      const embaralhar = <T,>(l: T[]) => [...l].sort(() => Math.random() - 0.5)
      const doPerfil = botsDoPerfil(cargo)
      const escolhidos = [...embaralhar(doPerfil.filter((b) => !botGenerico(b))).slice(0, 6), ...embaralhar(doPerfil.filter(botGenerico)).slice(0, 2), ...Array.from({ length: 7 }, () => gerarBot(cargo))]
      return escolhidos.map((b) => npcDoBot(b, livres.splice(Math.floor(Math.random() * livres.length), 1)[0]))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [meuNivel, cargo]
  )
  const npcDoBot = (b: BotDef, p: { x: number; y: number }): NpcDef => {
    const tema = temaDoBot(b, cargo)
    return {
      id: 'bot-' + b.id,
      nome: b.nome,
      titulo: tema ? tema.rotulo : '🎲 Misto',
      x: p.x,
      y: p.y,
      dir: 'baixo',
      visual: b.visual,
      acao: { tipo: 'bot', botId: b.id },
      vagar: true,
      nivel: b.nivel(meuNivel),
      rotulo: 'Batalhar'
    }
  }
  /** Depois de batalhar com um bot: ele vai embora e chegam outros (às vezes mais de um troca) */
  const ultimoBot = useRef<string | null>(null)
  const renovarArena = () => {
    const c = cena.current
    const s = salaRef.current
    const id = ultimoBot.current
    ultimoBot.current = null
    if (!c || !id || s.id !== 'arena') return
    const livres: { x: number; y: number }[] = []
    for (let j = 3; j < s.h - 3; j++) for (let i = 2; i < s.w - 2; i++) if (!s.solido[j * s.w + i] && !s.solido[j * s.w + i + 1]) livres.push({ x: (i + 0.5) * T, y: (j + 0.8) * T })
    const lugar = () => livres[Math.floor(Math.random() * livres.length)]
    const trocar = (npcId: string) => {
      const novo = Math.random() < 0.8 ? gerarBot(cargo) : (() => {
        const atuais = new Set(c.idsNpcs())
        const fixos = botsDoPerfil(cargo).filter((b) => !atuais.has('bot-' + b.id))
        return fixos.length ? fixos[Math.floor(Math.random() * fixos.length)] : gerarBot(cargo)
      })()
      c.trocarNpc(npcId, npcDoBot(novo, lugar()))
    }
    window.setTimeout(() => {
      trocar('bot-' + id)
      som.sfx('porta')
      // mais um ou dois da turma vão embora e chegam outros
      const outros = c.idsNpcs().filter((n) => n.startsWith('bot-') && n !== 'bot-' + id)
      const extra = 1 + Math.floor(Math.random() * 2)
      for (let k = 0; k < extra && outros.length; k++) {
        const n = outros.splice(Math.floor(Math.random() * outros.length), 1)[0]
        window.setTimeout(() => trocar(n), 900 + k * 1100)
      }
    }, 700)
  }

  const irPara = useCallback(
    (s: Sala, pos: { x: number; y: number }) => {
      const c = cena.current
      if (!c) return
      c.entrar(s, pos, npcsDaSala(s))
      setSala(s)
      som.tocar(s.musica)
      rede.current?.trocarSala(s.id, pos.x, pos.y)
      setNomeSala(s.nome)
      window.setTimeout(() => setNomeSala((n) => (n === s.nome ? null : n)), 2600)
    },
    [npcsDaSala, som]
  )

  const aoPorta = useCallback(
    (p: Porta) => {
      if (p.para === 'saida') {
        setSairAberto(true)
        return
      }
      if (p.para === 'sbb') {
        cena.current?.cancelarPorta()
        escolherMundoRef.current()
        return
      }
      const destino = mundo.get(p.para)
      if (!destino) return cena.current?.cancelarPorta()
      som.sfx('porta')
      setTransicao(true)
      window.setTimeout(() => {
        irPara(destino, { x: p.chegada.x * T, y: p.chegada.y * T + T / 2 })
        window.setTimeout(() => setTransicao(false), 120)
      }, 380)
    },
    [mundo, irPara, som]
  )

  /* ---------------- iniciar o mapa ---------------- */
  useEffect(() => {
    if (tela !== 'jogo' || !canvas.current || !profile) return
    const c = new Cena(canvas.current, entrada, meuVisual, meuNick, meuNivel)
    cena.current = c
    // só no computador de desenvolvimento: acesso ao jogo pelo console, para testes
    if (import.meta.env.DEV) (window as unknown as { __jogo: unknown }).__jogo = { cena: c, entrada }
    c.aoAlvo = setAlvo
    const hall = mundo.get('hall')!
    c.entrar(hall, { x: hall.spawn.x * T, y: hall.spawn.y * T + T / 2 })
    som.tocar('hall')
    setNomeSala(hall.nome)
    window.setTimeout(() => setNomeSala(null), 2600)
    return () => {
      c.destruir()
      cena.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tela])

  // mantém callbacks e dados da cena atualizados
  useEffect(() => {
    const c = cena.current
    if (!c) return
    c.aoPorta = aoPorta
    c.aoMover = (x, y, dir, mov) => rede.current?.mover(x, y, dir, mov)
    c.meuNivel = meuNivel
    c.meuNome = meuNick
    c.meuVisual = meuVisual
    c.pausado = !!(modal || menu || batalha || sairAberto || entradaBatalha || sbb)
  })

  /* ---------------- tempo real ---------------- */
  useEffect(() => {
    if (tela !== 'jogo' || !profile || !user || !backend) return
    let cancelado = false
    let offs: (() => void)[] = []
    abrirBanco(backend.mode === 'local' ? 'local' : 'firebase')
      .then(async (banco) => {
        if (cancelado) return banco.destruir()
        const r = new Rede(banco, { uid: meuUid, nick: meuNick, nivel: meuNivel, pontos: profile.pontos, cor: corDoUid(user.uid), cargo: cargo.id })
        rede.current = r
        const c = cena.current
        await r.entrar(salaRef.current.id, c?.eu.x ?? 0, c?.eu.y ?? 0)
        if (cancelado) return r.sair()
        setStatusRede('ok')
        offs.push(
          r.ouvirOnline((lista) => {
            setOnline(lista)
            const cn = cena.current
            if (!cn) return
            const aqui = new Set<string>()
            for (const p of lista) {
              if (p.sala !== salaRef.current.id) continue
              aqui.add(p.uid)
              cn.atualizarOutro({ uid: p.uid, nick: p.nick, nivel: p.nivel, visual: visualDe(p.uid, p.nick), x: p.x, y: p.y, tx: p.x, ty: p.y, dir: p.dir, mov: p.mov, emBatalha: p.bat })
            }
            for (const uid of [...cn.outros.keys()]) if (!aqui.has(uid)) cn.removerOutro(uid)
          })
        )
        offs.push(
          r.ouvirConvites((cv) => {
            if (!cv) return setModal((m) => (m?.tipo === 'convite' ? null : m))
            // ocupado (batalha, menu, outro convite): recusa sozinho
            if (ocupado.current) {
              r.responderConvite(cv, false, infoMinha()).catch(() => {})
              return
            }
            som.sfx('convite')
            setModal({ tipo: 'convite', c: cv, ate: Date.now() + 15_000 })
          })
        )
      })
      .catch(() => !cancelado && setStatusRede('indisponivel'))
    return () => {
      cancelado = true
      offs.forEach((f) => f())
      offs = []
      rede.current?.sair().catch(() => {})
      rede.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tela, backend, user?.uid])

  // ao mudar de sala, os jogadores das outras salas somem do mapa
  useEffect(() => {
    const cn = cena.current
    if (!cn) return
    for (const uid of [...cn.outros.keys()]) if (!online.some((p) => p.uid === uid && p.sala === sala.id)) cn.removerOutro(uid)
    for (const p of online)
      if (p.sala === sala.id) cn.atualizarOutro({ uid: p.uid, nick: p.nick, nivel: p.nivel, visual: visualDe(p.uid, p.nick), x: p.x, y: p.y, tx: p.x, ty: p.y, dir: p.dir, mov: p.mov, emBatalha: p.bat })
  }, [sala, online])

  useEffect(() => {
    if (profile) rede.current?.atualizarNivel(meuNivel, profile.pontos)
  }, [meuNivel, profile])

  const minhasEstrelas = profile?.jogo?.estrelas ?? 0
  const infoMinha = (): InfoJogador => ({ nick: meuNick, nivel: meuNivel, cor: corDoUid(user?.uid ?? ''), cargo: cargo.id, estrelas: sessaoRef.current.profile?.jogo?.estrelas ?? 0 })

  /* ---------------- batalhas ---------------- */
  const eu: Lutador = { nome: meuNick, nivel: meuNivel, visual: meuVisual }

  const comecarBatalha = useCallback(
    (b: BatalhaAtiva) => {
      setModal(null)
      setMenu(null)
      setEntradaBatalha(true)
      som.sfx('whoosh')
      rede.current?.emBatalha(true)
      window.setTimeout(() => {
        setBatalha(b)
        setEntradaBatalha(false)
      }, 900)
    },
    [som]
  )

  const aoTerminar = useCallback(
    async (e: EstadoBatalha): Promise<string | null> => {
      const b = batalhaRef.current
      if (!b) return null
      const respostas = b.controle.respostasMinhas()
      const venceu = e.vencedor === 'eu' ? true : e.vencedor === 'op' ? false : null
      const batalhaInfo: NonNullable<Attempt['batalha']> = { contra: b.contra, pvp: b.controle.modo === 'pvp', venceu }
      if (b.guardiao && venceu) batalhaInfo.guardiao = b.guardiao
      // estrela coringa: +1 por vitória contra outro usuário (menos W.O., quando o outro só caiu)
      const ganhou = batalhaInfo.pvp && venceu === true && e.motivo !== 'wo'
      const usadas = b.controle.estrelasUsadas()
      if (ganhou) batalhaInfo.estrelaGanha = true
      if (usadas) batalhaInfo.estrelasUsadas = usadas
      try {
        await sessaoRef.current.record('jogo', respostas, { batalha: batalhaInfo })
      } catch {
        return 'Não foi possível gravar agora (sem conexão?).'
      }
      const ac = respostas.filter((r) => r.marcada !== undefined && getQuestion(r.id)?.c === r.marcada).length
      const er = respostas.length - ac
      const estrela = ganhou ? ' ⭐ Você ganhou uma estrela coringa!' : ''
      if (!respostas.length) return 'Você não respondeu nenhuma questão nesta batalha.' + estrela
      return `Registrado no ranking: ${ac} acerto${ac === 1 ? '' : 's'} (+${ac} ponto${ac === 1 ? '' : 's'}) e ${er} erro${er === 1 ? '' : 's'}.${estrela}`
    },
    []
  )
  const batalhaRef = useRef(batalha)
  batalhaRef.current = batalha

  const renovarRef = useRef(() => {})
  const fecharBatalha = useCallback(() => {
    batalhaRef.current?.controle.destruir()
    setBatalha(null)
    setVoltaDaBatalha((n) => n + 1)
    rede.current?.emBatalha(false)
    som.tocar(salaRef.current.musica)
    renovarRef.current()
  }, [som])

  renovarRef.current = renovarArena
  const batalharBot = (botId: string) => {
    const b = botPorId(botId)
    if (!b) return
    ultimoBot.current = botId
    const acertadas = new Set(sessaoRef.current.progress.correct)
    const tema = temaDoBot(b, cargo)
    if (tema) {
      // bot de matéria: as 3 questões são da matéria dele, sem sorteio
      const t = questoesDoTema(questions, cargo, b, acertadas)
      if (!t || t.qs.length < 3) return avisar('Sem questões suficientes dessa matéria.')
      const op: Lutador = { nome: b.nome, nivel: b.nivel(meuNivel), visual: b.visual, titulo: t.rotulo }
      return comecarBatalha({ controle: new BatalhaBot(eu, op, t.qs, [t.rotulo], { fixa: true }), contra: b.nome })
    }
    const qs = questoesArena(questions, cargo, acertadas)
    if (qs.length < 3) return avisar('Sem questões suficientes no banco.')
    const op: Lutador = { nome: b.nome, nivel: b.nivel(meuNivel), visual: b.visual }
    const materias = cargo.materias.map((m) => m.curto)
    comecarBatalha({
      controle: new BatalhaBot(eu, op, qs, materias, {
        estrelas: sessaoRef.current.profile?.jogo?.estrelas ?? 0,
        materiasEstrela: materias,
        trocar: (curto, excluir) => questaoDaMateria(questions, cargo, curto, acertadas, excluir)
      }),
      contra: b.nome
    })
  }

  const batalharGuardiao = (materia: string, area?: string) => {
    const mc = materiaDoCargo(cargo, materia)
    if (!mc) return
    const pool = poolMateria(questions, mc, area)
    const qs = sortear(pool, 3, new Set(sessaoRef.current.progress.correct)).map((q) => paraBatalha(q, cargo))
    if (qs.length < 3) return avisar('Este caminho ainda tem poucas questões.')
    const npc = salaRef.current.npcs.find((n) => n.id === 'guardiao')
    const nomeArea = area ? AREA_BY_ID[area]?.nome ?? area : undefined
    const op: Lutador = { nome: nomeGuardiao(mc.id), titulo: 'Guardião', nivel: meuNivel + 2, visual: npc?.visual ?? { inicial: 'G', cor: mc.cor, bot: true } }
    if (nomeArea) qs.forEach((q) => (q.materia = nomeArea))
    comecarBatalha({ controle: new BatalhaBot(eu, op, qs, nomeArea ? [nomeArea] : [mc.curto], { fixa: true }), contra: op.nome, guardiao: area ? `${mc.id}:${area}` : mc.id })
  }

  const iniciarPvp = async (id: string, host: boolean, opUid: string) => {
    const r = rede.current
    if (!r) return
    const no = await lerUmaVez<{ jog?: Record<string, InfoJogador> }>(r.banco, `jogo/batalhas/${id}`)
    const info = no?.jog?.[opUid]
    if (!info) return avisar('Não foi possível iniciar a batalha.')
    const op: Lutador = { nome: info.nick, nivel: info.nivel, visual: visualDe(opUid, info.nick) }
    const cargoOp = CARGOS[(info.cargo as CargoId) ?? 'TI'] ?? cargo
    const controle = new BatalhaPvp(r.banco, id, meuUid, opUid, eu, op, host, questions, host ? { host: cargo, outro: cargoOp } : { host: cargoOp, outro: cargo })
    comecarBatalha({ controle, contra: info.nick })
  }

  const desafiar = (uid: string) => {
    const r = rede.current
    const p = online.find((o) => o.uid === uid)
    if (!r || !p) return avisar('Essa pessoa saiu do jogo.')
    if (p.bat) return avisar(`${p.nick} está em batalha agora.`)
    setModal({
      tipo: 'escolha',
      titulo: `Desafiar ${p.nick} (Nv ${p.nivel})?`,
      texto: 'As questões serão sorteadas entre as matérias que vocês dois têm em comum. Quem responder primeiro vale!',
      opcoes: [
        {
          rotulo: '⚔️ Desafiar',
          acao: async () => {
            try {
              const id = await r.desafiar(p, infoMinha())
              setModal({ tipo: 'aguardando', alvo: p.nick, id, alvoUid: p.uid, ate: Date.now() + 20_000 })
            } catch {
              setModal(null)
              avisar('Não foi possível enviar o desafio.')
            }
          }
        },
        { rotulo: 'Agora não', acao: () => setModal(null) }
      ]
    })
  }

  // esperando a resposta do desafiado
  useEffect(() => {
    if (modal?.tipo !== 'aguardando') return
    const r = rede.current
    if (!r) return
    const { id, alvo, alvoUid, ate } = modal
    let feito = false
    const off = r.banco.ouvir(`jogo/batalhas/${id}/estado`, (estado) => {
      if (feito) return
      if (estado === 'aceita') {
        feito = true
        iniciarPvp(id, true, alvoUid)
      } else if (estado === 'recusada') {
        feito = true
        setModal(null)
        avisar(`${alvo} recusou o desafio.`)
      }
    })
    const t = window.setTimeout(() => {
      if (feito) return
      feito = true
      r.cancelarDesafio(id, alvoUid)
      setModal(null)
      avisar(`${alvo} não respondeu.`)
    }, ate - Date.now())
    return () => {
      off()
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal])

  // convite recebido: expira sozinho
  useEffect(() => {
    if (modal?.tipo !== 'convite') return
    const t = window.setTimeout(() => {
      rede.current?.responderConvite(modal.c, false, infoMinha()).catch(() => {})
      setModal(null)
    }, modal.ate - Date.now())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal])

  /* ---------------- Super Banestes Bros ---------------- */
  const entrarSbb = (mc: MateriaCargo) => {
    setModal(null)
    som.sfx('porta')
    setTransicao(true)
    window.setTimeout(() => {
      setSbb(mc)
      const c = cena.current
      rede.current?.trocarSala('sbb', c?.eu.x ?? 0, c?.eu.y ?? 0)
      window.setTimeout(() => setTransicao(false), 120)
    }, 380)
  }
  const sairSbb = useCallback(() => {
    som.sfx('porta')
    setTransicao(true)
    window.setTimeout(() => {
      setSbb(null)
      setMenu(null)
      const c = cena.current
      som.tocar(salaRef.current.musica)
      rede.current?.trocarSala(salaRef.current.id, c?.eu.x ?? 0, c?.eu.y ?? 0)
      window.setTimeout(() => setTransicao(false), 120)
    }, 380)
  }, [som])
  const escolherMundo = () => {
    const jj = sessaoRef.current.profile?.jogo
    setModal({
      tipo: 'escolha',
      titulo: '🕹️ Super Banestes Bros',
      texto: 'Escolha a matéria do seu mundo: 10 fases de plataforma com inimigos dessa matéria (e alguns mistos) e um chefe no fim de cada fase. Encostou num inimigo, é batalha!',
      opcoes: [
        ...cargo.materias.map((mc) => {
          const p = progressoSbb(jj, mc.id)
          const pts = p.melhores.reduce((a, b) => a + (b || 0), 0)
          return {
            rotulo: `${p.fase >= FASES ? '🏆' : '🌍'} ${mc.nome}`,
            sub: `${p.fase}/${FASES} fases${pts ? ` · ${pts.toLocaleString('pt-BR')} pts` : ''}`,
            cor: mc.cor,
            feito: p.fase >= FASES,
            acao: () => entrarSbb(mc)
          }
        }),
        { rotulo: 'Agora não', acao: () => setModal(null) }
      ]
    })
  }
  const escolherMundoRef = useRef(escolherMundo)
  escolherMundoRef.current = escolherMundo

  /* ---------------- interações no mapa ---------------- */
  const interagir = (a: Alvo) => {
    som.sfx('confirma')
    if (a.tipo === 'jogador' && a.uid) return desafiar(a.uid)
    const acao = a.acao
    if (!acao) return
    switch (acao.tipo) {
      case 'falar':
        return setModal({ tipo: 'dialogo', nome: acao.nome, falas: acao.falas })
      case 'mural':
        return setMenu('ranking')
      case 'totem':
        return setMenu('controles')
      case 'saida':
        return setSairAberto(true)
      case 'caixa': {
        loadEstudo(cargo.id).then((as) => {
          const dicas = as.flatMap((x) => blocos(x.corpo).filter((b) => b.tipo === 'dica').map((b) => ({ x, texto: (b as { texto: string }).texto })))
          const d = dicas[Math.floor(Math.random() * dicas.length)]
          const mc = d && materiaDoCargo(cargo, d.x.materia)
          setModal({
            tipo: 'dialogo',
            nome: '🏧 Caixa do Saber · saque de conhecimento',
            falas: d ? [`${mc?.curto ?? ''} · ${d.x.titulo}`, d.texto.replace(/\*\*|`/g, '')] : ['Sem dicas por enquanto. Volte mais tarde!']
          })
        })
        return
      }
      case 'quadro': {
        const mc = materiaDoCargo(cargo, acao.materia)
        if (!mc) return
        const pool = poolMateria(questions, mc)
        const ok = new Set(sessaoRef.current.progress.correct)
        const acertadas = pool.filter((q) => ok.has(q.id)).length
        const g = profile?.jogo?.guardioes ?? {}
        const vit = Object.entries(g)
          .filter(([k]) => k === mc.id || k.startsWith(mc.id + ':'))
          .reduce((s, [, n]) => s + n, 0)
        return setModal({
          tipo: 'dialogo',
          nome: `📋 Quadro de ${mc.curto}`,
          falas: [
            `Você já acertou ${acertadas} de ${pool.length} questões de ${mc.nome} (${pool.length ? Math.round((acertadas / pool.length) * 100) : 0}%).`,
            vit ? `Você já venceu o guardião ${vit} vez${vit > 1 ? 'es' : ''}. 🏆` : `O guardião desta sala ainda não foi vencido por você. Que tal agora?`
          ]
        })
      }
      case 'mentor': {
        const mc = materiaDoCargo(cargo, acao.materia)
        if (!mc) return
        loadEstudo(cargo.id).then((as) => {
          const lista = as.filter((x) => x.materia === mc.id)
          // lista de resumos; ao fechar a leitura volta para ela, já com o ✓ do que foi entendido
          const abrir = (inicial = 0) => {
            const entendidos = sessaoRef.current.estudo.entendidos
            const feitos = lista.filter((x) => entendidos[x.id]).length
            setModal({
              tipo: 'escolha',
              titulo: `🎓 Prof. Sábio · ${mc.curto}`,
              texto: lista.length
                ? `${feitos} de ${lista.length} assuntos entendidos. Escolha um resumo para ler e, quando se sentir pronto, desafie o guardião da sala!`
                : 'Ainda não há resumos desta matéria.',
              inicial,
              opcoes: [
                ...lista.map((x, i) => ({
                  rotulo: `${entendidos[x.id] ? '✅' : '📖'} ${x.titulo}`,
                  sub: entendidos[x.id] ? `Entendido · ${x.grupo}` : x.grupo,
                  feito: !!entendidos[x.id],
                  acao: () => setModal({ tipo: 'leitura', assunto: x, voltar: () => abrir(i) })
                })),
                { rotulo: 'Fechar', acao: () => setModal(null) }
              ]
            })
          }
          abrir()
        })
        return
      }
      case 'guardiao': {
        const mc = materiaDoCargo(cargo, acao.materia)
        if (!mc) return
        const pool = poolMateria(questions, mc)
        const areas = [...new Set(pool.map((q) => q.area))]
        const g = profile?.jogo?.guardioes ?? {}
        const nome = nomeGuardiao(mc.id)
        if (areas.length > 1)
          return setModal({
            tipo: 'escolha',
            titulo: `${nome} · escolha o caminho`,
            texto: 'Treine um assunto específico ou enfrente o guardião com questões de toda a matéria.',
            opcoes: [
              { rotulo: `🌐 Toda a matéria (${mc.curto})`, sub: `${pool.length} questões${g[mc.id] ? ' · 🏆 vencido' : ''}`, cor: mc.cor, acao: () => batalharGuardiao(mc.id) },
              ...areas.map((ar) => ({
                rotulo: `🧭 ${AREA_BY_ID[ar]?.nome ?? ar}`,
                sub: `${pool.filter((q) => q.area === ar).length} questões${g[`${mc.id}:${ar}`] ? ' · 🏆 vencido' : ''}`,
                acao: () => batalharGuardiao(mc.id, ar)
              })),
              { rotulo: 'Voltar', acao: () => setModal(null) }
            ]
          })
        return setModal({
          tipo: 'dialogo',
          nome: `${nome} · Guardião`,
          falas: [`Então você quer passar por mim? São 3 questões de ${mc.nome}. Acerte 2 e o troféu é seu!`],
          opcoes: [
            { rotulo: '⚔️ Batalhar', cor: mc.cor, acao: () => batalharGuardiao(mc.id) },
            { rotulo: 'Ainda não', acao: () => setModal(null) }
          ]
        })
      }
      case 'bot': {
        const b = botPorId(acao.botId)
        if (!b) return
        const tema = temaDoBot(b, cargo)
        return setModal({
          tipo: 'dialogo',
          nome: `${b.nome} · ${tema ? tema.rotulo : 'Misto'} · Nv ${b.nivel(meuNivel)}`,
          falas: [
            b.provocacoes[Math.floor(Math.random() * b.provocacoes.length)] +
              (tema ? ` (Comigo são só questões de ${tema.rotulo}!)` : ' (Comigo cai qualquer matéria: tem sorteio a cada rodada.)')
          ],
          opcoes: [
            { rotulo: tema ? `⚔️ Batalhar (3 questões de ${tema.rotulo})` : '⚔️ Batalhar (3 questões, matéria sorteada)', acao: () => batalharBot(b.id) },
            { rotulo: 'Agora não', acao: () => setModal(null) }
          ]
        })
      }
    }
  }
  const interagirRef = useRef(interagir)
  interagirRef.current = interagir

  // camada base de controles: mapa
  useEffect(() => {
    if (tela !== 'jogo') return
    return entrada.empilhar((b) => {
      if (ocupado.current) return true
      if (performance.now() - fechouEm.current < 400) return true
      if (b === 'acao') {
        const a = cena.current?.alvo
        if (a) interagirRef.current(a)
      } else if (b === 'menu') {
        som.sfx('confirma')
        setMenu('perfil')
      } else if (b === 'voltar') setSairAberto(true)
      return true
    })
  }, [tela, entrada, som])

  // confirmação de saída: A sai, B volta
  useEffect(() => {
    if (!sairAberto) return
    return entrada.empilhar((b) => {
      if (b === 'acao') sair()
      else if (b === 'voltar' || b === 'menu') {
        setSairAberto(false)
        cena.current?.cancelarPorta()
      }
      return true
    })
  }, [sairAberto, entrada, sair])

  if (!profile || !user) return null
  const pn = progressoNivel(profile.pontos)
  const j = profile.jogo ?? { v: 0, d: 0, pv: 0, pd: 0 }

  /* ---------------- tela inicial ---------------- */
  if (tela === 'titulo')
    return (
      <div className="jg jg-titulo">
        <div className="jg-titulo-ceu" aria-hidden>
          {['📚', '✏️', '📓', '📐', '🖊️', '📘', '📝', '🎓', '📗', '🧮'].map((e, k) => (
            <span key={k} style={{ left: `${(k * 97) % 100}%`, animationDelay: `${-k * 1.7}s`, animationDuration: `${9 + (k % 4) * 2}s` }}>
              {e}
            </span>
          ))}
        </div>
        <motion.div className="jg-titulo-centro" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 120 }}>
          <small className="jg-titulo-sobre">Agência do Conhecimento</small>
          <h1>
            Jogo do <span>Banestes</span>
          </h1>
          <p>Estude, batalhe e suba no ranking. Cada acerto vale de verdade.</p>
          <div className="jg-titulo-ficha">
            {meuVisual.rosto ? <img src={meuVisual.rosto.src} alt="" /> : <span style={{ background: meuVisual.cor }}>{meuVisual.inicial.toUpperCase()}</span>}
            <div>
              <b>{profile.nickname}</b>
              <small>
                Nível {pn.nivel} · 🎯 {profile.pontos} pontos{posicao ? ` · ${posicao}º no ranking` : ''}
              </small>
            </div>
          </div>
          <div className="jg-titulo-botoes">
            <button className="btn primary big" onClick={jogar} autoFocus>
              ▶ Jogar <kbd>A</kbd>
            </button>
            <button className="btn big" onClick={sair}>
              Voltar ao site <kbd>B</kbd>
            </button>
          </div>
          <small className="jg-titulo-dica">Abre em tela cheia · funciona com toque, teclado e controle 🎮</small>
        </motion.div>
      </div>
    )

  /* ---------------- jogo ---------------- */
  return (
    <div className="jg">
      <canvas ref={canvas} className="jg-canvas" />

      {/* painel do jogador */}
      <div className="jg-hud">
        <button className="jg-ficha" onClick={() => setMenu('perfil')}>
          {meuVisual.rosto ? <img src={meuVisual.rosto.src} alt="" /> : <span className="jg-ini" style={{ background: meuVisual.cor }}>{meuVisual.inicial.toUpperCase()}</span>}
          <div>
            <b>
              {profile.nickname} <em>Nv {pn.nivel}</em>
            </b>
            <div className="jg-xp">
              <span style={{ width: `${pn.pct * 100}%` }} />
            </div>
            <small>
              🎯 {profile.pontos} pts
              {posicao ? ` · #${posicao}` : ''} · ⚔️ {j.v}V {j.d}D
            </small>
          </div>
          <motion.span key={minhasEstrelas} className={'jg-estrelas' + (minhasEstrelas ? '' : ' zero')} title="Estrelas coringa: ganhe vencendo outro usuário; use no sorteio da matéria" initial={{ scale: 1.8, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }}>
            ⭐<b>{minhasEstrelas}</b>
          </motion.span>
        </button>
        <button className={'jg-online ' + statusRede} onClick={() => setMenu('online')} title={statusRede === 'indisponivel' ? 'Multiplayer indisponível' : 'Quem está online'}>
          {statusRede === 'ok' ? `🟢 ${online.length + 1} online` : statusRede === 'conectando' ? '⏳ conectando…' : '⚪ offline'}
        </button>
        {statusRede === 'ok' && online.length > 0 && (
          <ul className="jg-online-lista">
            {[...online]
              .sort((a, b) => b.nivel - a.nivel || a.nick.localeCompare(b.nick))
              .slice(0, 8)
              .map((o) => (
                <motion.li key={o.uid} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} style={{ ['--c' as string]: o.cor }}>
                  <i />
                  <span>{o.nick}</span>
                  <em>Nv {o.nivel}</em>
                  {o.bat && <small>⚔️</small>}
                </motion.li>
              ))}
            {online.length > 8 && <li className="mais">+{online.length - 8} online</li>}
          </ul>
        )}
      </div>
      <div className="jg-botoes-topo">
        <button onClick={() => setMenu('perfil')} title="Caderno (menu)" aria-label="Abrir caderno">
          📓
        </button>
        <button
          onClick={() => {
            som.iniciar()
            som.setMudo(!mudo)
            setMudo(!mudo)
          }}
          title={mudo ? 'Ligar som' : 'Desligar som'}
          aria-label="Som"
        >
          {mudo ? '🔇' : '🔊'}
        </button>
        {document.documentElement.requestFullscreen && (
          <button
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
            title="Tela cheia"
            aria-label="Tela cheia"
          >
            {telaCheia ? '🗗' : '⛶'}
          </button>
        )}
        <button className="sair" onClick={() => setSairAberto(true)} title="Sair do jogo" aria-label="Sair do jogo">
          ✕
        </button>
      </div>

      <AnimatePresence>
        {nomeSala && (
          <motion.div key={nomeSala} className="jg-nome-sala" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}>
            <b>{nomeSala}</b>
            <small>{sala.subtitulo}</small>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {aviso && (
          <motion.div key={aviso} className="jg-aviso" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }}>
            {aviso}
          </motion.div>
        )}
      </AnimatePresence>

      {TOQUE && !batalha && !menu && !sbb && (
        <>
          <Joystick entrada={entrada} />
          <div className="jg-acoes-toque">
            <button className={'jg-a' + (alvo ? ' ativo' : '')} onPointerDown={(e) => (e.preventDefault(), entrada.disparar('acao'))}>
              A{alvo && <small>{alvo.rotulo}</small>}
            </button>
          </div>
        </>
      )}

      {/* troca de sala: página virando */}
      <AnimatePresence>
        {transicao && (
          <motion.div className="jg-folha" initial={{ x: '100%', rotate: 8 }} animate={{ x: '0%', rotate: 0 }} exit={{ x: '-100%', rotate: -6 }} transition={{ duration: 0.35, ease: 'easeInOut' }} />
        )}
      </AnimatePresence>

      {/* volta da batalha: o mapa aparece num círculo que abre a partir do personagem */}
      <AnimatePresence>
        {voltaDaBatalha > 0 && !batalha && (
          <motion.div
            key={'iris' + voltaDaBatalha}
            className="jg-iris"
            initial={{ ['--r' as string]: '0vmax' }}
            animate={{ ['--r' as string]: '120vmax' }}
            transition={{ duration: 0.9, ease: [0.5, 0, 0.2, 1] }}
            onAnimationComplete={() => setVoltaDaBatalha(0)}
          />
        )}
      </AnimatePresence>

      {/* entrada na batalha */}
      <AnimatePresence>
        {entradaBatalha && (
          <motion.div className="jg-entra-batalha" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {Array.from({ length: 8 }, (_, k) => (
              <motion.span key={k} initial={{ x: k % 2 ? '120%' : '-120%' }} animate={{ x: '0%' }} transition={{ delay: k * 0.05, duration: 0.35, ease: 'easeOut' }} style={{ top: `${k * 12.5}%` }} />
            ))}
            <motion.b initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.35, type: 'spring' }}>
              BATALHA!
            </motion.b>
          </motion.div>
        )}
      </AnimatePresence>

      {/* janelas */}
      <AnimatePresence>
        {modal?.tipo === 'dialogo' && (
          <Dialogo
            key={'d' + chaveModal}
            nome={modal.nome}
            falas={modal.falas}
            entrada={entrada}
            som={som}
            aoFim={() => setModal(null)}
            extra={modal.opcoes && <Escolhas opcoes={modal.opcoes} entrada={entrada} som={som} aoVoltar={() => setModal(null)} colunas />}
          />
        )}
        {modal?.tipo === 'escolha' && (
          <motion.div key={'e' + chaveModal} className="jg-modal-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="jg-modal papel">
              <h3>{modal.titulo}</h3>
              {modal.texto && <p>{modal.texto}</p>}
              <Escolhas opcoes={modal.opcoes} entrada={entrada} som={som} aoVoltar={() => setModal(null)} inicial={modal.inicial} />
            </div>
          </motion.div>
        )}
        {modal?.tipo === 'leitura' && (
          <Leitura key={'l' + chaveModal} assunto={modal.assunto} entrada={entrada} som={som} aoFechar={modal.voltar ?? (() => setModal(null))} />
        )}
        {modal?.tipo === 'aguardando' && (
          <motion.div key={'ag' + chaveModal} className="jg-modal-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="jg-modal">
              <div className="jg-espera" aria-hidden>
                ⚔️
              </div>
              <h3>Desafio enviado!</h3>
              <p>Esperando {modal.alvo} aceitar…</p>
              <Escolhas
                entrada={entrada}
                som={som}
                opcoes={[
                  {
                    rotulo: 'Cancelar desafio',
                    acao: () => {
                      rede.current?.cancelarDesafio(modal.id, modal.alvoUid)
                      setModal(null)
                    }
                  }
                ]}
              />
            </div>
          </motion.div>
        )}
        {modal?.tipo === 'convite' && (
          <motion.div key={'cv' + chaveModal} className="jg-modal-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="jg-modal convite" initial={{ scale: 0.6, rotate: -4 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring' }}>
              <div className="jg-espera" aria-hidden>
                ⚔️
              </div>
              <h3>
                {modal.c.nick} (Nv {modal.c.nivel}) te desafiou!
              </h3>
              <p>3 questões das matérias em comum. Quem responder primeiro vale.</p>
              <div className="jg-contagem">
                <span style={{ animationDuration: `${Math.max(1, modal.ate - Date.now())}ms` }} />
              </div>
              <Escolhas
                entrada={entrada}
                som={som}
                colunas
                aoVoltar={() => {
                  rede.current?.responderConvite(modal.c, false, infoMinha()).catch(() => {})
                  setModal(null)
                }}
                opcoes={[
                  {
                    rotulo: '⚔️ Aceitar',
                    acao: async () => {
                      const c = modal.c
                      setModal(null)
                      try {
                        await rede.current?.responderConvite(c, true, infoMinha())
                        iniciarPvp(c.id, false, c.de)
                      } catch {
                        avisar('O desafio não está mais disponível.')
                      }
                    }
                  },
                  {
                    rotulo: 'Recusar',
                    acao: () => {
                      rede.current?.responderConvite(modal.c, false, infoMinha()).catch(() => {})
                      setModal(null)
                    }
                  }
                ]}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {menu && (
          <MenuCaderno
            key={'menu' + chaveMenu}
            aba={menu}
            setAba={setMenu}
            perfis={perfis}
            posicao={posicao}
            online={online}
            nomesSalas={nomesSalas}
            entrada={entrada}
            som={som}
            noSbb={!!sbb}
            aoCurar={() => sbbApi.current?.curar() ?? false}
            aoFechar={() => setMenu(null)}
            aoSair={() => {
              setMenu(null)
              setSairAberto(true)
            }}
          />
        )}
      </AnimatePresence>

      {sbb && (
        <SuperBanestes
          key={'sbb-' + sbb.id}
          mc={sbb}
          entrada={entrada}
          som={som}
          eu={eu}
          bloqueado={!!(modal || menu || sairAberto || transicao)}
          abrirMenu={(a) => setMenu(a)}
          aoSair={sairSbb}
          api={sbbApi}
        />
      )}

      {batalha && <Batalha key="batalha" controle={batalha.controle} entrada={entrada} som={som} aoTerminar={aoTerminar} aoFechar={fecharBatalha} />}

      <AnimatePresence>
        {sairAberto && (
          <motion.div className="jg-modal-fundo topo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="jg-modal">
              <h3>Sair do jogo?</h3>
              <p>{batalha ? 'A batalha em andamento conta como derrota.' : 'Seu progresso já está salvo. Até a próxima!'}</p>
              <div className="jg-modal-acoes">
                <button
                  className="btn"
                  onClick={() => {
                    setSairAberto(false)
                    cena.current?.cancelarPorta()
                  }}
                >
                  Continuar jogando <kbd>B</kbd>
                </button>
                <button
                  className="btn danger"
                  onClick={() => {
                    batalha?.controle.desistir()
                    sair()
                  }}
                >
                  Sair <kbd>A</kbd>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {statusRede === 'indisponivel' && sala.id === 'arena' && (
        <div className="jg-faixa">Multiplayer indisponível no momento: só os bots estão na Arena.</div>
      )}
    </div>
  )
}

/** Leitura de um resumo do conteúdo de estudo, em tela grande, com "já entendi" como no Estudo do site */
function Leitura({ assunto, entrada, som, aoFechar }: { assunto: Assunto; entrada: Entrada; som: Som; aoFechar(): void }) {
  const ref = useRef<HTMLDivElement>(null)
  const { estudo, updateEstudo } = useSession()
  const entendido = !!estudo.entendidos[assunto.id]
  const marcar = useCallback(() => {
    const vaiMarcar = !entendido
    som.sfx(vaiMarcar ? 'acerto' : 'selecao')
    if (vaiMarcar) import('canvas-confetti').then(({ default: confetti }) => confetti({ particleCount: 70, spread: 70, origin: { y: 0.85 }, zIndex: 3000 }))
    updateEstudo((e) => {
      const ent = { ...e.entendidos }
      if (ent[assunto.id]) delete ent[assunto.id]
      else ent[assunto.id] = Date.now()
      return { ...e, entendidos: ent }
    })
  }, [assunto.id, entendido, som, updateEstudo])
  const marcarRef = useRef(marcar)
  marcarRef.current = marcar
  const presente = useIsPresent() // fechando: para de ouvir os controles
  useEffect(() => {
    if (!presente) return
    return entrada.empilhar((b) => {
      if (b === 'voltar' || b === 'menu') aoFechar()
      else if (b === 'acao') marcarRef.current()
      else if (b === 'baixo' || b === 'cima') ref.current?.scrollBy({ top: b === 'baixo' ? 200 : -200, behavior: 'smooth' })
      return true
    })
  }, [entrada, aoFechar, presente])
  const minutos = Math.max(1, Math.round(assunto.corpo.split(/\s+/).length / 170))
  return (
    <motion.div className="jg-modal-fundo leitura" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="jg-leitura" initial={{ y: 60, rotateX: 18, opacity: 0 }} animate={{ y: 0, rotateX: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 180, damping: 20 }}>
        <div className="jg-leitura-cab">
          <div>
            <small>
              {assunto.grupo} · ~{minutos} min
            </small>
            <h3>{assunto.titulo}</h3>
          </div>
          <button className="btn sm" onClick={aoFechar}>
            Voltar <kbd>B</kbd>
          </button>
        </div>
        <div className="jg-leitura-corpo estudo-texto" ref={ref}>
          {blocos(assunto.corpo).map((b, i) => (
            <BlocoView key={i} b={b} />
          ))}
        </div>
        <div className="jg-leitura-pe">
          <motion.button className={'jg-entendi' + (entendido ? ' feito' : '')} onClick={marcar} whileTap={{ scale: 0.95 }} layout>
            <motion.span key={String(entendido)} initial={{ scale: 0.3, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }}>
              {entendido ? '✅' : '⬜'}
            </motion.span>
            {entendido ? 'Entendido! (aperte de novo para desmarcar)' : 'Já entendi este assunto'}
            <kbd>A</kbd>
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  )
}
