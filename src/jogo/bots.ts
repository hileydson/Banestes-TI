// Bots da Arena e sorteio das questões das batalhas (sempre do banco de questões do site)
import { materiaDaQuestao, pertence, type Cargo, type MateriaCargo } from '../lib/cargos'
import { randomOrder, type Question } from '../lib/questions'
import type { Chapeu, Visual } from './personagem'
import { sortearInimigo } from './sbb/monstros'

/** Assunto de um bot temático: a primeira opção que existir no perfil do jogador vale */
export interface TemaBot {
  mat: string // id da matéria no perfil (MateriaCargo.id)
  areas?: string[] // só estas áreas da matéria
  rotulo?: string // nome mostrado (padrão: nome curto da matéria)
}

export interface BotDef {
  id: string
  nome: string
  visual: Visual
  nivel: (meu: number) => number
  provocacoes: string[]
  temas?: TemaBot[] // sem temas = bot genérico (qualquer matéria, com sorteio)
}

const v = (inicial: string, cor: string, extra: Partial<Visual>): Visual => ({ inicial, cor, bot: true, ...extra })

export const BOTS: BotDef[] = [
  {
    id: 'pegadinha',
    nome: 'Prof. Pegadinha',
    visual: v('P', '#ef4444', { pele: '#f1c7a0', cabelo: '#111827', chapeu: 'oculos' }),
    nivel: (n) => n + 1,
    provocacoes: ['Toda alternativa tem uma pegadinha… será que você vê a minha?', 'Leia o enunciado até o fim, hein!'],
    temas: [{ mat: 'RLE', areas: ['RL'], rotulo: 'Raciocínio Lógico' }, { mat: 'RLQ', areas: ['RL'] }]
  },
  {
    id: 'crase',
    nome: 'Monstrinho da Crase',
    visual: v('C', '#8b5cf6', { pele: '#a3e635', cabelo: '#365314' }),
    nivel: (n) => Math.max(1, n - 1),
    provocacoes: ['Crase antes de palavra masculina? Hehehe…', 'À ou A? Eis a questão!'],
    temas: [{ mat: 'POR' }]
  },
  {
    id: 'juros',
    nome: 'Seu Juros Compostos',
    visual: v('J', '#f59e0b', { pele: '#e0ac69', cabelo: '#e5e7eb', chapeu: 'boina' }),
    nivel: (n) => n + 2,
    provocacoes: ['Meu poder cresce exponencialmente!', 'Montante, capital, taxa e tempo. Decorou?'],
    temas: [{ mat: 'MFI' }, { mat: 'RLE', areas: ['MF'], rotulo: 'Mat. Financeira' }]
  },
  {
    id: 'compliance',
    nome: 'Dra. Compliance',
    visual: v('D', '#10b981', { pele: '#8d5524', cabelo: '#111', chapeu: 'tiara' }),
    nivel: (n) => n,
    provocacoes: ['Tudo dentro das normas… inclusive a sua derrota.', 'ESG não é sigla de “Estudei Só Gramática”.'],
    temas: [{ mat: 'ETI' }]
  },
  {
    id: 'sql',
    nome: 'Robô SQL',
    visual: v('R', '#0ea5e9', { pele: '#cbd5e1', cabelo: '#64748b', chapeu: 'capacete' }),
    nivel: (n) => n + 1,
    provocacoes: ['SELECT * FROM desafiantes WHERE preparado = 1; — retornou 0 linhas.', 'Bip bop. Normalização em dia?'],
    temas: [{ mat: 'ESP', areas: ['BD'], rotulo: 'Banco de Dados' }, { mat: 'INF' }]
  },
  {
    id: 'phishing',
    nome: 'Hacker do Phishing',
    visual: v('H', '#1f2937', { pele: '#f1c7a0', cabelo: '#111', chapeu: 'bone' }),
    nivel: (n) => Math.max(1, n - 2),
    provocacoes: ['Clique aqui para ganhar a batalha! …confia.', 'Seu antivírus está atualizado?'],
    temas: [{ mat: 'ESP', areas: ['SEG'], rotulo: 'Segurança' }, { mat: 'INF' }]
  },
  {
    id: 'fiscal',
    nome: 'Fiscal do Edital',
    visual: v('F', '#2563eb', { pele: '#c68642', cabelo: '#1f2937', chapeu: 'bone' }),
    nivel: (n) => n + 3,
    provocacoes: ['Está no edital, item 11.3. Leu?', 'Caneta preta, documento com foto e muito conhecimento.'],
    temas: [{ mat: 'ETI' }]
  },
  {
    id: 'estatistica',
    nome: 'Moda, Média e Mediana',
    visual: v('M', '#db2777', { pele: '#e0ac69', cabelo: '#9a3412', chapeu: 'tiara' }),
    nivel: (n) => n,
    provocacoes: ['Qual a probabilidade de você acertar? Vamos calcular!', 'Desvio padrão alto nas suas respostas, hein.'],
    temas: [{ mat: 'PES' }, { mat: 'RLE', areas: ['EST'], rotulo: 'Estatística' }]
  },
  {
    id: 'pix',
    nome: 'Pix Relâmpago',
    visual: v('P', '#14b8a6', { pele: '#f1c7a0', cabelo: '#0f766e', chapeu: 'bone' }),
    nivel: (n) => n + 1,
    provocacoes: ['Respondo em 3 segundos, 24 horas por dia, 7 dias por semana!', 'Chave aleatória? Minha resposta é sempre a certa.'],
    temas: [{ mat: 'ATU' }]
  },
  {
    id: 'virgula',
    nome: 'Dona Vírgula',
    visual: v('V', '#f472b6', { pele: '#e0ac69', cabelo: '#4a044e', chapeu: 'oculos' }),
    nivel: (n) => n,
    provocacoes: ['Não se separa sujeito do verbo com vírgula, viu?', 'Uma vírgula muda tudo. Inclusive o placar.'],
    temas: [{ mat: 'POR' }]
  },
  {
    id: 'silogismo',
    nome: 'Esfinge Lógica',
    visual: v('E', '#ca8a04', { pele: '#d4a373', cabelo: '#713f12', chapeu: 'coroa' }),
    nivel: (n) => n + 2,
    provocacoes: ['Se você estudou, então acerta. Você não acertou… logo?', 'Todo A é B. Algum B é C. Decifra-me ou devoro-te!'],
    temas: [{ mat: 'RLE', areas: ['RL'], rotulo: 'Raciocínio Lógico' }, { mat: 'RLQ', areas: ['RL'] }]
  },
  {
    id: 'lgpd',
    nome: 'Agente LGPD',
    visual: v('L', '#475569', { pele: '#8d5524', cabelo: '#0f172a', chapeu: 'oculos' }),
    nivel: (n) => n + 1,
    provocacoes: ['Seus dados estão protegidos. Seu placar, nem tanto.', 'Consentimento livre, informado e inequívoco. Aceita o desafio?'],
    temas: [{ mat: 'ETI' }]
  },
  {
    id: 'scrum',
    nome: 'Scrum Master Ágil',
    visual: v('S', '#22c55e', { pele: '#f1c7a0', cabelo: '#78350f', chapeu: 'bone' }),
    nivel: (n) => n,
    provocacoes: ['Essa batalha cabe numa sprint de 3 questões.', 'Daily rápida: o que você estudou ontem?'],
    temas: [{ mat: 'ESP', areas: ['PDS'], rotulo: 'Proc. de Software' }]
  },
  {
    id: 'docker',
    nome: 'Baleia Docker',
    visual: v('B', '#3b82f6', { pele: '#bfdbfe', cabelo: '#1d4ed8', chapeu: 'capacete' }),
    nivel: (n) => n + 1,
    provocacoes: ['Na minha máquina funciona!', 'Vou te colocar num contêiner e mandar pra produção.'],
    temas: [{ mat: 'ESP', areas: ['NUV', 'DEV'], rotulo: 'Nuvem e DevOps' }]
  },
  {
    id: 'cobol',
    nome: 'Vovô COBOL',
    visual: v('C', '#78716c', { pele: '#f1c7a0', cabelo: '#f5f5f4', chapeu: 'oculos' }),
    nivel: (n) => n + 3,
    provocacoes: ['Já rodava o sistema do banco antes de você nascer.', 'PERFORM VITORIA UNTIL FIM-DA-BATALHA.'],
    temas: [{ mat: 'ESP', areas: ['PRG'], rotulo: 'Programação' }]
  },
  {
    id: 'bug',
    nome: 'Bug de Produção',
    visual: v('B', '#dc2626', { pele: '#fca5a5', cabelo: '#7f1d1d' }),
    nivel: (n) => Math.max(1, n - 1),
    provocacoes: ['Apareci sexta-feira às 17h55. Surpresa!', 'Ninguém testou isso, né?'],
    temas: [{ mat: 'ESP', areas: ['DEV', 'PDS'], rotulo: 'DevOps e Testes' }, { mat: 'INF' }]
  },
  {
    id: 'selic',
    nome: 'Taxa Selic',
    visual: v('T', '#0d9488', { pele: '#c68642', cabelo: '#134e4a', chapeu: 'boina' }),
    nivel: (n) => n + 2,
    provocacoes: ['Subo e desço a cada 45 dias. E você, sobe no ranking?', 'O Copom decidiu: você vai perder.'],
    temas: [{ mat: 'BAN' }, { mat: 'ATU' }]
  },
  {
    id: 'regencia',
    nome: 'Barão da Regência',
    visual: v('B', '#9333ea', { pele: '#f1c7a0', cabelo: '#3b0764', chapeu: 'coroa' }),
    nivel: (n) => n + 1,
    provocacoes: ['Quem assiste o filme… ou assiste ao filme?', 'Prefiro vencer do que perder. Errado! Prefiro vencer a perder.'],
    temas: [{ mat: 'POR' }]
  },
  {
    id: 'firewall',
    nome: 'Muralha Firewall',
    visual: v('F', '#ea580c', { pele: '#fed7aa', cabelo: '#7c2d12', chapeu: 'capacete' }),
    nivel: (n) => n + 2,
    provocacoes: ['Porta 443 liberada. A sua resposta, bloqueada.', 'Nenhum pacote passa sem conhecimento.'],
    temas: [{ mat: 'ESP', areas: ['RED', 'SRV'], rotulo: 'Redes' }, { mat: 'INF' }]
  },
  {
    id: 'cliente',
    nome: 'Cliente Apressado',
    visual: v('C', '#0284c7', { pele: '#e0ac69', cabelo: '#1e293b', chapeu: 'bone' }),
    nivel: (n) => Math.max(1, n - 2),
    provocacoes: ['Rápido que eu estou com o carro em fila dupla!', 'Quero falar com o gerente… depois de te vencer.'],
    temas: [{ mat: 'VEN' }]
  },
  {
    id: 'bacen',
    nome: 'Inspetor do Bacen',
    visual: v('I', '#1e3a8a', { pele: '#c68642', cabelo: '#111827', chapeu: 'formatura' }),
    nivel: (n) => n + 3,
    provocacoes: ['Resolução CMN em dia? Vou auditar suas respostas.', 'Sistema Financeiro Nacional: quem regula e quem fiscaliza?'],
    temas: [{ mat: 'BAN' }, { mat: 'ATU' }]
  },
  {
    id: 'api',
    nome: 'Senhorita API REST',
    visual: v('A', '#a855f7', { pele: '#f1c7a0', cabelo: '#581c87', chapeu: 'tiara' }),
    nivel: (n) => n,
    provocacoes: ['GET /vitoria → 200 OK. Para você: 404.', 'Stateless, mas eu lembro de cada erro seu.'],
    temas: [{ mat: 'ESP', areas: ['WEB', 'ARQ'], rotulo: 'Web e APIs' }]
  }
]

// Bots genéricos: nomes comuns, qualquer matéria (com o sorteio, como contra usuários)
BOTS.push(
  {
    id: 'g-carlos',
    nome: 'Carlos',
    visual: v('C', '#64748b', { pele: '#e0ac69', cabelo: '#1f2937' }),
    nivel: (n) => n,
    provocacoes: ['Estudo um pouco de tudo. Vamos ver o que a roleta escolhe!', 'Qualquer matéria, qualquer hora.']
  },
  {
    id: 'g-juliana',
    nome: 'Juliana',
    visual: v('J', '#ec4899', { pele: '#f1c7a0', cabelo: '#78350f' }),
    nivel: (n) => n + 1,
    provocacoes: ['Fiz o simulado completo ontem. Bora?', 'Deixa a sorte escolher a matéria!']
  },
  {
    id: 'g-marcos',
    nome: 'Marcos',
    visual: v('M', '#16a34a', { pele: '#8d5524', cabelo: '#111' }),
    nivel: (n) => Math.max(1, n - 1),
    provocacoes: ['Ainda estou revisando o edital todo… mas topo!', 'Uma de cada matéria, que tal?']
  },
  {
    id: 'g-fernanda',
    nome: 'Fernanda',
    visual: v('F', '#7c3aed', { pele: '#c68642', cabelo: '#1c1917' }),
    nivel: (n) => n + 2,
    provocacoes: ['Passei na última prova da FCC. Duvida?', 'Roleta girando, conhecimento valendo!']
  },
  {
    id: 'g-roberto',
    nome: 'Roberto',
    visual: v('R', '#0369a1', { pele: '#f1c7a0', cabelo: '#9ca3af' }),
    nivel: (n) => n + 1,
    provocacoes: ['Trabalho no banco há 20 anos. Pode vir qualquer matéria.', 'Calma e café: é assim que se estuda.']
  },
  {
    id: 'g-patricia',
    nome: 'Patrícia',
    visual: v('P', '#ea580c', { pele: '#e0ac69', cabelo: '#451a03' }),
    nivel: (n) => n,
    provocacoes: ['Meu caderno tem resumo de todas as matérias!', 'Que a roleta seja justa.']
  }
)

/** Bots que aparecem para este perfil: os temáticos só se o perfil tiver a matéria deles */
export function botsDoPerfil(cargo: Cargo): BotDef[] {
  return BOTS.filter((b) => !b.temas || !!temaDoBot(b, cargo))
}

export const botGenerico = (b: BotDef) => !b.temas

/** Matéria (e áreas) do bot temático no perfil do jogador */
export function temaDoBot(b: BotDef, cargo: Cargo): { mc: MateriaCargo; areas?: string[]; rotulo: string } | null {
  for (const t of b.temas ?? []) {
    const mc = cargo.materias.find((m) => m.id === t.mat)
    if (mc) return { mc, areas: t.areas, rotulo: t.rotulo ?? mc.curto }
  }
  return null
}

export const botPorId = (id: string) => BOTS.find((b) => b.id === id) ?? DINAMICOS.get(id)

/* ------------------------------------------------------------------ */
/* Bots gerados na hora (a Arena vai renovando quem está lá)           */
/* ------------------------------------------------------------------ */
const DINAMICOS = new Map<string, BotDef>()
let seqBot = 0
const um = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)]

const NOMES_M = ['Lucas', 'Rafael', 'Thiago', 'Bruno', 'Diego', 'Felipe', 'Gustavo', 'Henrique', 'Igor', 'João', 'Leonardo', 'Mateus', 'Otávio', 'Pedro', 'Renan', 'Samuel', 'Vinícius', 'Wagner', 'Caio', 'Davi', 'Enzo', 'Fábio', 'Hugo', 'Murilo']
const NOMES_F = ['Ana', 'Beatriz', 'Camila', 'Daniela', 'Eduarda', 'Gabriela', 'Helena', 'Isabela', 'Larissa', 'Mariana', 'Natália', 'Olívia', 'Priscila', 'Renata', 'Sofia', 'Tatiana', 'Vitória', 'Yasmin', 'Aline', 'Bianca', 'Clara', 'Lívia', 'Manuela', 'Rebeca']
const APELIDOS_M = ['o Concurseiro', 'o Madrugador', 'o do Resumo', 'o Calmo', 'o Veterano', 'o Novato', 'o Revisor', 'o Café Forte', 'o Simulador', 'o Persistente']
const APELIDOS_F = ['a Concurseira', 'a Madrugadora', 'a do Resumo', 'a Calma', 'a Veterana', 'a Novata', 'a Revisora', 'a Café Forte', 'a Simuladora', 'a Persistente']
const TITULOS_M = ['Prof.', 'Mestre', 'Dr.', 'Monitor', 'Seu']
const TITULOS_F = ['Profa.', 'Mestra', 'Dra.', 'Monitora', 'Dona']
const PELES = ['#f1c7a0', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a0673e']
const CABELOS = ['#111827', '#1c1917', '#451a03', '#78350f', '#9ca3af', '#e5e7eb', '#b45309', '#7c2d12', '#581c87', '#0f766e']
const CAMISAS = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#14b8a6', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#ec4899', '#64748b']
const CHAPEUS: Chapeu[] = [null, null, null, 'bone', 'oculos', 'boina', 'tiara', 'capacete', 'formatura']
const FALAS_GENERICAS = [
  'Cheguei agora na Arena. Quer testar a sorte?',
  'A roleta escolhe a matéria, eu escolho vencer!',
  'Fiz 40 questões hoje. Mais 3 com você?',
  'Dizem que ninguém me vence no misto…',
  'Bora? Quem perder revisa o edital inteiro!'
]
const FALAS_TEMA = [
  'Só pergunto de {m}. Estudou?',
  '{m} é a minha especialidade. Duvido você acertar 2!',
  'Hoje o assunto é {m}, do começo ao fim.',
  'Vim treinar {m}. Topa?',
  'Me disseram que você manda bem em {m}… veremos!'
]
const FALAS_MONSTRO = ['Grrr… {m}!', 'Eu me alimento de erros de {m}!', 'Ninguém passa por mim sem saber {m}!', 'Blub blub… questões de {m}!']

/** Cria um bot novo (pessoa com nome sorteado ou monstrinho), de matéria do perfil ou misto */
export function gerarBot(cargo: Cargo): BotDef {
  const id = `d${++seqBot}-${Math.random().toString(36).slice(2, 6)}`
  const delta = Math.floor(Math.random() * 6) - 2
  const nivel = (n: number) => Math.max(1, n + delta)
  const mc = um(cargo.materias)
  const tipo = Math.random()
  let b: BotDef
  if (tipo < 0.3) {
    // monstrinho de matéria
    const d = sortearInimigo()
    b = {
      id,
      nome: d.nome,
      visual: { inicial: d.nome[0], cor: d.visual.cor, bot: true, monstro: { ...d.visual, tam: 1.15 } },
      nivel,
      provocacoes: [um(FALAS_MONSTRO).replace('{m}', mc.curto)],
      temas: [{ mat: mc.id }]
    }
  } else {
    const fem = Math.random() < 0.5
    const nome = um(fem ? NOMES_F : NOMES_M)
    const tema = tipo < 0.72
    const visual: Visual = {
      inicial: nome[0],
      cor: tema && Math.random() < 0.5 ? mc.cor : um(CAMISAS),
      pele: um(PELES),
      cabelo: um(CABELOS),
      chapeu: um(CHAPEUS),
      bot: true
    }
    b = tema
      ? { id, nome: `${um(fem ? TITULOS_F : TITULOS_M)} ${nome}`, visual, nivel, provocacoes: [um(FALAS_TEMA).replace('{m}', mc.curto)], temas: [{ mat: mc.id }] }
      : { id, nome: `${nome}, ${um(fem ? APELIDOS_F : APELIDOS_M)}`, visual, nivel, provocacoes: [um(FALAS_GENERICAS)] }
  }
  DINAMICOS.set(id, b)
  return b
}

/* ------------------------------------------------------------------ */
/* Questões                                                            */
/* ------------------------------------------------------------------ */
export interface QuestaoBatalha {
  id: string
  ordem: number[]
  materia: string // nome curto da matéria (para a roleta e o selo)
  cor: string
}

/** Questões de uma matéria do perfil (opcionalmente só de uma área) */
export function poolMateria(questions: Question[], mc: MateriaCargo, area?: string): Question[] {
  return questions.filter((q) => pertence(q, mc) && (!area || q.area === area))
}

/* Tamanho do texto: nas batalhas o tempo é curto, então questões enormes ficam de fora e as menores
   saem com mais frequência. Tamanho = texto de apoio + enunciado + alternativas (em caracteres).
   No banco (dez/2026): mediana ~450, 75% até ~610, 90% até ~940. O limite de 900 deixa ~89% das questões. */
export const LIMITE_TEXTO_BATALHA = 900
export const tamanhoDa = (q: Question) => (q.t?.length ?? 0) + q.q.length + q.o.reduce((s, o) => s + o.length, 0)
// peso cai com o tamanho: 200 car. ≈ 2,4× mais chance que 450 e ≈ 6× mais que 900
const pesoTamanho = (q: Question) => 1 / (1 + tamanhoDa(q) / 250) ** 2
/** Embaralha com peso (as menores tendem a vir primeiro) */
function embaralharCurtas(l: Question[]): Question[] {
  return l
    .map((q) => ({ q, k: Math.random() ** (1 / pesoTamanho(q)) }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.q)
}

/** Sorteia n questões para batalha: só até o limite de tamanho (se faltar, as menores das grandes),
 *  preferindo as que a pessoa ainda não acertou e, entre elas, as de texto menor */
export function sortear(pool: Question[], n: number, acertadas: Set<string>, excluir: Set<string> = new Set()): Question[] {
  const livres = pool.filter((q) => !excluir.has(q.id))
  const curtas = livres.filter((q) => tamanhoDa(q) <= LIMITE_TEXTO_BATALHA)
  const base =
    curtas.length >= n
      ? curtas
      : [...curtas, ...livres.filter((q) => tamanhoDa(q) > LIMITE_TEXTO_BATALHA).sort((a, b) => tamanhoDa(a) - tamanhoDa(b)).slice(0, n - curtas.length)]
  const ineditas = embaralharCurtas(base.filter((q) => !acertadas.has(q.id)))
  const repetidas = embaralharCurtas(base.filter((q) => acertadas.has(q.id)))
  return [...ineditas, ...repetidas].slice(0, n)
}

/* Sorteio da matéria: todas com a mesma chance, menos Raciocínio Lógico (60% da chance das outras) */
export const pesoMateria = (mc: MateriaCargo) => (mc.id === 'RLE' || mc.id === 'RLQ' ? 0.6 : 1)

export function escolherComPeso<T>(l: T[], peso: (x: T) => number): T | undefined {
  const total = l.reduce((s, x) => s + peso(x), 0)
  let r = Math.random() * total
  for (const x of l) {
    r -= peso(x)
    if (r <= 0) return x
  }
  return l[l.length - 1]
}

export function paraBatalha(q: Question, cargo: Cargo): QuestaoBatalha {
  const mc = materiaDaQuestao(q, cargo)
  return { id: q.id, ordem: randomOrder(), materia: mc?.curto ?? q.m, cor: mc?.cor ?? '#60a5fa' }
}

/** Batalha na Arena contra bot genérico: cada rodada de uma matéria sorteada do perfil
 *  (com peso; evita repetir matéria na mesma batalha enquanto houver outras) */
export function questoesArena(questions: Question[], cargo: Cargo, acertadas: Set<string>, n = 3): QuestaoBatalha[] {
  const usadas = new Set<string>()
  const materiasUsadas = new Set<string>()
  const out: QuestaoBatalha[] = []
  for (let k = 0; out.length < n && k < n * 6; k++) {
    const novas = cargo.materias.filter((m) => !materiasUsadas.has(m.id))
    const mc = escolherComPeso(novas.length ? novas : cargo.materias, pesoMateria)
    if (!mc) break
    materiasUsadas.add(mc.id)
    const [q] = sortear(poolMateria(questions, mc), 1, acertadas, usadas)
    if (!q) continue
    usadas.add(q.id)
    out.push(paraBatalha(q, cargo))
  }
  return out
}

/** Uma questão de uma matéria escolhida pelo nome curto (estrela coringa) */
export function questaoDaMateria(questions: Question[], cargo: Cargo, curto: string, acertadas: Set<string>, excluir: Set<string>): QuestaoBatalha | null {
  const mc = cargo.materias.find((m) => m.curto === curto)
  if (!mc) return null
  const [q] = sortear(poolMateria(questions, mc), 1, acertadas, excluir)
  return q ? paraBatalha(q, cargo) : null
}

/** Batalha contra bot temático: as 3 questões da matéria dele */
export function questoesDoTema(questions: Question[], cargo: Cargo, b: BotDef, acertadas: Set<string>, n = 3): { qs: QuestaoBatalha[]; rotulo: string } | null {
  const t = temaDoBot(b, cargo)
  if (!t) return null
  const pool = poolMateria(questions, t.mc).filter((q) => !t.areas || t.areas.includes(q.area))
  const qs = sortear(pool, n, acertadas).map((q) => ({ ...paraBatalha(q, cargo), materia: t.rotulo }))
  return { qs, rotulo: t.rotulo }
}

/** Matérias (do perfil de quem desafiou) que também existem no perfil do desafiado */
export function materiasEmComum(questions: Question[], a: Cargo, b: Cargo): { mc: MateriaCargo; pool: Question[] }[] {
  return a.materias
    .map((mc) => ({ mc, pool: poolMateria(questions, mc).filter((q) => !!materiaDaQuestao(q, b)) }))
    .filter((x) => x.pool.length > 0)
}
