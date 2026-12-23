// Batalha entre dois usuários em tempo real. Quem desafiou ("anfitrião") sorteia as matérias em comum
// e as questões; quem responder primeiro conta (o servidor decide numa transação).
// Acertou: ponto de quem respondeu. Errou: ponto do outro. Tempo esgotado: ninguém pontua e vem outra.
// Vence quem fizer 2 pontos (no máximo 5 rodadas).
import type { Cargo } from '../../lib/cargos'
import { getQuestion, randomOrder, type Question } from '../../lib/questions'
import type { Resposta } from '../../lib/session'
import { materiasEmComum, sortear } from '../bots'
import type { Banco } from '../rede'
import { duracaoDa, Emissor, PONTOS_PARA_VENCER, type ControleBatalha, type EstadoBatalha, type Lado, type Lutador } from './tipos'

const MAX_RODADAS = 5
const INTRO_MS = 4200
const ROLETA_MS = 3700 // sorteio: fita girando ~2,4 s e carimbo da matéria
const ESPERA_CONTINUAR_MS = 30_000

interface Rodada {
  qid: string
  ordem: number[]
  materia: string
  cor: string
  roleta: string[]
  inicio: number
  dur: number
}
interface Resp {
  uid?: string
  marcada?: number
  timeout?: boolean
  t: number
}
interface No {
  a: string
  b: string
  estado: 'convite' | 'aceita' | 'recusada' | 'cancelada' | 'andamento'
  rodadas?: Record<string, Rodada>
  resp?: Record<string, Resp>
  prontos?: Record<string, Record<string, boolean>>
  fim?: { vencedor: string; motivo: 'normal' | 'wo' | 'desistencia' }
  saiu?: Record<string, boolean>
}

export class BatalhaPvp implements ControleBatalha {
  modo = 'pvp' as const
  estado: EstadoBatalha = { fase: 'intro', rodada: 0, placar: [0, 0] }
  private em = new Emissor()
  private no: No | null = null
  private off: () => void
  private tick: number
  private escrito = new Set<string>()
  private desisti = false
  private base: string

  constructor(
    private banco: Banco,
    private id: string,
    private meu: string,
    private dele: string,
    public eu: Lutador,
    public op: Lutador,
    private host: boolean,
    private questions: Question[],
    private cargos: { host: Cargo; outro: Cargo }
  ) {
    this.base = `jogo/batalhas/${id}`
    this.banco.aoDesconectar(`${this.base}/saiu/${meu}`, true)
    this.off = banco.ouvir(this.base, (v) => {
      this.no = v
      this.recalcular()
      if (this.host) this.conduzir()
    })
    this.tick = window.setInterval(() => {
      this.recalcular()
      if (this.host) this.conduzir()
      this.verTempo()
    }, 200)
  }

  assinar(cb: (e: EstadoBatalha) => void) {
    return this.em.assinar(cb)
  }

  /** Ponto de cada lado, a partir das respostas gravadas */
  private placarDe(no: No): Record<string, number> {
    const pts: Record<string, number> = { [no.a]: 0, [no.b]: 0 }
    for (const [i, r] of Object.entries(no.resp ?? {})) {
      if (!r || r.timeout || !r.uid) continue
      const rod = no.rodadas?.[i]
      const ok = rod && getQuestion(rod.qid)?.c === r.marcada
      const outro = r.uid === no.a ? no.b : no.a
      pts[ok ? r.uid : outro]++
    }
    return pts
  }

  private ultimaRodada(no: No): number {
    const ks = Object.keys(no.rodadas ?? {}).map(Number)
    return ks.length ? Math.max(...ks) : -1
  }

  private recalcular() {
    const no = this.no
    if (!no) return
    const pts = this.placarDe(no)
    const placar: [number, number] = [pts[this.meu] ?? 0, pts[this.dele] ?? 0]
    const lado = (uid?: string): Lado | 'empate' => (uid === this.meu ? 'eu' : uid === this.dele ? 'op' : 'empate')
    // abandono: o outro fechou o jogo ou caiu
    if (!this.estado.vencedor && !no.fim && no.saiu?.[this.dele] && !this.desisti) {
      return this.set({ fase: 'fim', placar, vencedor: 'eu', motivo: 'wo' })
    }
    if (no.fim) {
      if (this.estado.fase !== 'fim') this.set({ fase: 'fim', placar, vencedor: lado(no.fim.vencedor), motivo: no.fim.motivo })
      return
    }
    if (this.estado.fase === 'fim') return
    const r = this.ultimaRodada(no)
    if (r < 0) return this.set({ fase: 'intro', placar })
    const rod = no.rodadas![r]
    const q = { id: rod.qid, ordem: rod.ordem, materia: rod.materia, cor: rod.cor }
    const resp = no.resp?.[r]
    if (resp) {
      const ok = !resp.timeout && getQuestion(rod.qid)?.c === resp.marcada
      const quem: Lado | null = resp.timeout ? null : resp.uid === this.meu ? 'eu' : 'op'
      const ponto: Lado | null = quem === null ? null : ok ? quem : quem === 'eu' ? 'op' : 'eu'
      return this.set({
        fase: 'resultado',
        rodada: r,
        q,
        placar,
        enviando: false,
        resposta: { quem, marcada: resp.marcada, ok, ponto },
        aguardando: !!no.prontos?.[r]?.[this.meu]
      })
    }
    const agora = this.banco.agora()
    if (agora < rod.inicio) {
      const fase = r === 0 && agora < rod.inicio - ROLETA_MS ? 'intro' : 'roleta'
      return this.set({ fase, rodada: r, q, placar, roleta: rod.roleta, resposta: undefined, aguardando: false })
    }
    this.set({ fase: 'pergunta', rodada: r, q, placar, fimEm: Date.now() + (rod.inicio + rod.dur - agora), duracao: rod.dur, resposta: undefined, aguardando: false })
  }

  private set(p: Partial<EstadoBatalha>) {
    const novo = { ...this.estado, ...p }
    if (JSON.stringify(novo) === JSON.stringify(this.estado)) return
    // fimEm muda alguns ms a cada recálculo: não emite só por isso
    const semTempo = (e: EstadoBatalha) => JSON.stringify({ ...e, fimEm: 0 })
    const mudou = semTempo(novo) !== semTempo(this.estado) || Math.abs((novo.fimEm ?? 0) - (this.estado.fimEm ?? 0)) > 400
    this.estado = novo
    if (mudou) this.em.emitir(novo)
  }

  /** Anfitrião: cria as rodadas e encerra a batalha */
  private conduzir() {
    const no = this.no
    if (!no || no.fim || this.estado.fase === 'fim') return
    const agora = this.banco.agora()
    const r = this.ultimaRodada(no)
    if (no.estado === 'aceita' && r < 0) return this.novaRodada(0, agora + INTRO_MS + ROLETA_MS, { estado: 'andamento' })
    if (r < 0) return
    const resp = no.resp?.[r]
    if (!resp) return
    const prontos = no.prontos?.[r] ?? {}
    const ambos = prontos[no.a] && prontos[no.b]
    if (!ambos && agora - resp.t < ESPERA_CONTINUAR_MS) return
    const pts = this.placarDe(no)
    const max = Math.max(pts[no.a], pts[no.b])
    if (max >= PONTOS_PARA_VENCER || r + 1 >= MAX_RODADAS) {
      const vencedor = pts[no.a] > pts[no.b] ? no.a : pts[no.b] > pts[no.a] ? no.b : 'empate'
      this.escrever('fim', () => this.banco.update(this.base, { fim: { vencedor, motivo: 'normal' } }))
      return
    }
    this.novaRodada(r + 1, agora + ROLETA_MS)
  }

  private novaRodada(r: number, inicio: number, extra: Record<string, unknown> = {}) {
    this.escrever('rodada' + r, () => {
      const no = this.no!
      const usadas = new Set(Object.values(no.rodadas ?? {}).map((x) => x.qid))
      const comuns = materiasEmComum(this.questions, this.cargos.host, this.cargos.outro)
      const opcoes = comuns.filter((c) => c.pool.some((q) => !usadas.has(q.id)))
      const esc = opcoes[Math.floor(Math.random() * opcoes.length)]
      const [q] = esc ? sortear(esc.pool, 1, new Set(), usadas) : []
      if (!q) return this.banco.update(this.base, { fim: { vencedor: 'empate', motivo: 'normal' } })
      const rod: Rodada = {
        qid: q.id,
        ordem: randomOrder(),
        materia: esc.mc.curto,
        cor: esc.mc.cor,
        roleta: comuns.map((c) => c.mc.curto),
        inicio,
        dur: duracaoDa(q)
      }
      return this.banco.update(this.base, { [`rodadas/${r}`]: rod, ...extra })
    })
  }

  private escrever(chave: string, fn: () => Promise<void>) {
    if (this.escrito.has(chave)) return
    this.escrito.add(chave)
    fn().catch(() => this.escrito.delete(chave))
  }

  /** Tempo esgotado: qualquer um dos dois fecha a rodada sem ponto */
  private verTempo() {
    const no = this.no
    if (!no || no.fim || this.estado.fase !== 'pergunta') return
    const r = this.ultimaRodada(no)
    const rod = no.rodadas?.[r]
    if (!rod || no.resp?.[r]) return
    if (this.banco.agora() > rod.inicio + rod.dur + 300)
      this.escrever('tempo' + r, () => this.banco.transacao(`${this.base}/resp/${r}`, (atual) => (atual ? undefined : { timeout: true, t: this.banco.agora() })).then(() => {}))
  }

  responder(marcada: number) {
    if (this.estado.fase !== 'pergunta' || this.estado.enviando) return
    const r = this.estado.rodada
    this.set({ enviando: true })
    this.banco
      .transacao(`${this.base}/resp/${r}`, (atual) => (atual ? undefined : { uid: this.meu, marcada, t: this.banco.agora() }))
      .catch(() => this.set({ enviando: false }))
  }

  continuar() {
    if (this.estado.fase !== 'resultado' || this.estado.aguardando) return
    this.set({ aguardando: true })
    this.banco.set(`${this.base}/prontos/${this.estado.rodada}/${this.meu}`, true).catch(() => {})
  }

  desistir() {
    if (this.estado.fase === 'fim') return
    this.desisti = true
    this.banco.set(`${this.base}/saiu/${this.meu}`, true).catch(() => {})
    if (this.no) this.banco.update(this.base, { fim: { vencedor: this.dele, motivo: 'desistencia' } }).catch(() => {})
    this.set({ fase: 'fim', vencedor: 'op', motivo: 'desistencia' })
  }

  respostasMinhas(): Resposta[] {
    const no = this.no
    if (!no) return []
    return Object.entries(no.resp ?? {})
      .filter(([, r]) => r.uid === this.meu)
      .map(([i, r]) => ({ id: no.rodadas![i].qid, marcada: r.marcada }))
  }

  destruir() {
    clearInterval(this.tick)
    this.off()
    this.banco.cancelarDesconectar(`${this.base}/saiu/${this.meu}`)
    // o anfitrião apaga a batalha um pouco depois (o outro pode ainda estar lendo a explicação)
    if (this.host) {
      const b = this.banco
      const base = this.base
      window.setTimeout(() => b.remove(base).catch(() => {}), 60_000)
    }
  }
}
