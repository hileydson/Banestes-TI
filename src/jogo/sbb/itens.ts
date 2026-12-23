// Itens do jogo (aba "Itens" do caderno). A estrela coringa é a mesma das batalhas da Arena;
// cura, troca de questão e arma são usados no Super Banestes Bros.
import type { JogoStats } from '../../lib/types'

export type ItemId = 'estrela' | 'cura' | 'troca' | 'arma'

export interface ItemDef {
  id: ItemId
  nome: string
  icone: string
  cor: string
  desc: string
}

export const ITENS: ItemDef[] = [
  { id: 'estrela', nome: 'Estrela coringa', icone: '⭐', cor: '#fbbf24', desc: 'No sorteio da matéria das batalhas da Arena, escolha a matéria da rodada.' },
  { id: 'cura', nome: 'Kit de cura', icone: '❤️', cor: '#f43f5e', desc: `Devolve ${40} de sangue nas fases do Super Banestes Bros (use pelo caderno ou pelo botão ❤️ da fase).` },
  { id: 'troca', nome: 'Troca de questão', icone: '⏭️', cor: '#22d3ee', desc: 'Na batalha do Super Banestes Bros, pula a questão sem penalidade e vem outra no lugar.' },
  { id: 'arma', nome: 'Arma de 1 bala', icone: '🔫', cor: '#a3e635', desc: 'Equipe aqui. Na fase, aperte F (ou Y no controle) para mirar, ajuste com ↑ ↓ e atire: o inimigo atingido cai na hora (no chefe, tira metade do sangue). A bala acaba no tiro.' }
]

export const ITEM = Object.fromEntries(ITENS.map((i) => [i.id, i])) as Record<ItemId, ItemDef>

export const CURA = 40

/** Quantidade de um item na conta */
export function qtdItem(j: JogoStats | undefined, id: ItemId): number {
  if (!j) return 0
  if (id === 'estrela') return j.estrelas ?? 0
  return j.itens?.[id] ?? 0
}

/** Soma (ou tira) itens, nunca abaixo de zero; a arma sai de "equipada" quando acaba */
export function somarItem(j: JogoStats, id: ItemId, n: number): JogoStats {
  if (id === 'estrela') return { ...j, estrelas: Math.max(0, (j.estrelas ?? 0) + n) }
  const itens = { ...(j.itens ?? {}) }
  itens[id] = Math.max(0, (itens[id] ?? 0) + n)
  const novo: JogoStats = { ...j, itens }
  if (id === 'arma' && !itens.arma) novo.armaEquipada = false
  return novo
}

/** Prêmio dos 100 livros: um item sorteado */
export function premioLivros(): ItemId {
  const r = Math.random()
  return r < 0.3 ? 'troca' : r < 0.55 ? 'cura' : r < 0.8 ? 'estrela' : 'arma'
}
