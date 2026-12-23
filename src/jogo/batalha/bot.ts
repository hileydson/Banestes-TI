// Batalha contra bot (Arena ou guardião da Biblioteca): só o jogador responde, com tempo.
// 3 questões; acertar 2 vence, errar 2 (ou deixar o tempo acabar) perde.
// Bot genérico: cada rodada tem sorteio da matéria (e dá para usar estrela para trocar).
// Bot temático e guardião: a matéria já vem definida, sem sorteio.
import { getQuestion } from '../../lib/questions'
import type { Resposta } from '../../lib/session'
import type { QuestaoBatalha } from '../bots'
import { duracaoDa, Emissor, ESTRELA_ESCOLHA_MS, ESTRELA_JANELA_MS, PONTOS_PARA_VENCER, type ControleBatalha, type EstadoBatalha, type Lutador } from './tipos'

const INTRO_MS = 3600
const ROLETA_MS = 3500 // sorteio: fita girando ~2,4 s e carimbo da matéria
const FIXA_MS = 2600 // matéria definida: só o carimbo no meio da tela
const TROCA_MS = 3400 // depois de escolher com a estrela: a fita gira de novo até a matéria escolhida

export interface OpcoesBot {
  fixa?: boolean
  estrelas?: number // estrelas do jogador no começo da batalha
  materiasEstrela?: string[] // matérias que dá para escolher com a estrela
  trocar?(curto: string, excluir: Set<string>): QuestaoBatalha | null
}

export class BatalhaBot implements ControleBatalha {
  modo = 'bot' as const
  estado: EstadoBatalha = { fase: 'intro', rodada: 0, placar: [0, 0] }
  private em = new Emissor()
  private timers: number[] = []
  private tPergunta = 0
  private respostas: Resposta[] = []
  private roleta: string[]
  private estrelas: number
  private usadas = 0

  constructor(
    public eu: Lutador,
    public op: Lutador,
    private questoes: QuestaoBatalha[],
    materiasRoleta: string[],
    private opc: OpcoesBot = {}
  ) {
    this.roleta = materiasRoleta.length ? materiasRoleta : [...new Set(questoes.map((q) => q.materia))]
    this.estrelas = opc.fixa ? 0 : Math.max(0, opc.estrelas ?? 0)
    this.depois(INTRO_MS, () => this.iniciarRodada(0))
  }

  assinar(cb: (e: EstadoBatalha) => void) {
    return this.em.assinar(cb)
  }

  private set(p: Partial<EstadoBatalha>) {
    this.estado = { ...this.estado, ...p }
    this.em.emitir(this.estado)
  }

  private depois(ms: number, fn: () => void) {
    this.timers.push(window.setTimeout(fn, ms))
  }

  private agendarPergunta(r: number, ms: number) {
    clearTimeout(this.tPergunta)
    this.tPergunta = window.setTimeout(() => this.comecarPergunta(r), ms)
    this.timers.push(this.tPergunta)
  }

  private iniciarRodada(r: number) {
    const q = this.questoes[r]
    if (!q) return this.finalizar()
    const comEstrela = !this.opc.fixa && this.estrelas > 0
    const espera = this.opc.fixa ? FIXA_MS : ROLETA_MS + (comEstrela ? ESTRELA_JANELA_MS : 0)
    this.set({
      fase: 'roleta',
      rodada: r,
      q,
      resposta: undefined,
      roleta: this.roleta,
      fixa: !!this.opc.fixa,
      estrelas: this.opc.fixa ? undefined : { eu: this.estrelas, op: 0 },
      estrelaAte: comEstrela ? Date.now() + espera : undefined,
      escolhendo: undefined,
      troca: undefined
    })
    this.agendarPergunta(r, espera)
  }

  private comecarPergunta(r: number) {
    if (this.estado.fase !== 'roleta' || this.estado.rodada !== r) return
    const q = this.questoes[r]
    const dur = duracaoDa(getQuestion(q.id))
    this.set({ fase: 'pergunta', fimEm: Date.now() + dur, duracao: dur, estrelaAte: undefined, escolhendo: undefined })
    this.depois(dur + 150, () => {
      if (this.estado.fase === 'pergunta' && this.estado.rodada === r) this.fecharRodada(undefined)
    })
  }

  usarEstrela() {
    const e = this.estado
    if (e.fase !== 'roleta' || !e.estrelaAte || Date.now() > e.estrelaAte || this.estrelas <= 0 || e.escolhendo) return
    const atual = this.questoes[e.rodada].materia
    const opcoes = (this.opc.materiasEstrela ?? this.roleta).filter((m) => m !== atual)
    if (!opcoes.length) return
    this.set({ escolhendo: 'eu', escolherAte: Date.now() + ESTRELA_ESCOLHA_MS, opcoesEstrela: opcoes, estrelaAte: undefined })
    // não escolheu a tempo: segue com a matéria sorteada, sem gastar a estrela
    clearTimeout(this.tPergunta)
    this.tPergunta = window.setTimeout(() => this.escolherMateria(null), ESTRELA_ESCOLHA_MS)
    this.timers.push(this.tPergunta)
  }

  escolherMateria(curto: string | null) {
    const e = this.estado
    if (e.fase !== 'roleta' || e.escolhendo !== 'eu') return
    const r = e.rodada
    const nova = curto ? this.opc.trocar?.(curto, new Set(this.questoes.map((q) => q.id))) : null
    if (!nova) {
      this.set({ escolhendo: undefined, escolherAte: undefined })
      return this.agendarPergunta(r, 700)
    }
    this.estrelas--
    this.usadas++
    this.questoes[r] = nova
    this.set({ q: nova, escolhendo: undefined, escolherAte: undefined, estrelas: { eu: this.estrelas, op: 0 }, troca: { lado: 'eu', materia: nova.materia } })
    this.agendarPergunta(r, TROCA_MS)
  }

  estrelasUsadas() {
    return this.usadas
  }

  responder(marcada: number) {
    if (this.estado.fase !== 'pergunta') return
    this.fecharRodada(marcada)
  }

  private fecharRodada(marcada: number | undefined) {
    const q = this.estado.q!
    const correta = getQuestion(q.id)?.c
    const ok = marcada !== undefined && marcada === correta
    this.respostas.push({ id: q.id, marcada })
    const placar: [number, number] = [...this.estado.placar]
    if (ok) placar[0]++
    else placar[1]++
    this.set({ fase: 'resultado', placar, resposta: { quem: marcada === undefined ? null : 'eu', marcada, ok, ponto: ok ? 'eu' : 'op' } })
  }

  continuar() {
    if (this.estado.fase !== 'resultado') return
    const [a, b] = this.estado.placar
    if (a >= PONTOS_PARA_VENCER || b >= PONTOS_PARA_VENCER || this.estado.rodada + 1 >= this.questoes.length) this.finalizar()
    else this.iniciarRodada(this.estado.rodada + 1)
  }

  private finalizar(motivo: EstadoBatalha['motivo'] = 'normal') {
    const [a, b] = this.estado.placar
    this.set({ fase: 'fim', vencedor: motivo === 'desistencia' ? 'op' : a > b ? 'eu' : a < b ? 'op' : 'empate', motivo })
  }

  desistir() {
    if (this.estado.fase === 'fim') return
    this.timers.forEach(clearTimeout)
    this.finalizar('desistencia')
  }

  respostasMinhas() {
    return this.respostas
  }

  destruir() {
    this.timers.forEach(clearTimeout)
  }
}
