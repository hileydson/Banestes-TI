// Nível do jogador = calculado a partir dos pontos do ranking (total de acertos).
// Cada nível pede um pouco mais que o anterior: nível n começa em 4·(n−1)² pontos
// (1 → 0, 2 → 4, 3 → 16, 6 → 100, 11 → 400, 23 → 1936 …).
import type { Profile } from '../lib/types'
import { aproveitamentoGeral } from '../lib/aproveitamento'
import { cargoDoPerfil } from '../lib/cargos'

export const nivelDe = (pontos: number) => Math.floor(Math.sqrt(Math.max(0, pontos) / 4)) + 1
export const pontosDoNivel = (n: number) => 4 * (n - 1) ** 2

export function progressoNivel(pontos: number) {
  const nivel = nivelDe(pontos)
  const ini = pontosDoNivel(nivel)
  const fim = pontosDoNivel(nivel + 1)
  return { nivel, faltam: fim - pontos, pct: (pontos - ini) / (fim - ini) }
}

// Posição no ranking geral (mesma ordem da tela de Ranking: pontos; empate divide a posição)
export function posicaoNoRanking(eu: Profile, todos: Profile[]): number {
  return 1 + todos.filter((p) => p.uid !== eu.uid && p.pontos > eu.pontos).length
}

// Primeiros do ranking, na mesma ordem do Top 20 da tela de Ranking: pontos; empate → melhor
// aproveitamento; depois quem respondeu menos questões; depois o apelido
export function topoDoRanking(todos: Profile[], n = 3): Profile[] {
  const pct = new Map(todos.map((p) => [p.uid, aproveitamentoGeral(p, cargoDoPerfil(p)).pct]))
  const respondidas = (p: Profile) => Object.values(p.stats).reduce((t, sc) => t + (sc?.a ?? 0) + (sc?.e ?? 0), 0)
  return [...todos]
    .sort(
      (a, b) =>
        b.pontos - a.pontos ||
        (pct.get(b.uid) ?? 0) - (pct.get(a.uid) ?? 0) ||
        respondidas(a) - respondidas(b) ||
        a.nickname.localeCompare(b.nickname)
    )
    .slice(0, n)
}

// Cor fixa de cada pessoa (camisa do personagem, anel da foto)
export function corDoUid(uid: string): string {
  let h = 0
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0
  return `hsl(${h % 360} 70% 55%)`
}

// Gerador pseudoaleatório com semente (cenários sempre iguais a cada visita)
export function semente(s: number) {
  let x = s >>> 0 || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return ((x >>> 0) % 100000) / 100000
  }
}
