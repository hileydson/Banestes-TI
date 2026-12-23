import { calcZeradas, mesmasZeradas } from './zeradas'
import { recentesDoHistorico, registrarResposta } from './aproveitamento'
import { cargoDoPerfil, type Cargo, type CargoId } from './cargos'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { getBackend, type Backend } from './backend'
import { loadQuestions, getQuestion, aplicarAjustes, type Question } from './questions'
import { gravarCache, lerCache } from './ajustes'
import type { MateriaId } from './materias'
import { emptyProfile, type AppUser, type Attempt, type EstudoState, type JogoStats, type Profile, type Progress, type QuickTestState, type Salvas, type Score } from './types'

interface SessionCtx {
  ready: boolean
  authReady: boolean
  reconectando: boolean
  backend: Backend | null
  user: AppUser | null
  inativo: boolean // acesso desativado pelo administrador
  profile: Profile | null
  progress: Progress
  questions: Question[]
  setNickname(n: string, cargo: CargoId): Promise<void>
  cargo: Cargo
  setCargo(c: CargoId): Promise<void>
  record(tipo: Attempt['tipo'], respostas: Resposta[], extra?: Partial<Attempt>): Promise<Attempt>
  reloadProfile(): Promise<void>
  reloadAjustes(): Promise<void>
  bumpQuickStarts(): Promise<number>
  quickTest: QuickTestState | null
  saveQuickTest(t: QuickTestState | null): Promise<void>
  materiaTest: QuickTestState | null
  saveMateriaTest(t: QuickTestState | null): Promise<void>
  realTest: QuickTestState | null
  saveRealTest(t: QuickTestState | null): Promise<void>
  estudo: EstudoState
  updateEstudo(fn: (e: EstudoState) => EstudoState): Promise<void>
  salvas: Salvas
  alternarSalva(id: string, ordem: number[]): Promise<void> // salva a questão ou tira da lista
  atualizarJogo(fn: (j: JogoStats) => JogoStats): Promise<void> // itens e Super Banestes Bros do jogo
}

export interface Resposta {
  id: string
  marcada: number | undefined // índice ORIGINAL marcado
}

const Ctx = createContext<SessionCtx>(null as unknown as SessionCtx)
export const useSession = () => useContext(Ctx)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [backend, setBackend] = useState<Backend | null>(null)
  const [user, setUser] = useState<AppUser | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [inativo, setInativo] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [progress, setProgress] = useState<Progress>({ correct: [], wrongCount: {} })
  // perfil mais recente (o jogo grava itens e batalhas em sequência, sem esperar a tela redesenhar)
  const profileRef = useRef(profile)
  profileRef.current = profile
  const progressRef = useRef(progress)
  progressRef.current = progress
  // gravações do perfil feitas pelo jogo saem uma de cada vez, cada uma sobre o resultado da anterior
  const fila = useRef<Promise<unknown>>(Promise.resolve())
  const naFila = <R,>(fn: () => Promise<R>): Promise<R> => {
    const r = fila.current.then(fn, fn)
    fila.current = r.catch(() => {})
    return r
  }
  const [questions, setQuestions] = useState<Question[]>([])
  const [dataReady, setDataReady] = useState(false)
  const [reconectando, setReconectando] = useState(false)
  const [quickTest, setQuickTest] = useState<QuickTestState | null>(null)
  const [materiaTest, setMateriaTest] = useState<QuickTestState | null>(null)
  const [realTest, setRealTest] = useState<QuickTestState | null>(null)
  const [estudo, setEstudo] = useState<EstudoState>({ entendidos: {}, pausa: null })
  const estudoRef = useRef(estudo)
  estudoRef.current = estudo
  const [salvas, setSalvas] = useState<Salvas>({})
  const salvasRef = useRef(salvas)
  salvasRef.current = salvas

  useEffect(() => {
    let unsub = () => {}
    getBackend().then((b) => {
      setBackend(b)
      unsub = b.onAuthChange((u) => {
        // só troca o usuário se ele realmente mudou (evita recarregar tudo à toa)
        setUser((prev) => (prev?.uid === u?.uid ? prev : u))
        setAuthReady(true)
      })
    })
    loadQuestions().then(setQuestions)
    return () => unsub()
  }, [])

  // Ajustes do banco feitos pelo administrador: usa a cópia do aparelho na hora e atualiza pela rede
  const reloadAjustes = useCallback(async () => {
    if (!backend) return
    const lista = await backend.listAjustes()
    gravarCache(lista)
    setQuestions(aplicarAjustes(lista))
  }, [backend])
  useEffect(() => {
    if (!backend || !user) return
    const guardados = lerCache()
    if (guardados.length) loadQuestions().then(() => setQuestions(aplicarAjustes(guardados)))
    loadQuestions()
      .then(() => reloadAjustes())
      .catch(() => {})
  }, [backend, user, reloadAjustes])

  useEffect(() => {
    if (!backend) return
    if (!user) {
      setProfile(null)
      setDataReady(authReady)
      return
    }
    setDataReady(false)
    setReconectando(false)
    setInativo(false)
    let cancelado = false
    let timer: ReturnType<typeof setTimeout> | undefined
    // Se a conexão falhar (ex.: aba voltando de suspensão), tenta de novo em vez de tratar como “sem perfil”
    const carregar = async (tentativa: number) => {
      // se a consulta falhar (sem internet, regras ainda não publicadas), o acesso segue normal
      const bloqueado = await backend.estaInativo(user.uid).catch(() => false)
      if (cancelado) return
      if (bloqueado) {
        // nem carrega os dados: as regras do banco recusam a conta inativa
        setInativo(true)
        setProfile(null)
        setDataReady(true)
        return
      }
      Promise.all([backend.getProfile(user.uid), backend.getProgress(user.uid), backend.getQuickTest(user.uid), backend.getQuickTest(user.uid, 'materia'), backend.getQuickTest(user.uid, 'real'), backend.getEstudo(user.uid), backend.getSalvas(user.uid)])
        .then(([p, pr, qt, mt, rt, es, sv]) => {
          if (cancelado) return
          setProfile(p)
          setQuickTest(qt)
          setMateriaTest(mt)
          setRealTest(rt)
          setEstudo(es)
          setSalvas(sv)
          setProgress({ correct: pr.correct ?? [], wrongCount: pr.wrongCount ?? {}, quickStarts: pr.quickStarts ?? 0 })
          setReconectando(false)
          setDataReady(true)
        })
        .catch(() => {
          if (cancelado) return
          setReconectando(true)
          timer = setTimeout(() => carregar(tentativa + 1), Math.min(2000 * (tentativa + 1), 10000))
        })
    }
    carregar(0)
    return () => {
      cancelado = true
      if (timer) clearTimeout(timer)
    }
  }, [backend, user, authReady])

  // Mantém o selo de “matéria zerada” coerente com o banco atual (ex.: novas questões adicionadas)
  useEffect(() => {
    if (!backend || !profile || !dataReady || !questions.length) return
    const z = calcZeradas(questions, progress.correct, cargoDoPerfil(profile))
    if (mesmasZeradas(profile.zeradas, z)) return
    const p = { ...profile, zeradas: z }
    setProfile(p)
    backend.saveProfile(p).catch(() => {})
  }, [backend, profile, progress, questions, dataReady])

  // Aproveitamento recente (últimas 10 por matéria): quem já tinha respostas antes da mudança ganha o
  // histórico montado a partir dos testes e provas salvos, uma única vez
  const migrando = useRef(false)
  useEffect(() => {
    if (!backend || !user || !profile || !dataReady || profile.recentes || migrando.current) return
    migrando.current = true
    backend
      .listAttempts(user.uid)
      .then((attempts) => {
        setProfile((atual) => {
          if (!atual || atual.recentes) return atual
          const p = { ...atual, recentes: recentesDoHistorico(atual, attempts) }
          backend.saveProfile(p).catch(() => {})
          return p
        })
      })
      .catch(() => {})
      .finally(() => {
        migrando.current = false
      })
  }, [backend, user, profile, dataReady])

  const reloadProfile = useCallback(async () => {
    if (!backend || !user) return
    setProfile(await backend.getProfile(user.uid))
  }, [backend, user])

  const setNickname = useCallback(
    async (n: string, cargo: CargoId) => {
      if (!backend || !user) return
      // Nunca recria um perfil zerado: confere no servidor se ele já existe
      const atual = profile ?? (await backend.getProfile(user.uid))
      const p = atual ? { ...atual, nickname: n, cargo } : emptyProfile(user.uid, n, cargo)
      await backend.saveProfile(p)
      setProfile(p)
    },
    [backend, user, profile]
  )

  const record = useCallback(
    (tipo: Attempt['tipo'], respostas: Resposta[], extra: Partial<Attempt> = {}) => naFila(async () => {
      const profile = profileRef.current
      const progress = progressRef.current
      if (!backend || !user || !profile) throw new Error('Sem sessão')
      const p: Profile = structuredClone(profile)
      const pr: Progress = { ...progress, correct: [...progress.correct], wrongCount: { ...progress.wrongCount } }
      const correctSet = new Set(pr.correct)
      const recentes = (p.recentes ??= {})
      const porMateria: Partial<Record<MateriaId, Score>> = {}
      let acertos = 0
      for (const r of respostas) {
        const q = getQuestion(r.id)
        if (!q) continue
        const ok = r.marcada === q.c
        registrarResposta(recentes, q, ok)
        const sm = (p.stats[q.m] ??= { a: 0, e: 0 })
        const sa = (p.areaStats[q.area] ??= { a: 0, e: 0 })
        const am = (porMateria[q.m] ??= { a: 0, e: 0 })
        if (ok) {
          acertos++
          sm.a++
          sa.a++
          am.a++
          correctSet.add(q.id)
        } else {
          sm.e++
          sa.e++
          am.e++
          pr.wrongCount[q.id] = (pr.wrongCount[q.id] ?? 0) + 1
        }
      }
      pr.correct = [...correctSet]
      p.zeradas = calcZeradas(questions, correctSet, cargoDoPerfil(p))
      p.pontos += acertos
      if (tipo === 'teste') p.testes += 1
      if (tipo === 'jogo' && extra.batalha) {
        const b = extra.batalha
        const j = (p.jogo ??= { v: 0, d: 0, pv: 0, pd: 0 })
        if (b.venceu === true) j.v++
        if (b.venceu === false) j.d++
        if (b.pvp && b.venceu === true) j.pv++
        if (b.pvp && b.venceu === false) j.pd++
        if (b.guardiao && b.venceu) (j.guardioes ??= {})[b.guardiao] = (j.guardioes[b.guardiao] ?? 0) + 1
        if (b.estrelasUsadas || b.estrelaGanha) j.estrelas = Math.max(0, (j.estrelas ?? 0) - (b.estrelasUsadas ?? 0) + (b.estrelaGanha ? 1 : 0))
      }
      if (tipo === 'prova') {
        p.provas += 1
        const nota = extra.nota ?? 0
        p.somaNotasProvas = Math.round((p.somaNotasProvas + nota) * 100) / 100
        p.melhorNotaProva = Math.max(p.melhorNotaProva, nota)
        p.ultimaNotaProva = nota
      }
      const attempt: Attempt = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tipo,
        data: Date.now(),
        total: respostas.length,
        acertos,
        porMateria,
        cargo: cargoDoPerfil(p).id,
        ...extra
      }
      await Promise.all([backend.saveProfile(p), backend.saveProgress(user.uid, pr), backend.addAttempt(user.uid, attempt)])
      profileRef.current = p
      progressRef.current = pr
      setProfile(p)
      setProgress(pr)
      return attempt
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend, user, questions]
  )

  const atualizarJogo = useCallback(
    (fn: (j: JogoStats) => JogoStats) => naFila(async () => {
      const atual = profileRef.current
      if (!backend || !atual) return
      const p: Profile = { ...atual, jogo: fn(structuredClone(atual.jogo ?? { v: 0, d: 0, pv: 0, pd: 0 })) }
      // na tela na hora (itens aparecem ao pegar); se a gravação falhar, fica para a próxima
      profileRef.current = p
      setProfile(p)
      await backend.saveProfile(p).catch(() => {})
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend]
  )

  const bumpQuickStarts = useCallback(async () => {
    const n = (progress.quickStarts ?? 0) + 1
    const pr: Progress = { ...progress, quickStarts: n }
    setProgress(pr)
    if (backend && user) await backend.saveProgress(user.uid, pr).catch(() => {})
    return n
  }, [backend, user, progress])

  const saveQuickTest = useCallback(
    async (t: QuickTestState | null) => {
      const v = t ? { ...t, updatedAt: Date.now() } : null
      setQuickTest(v)
      if (backend && user) await backend.saveQuickTest(user.uid, v).catch(() => {})
    },
    [backend, user]
  )

  // Estudo: aplica a mudança sobre o estado mais recente e grava na conta
  const updateEstudo = useCallback(
    async (fn: (e: EstudoState) => EstudoState) => {
      const novo = fn(estudoRef.current)
      estudoRef.current = novo
      setEstudo(novo)
      if (backend && user) await backend.saveEstudo(user.uid, novo).catch(() => {})
    },
    [backend, user]
  )

  const alternarSalva = useCallback(
    async (id: string, ordem: number[]) => {
      const valor = salvasRef.current[id] ? null : { em: Date.now(), ordem }
      const novo = { ...salvasRef.current }
      if (valor) novo[id] = valor
      else delete novo[id]
      salvasRef.current = novo
      setSalvas(novo)
      if (backend && user) await backend.setSalva(user.uid, id, valor).catch(() => {})
    },
    [backend, user]
  )

  // Troca o perfil (cargo): os testes pausados eram do outro perfil e são descartados; as provas ficam guardadas por perfil
  const setCargo = useCallback(
    async (c: CargoId) => {
      if (!backend || !user || !profile) return
      const novo = cargoDoPerfil({ cargo: c })
      const p: Profile = { ...profile, cargo: c, zeradas: calcZeradas(questions, progress.correct, novo) }
      await backend.saveProfile(p)
      setProfile(p)
      setQuickTest(null)
      setMateriaTest(null)
      setRealTest(null)
      await Promise.all([
        backend.saveQuickTest(user.uid, null),
        backend.saveQuickTest(user.uid, null, 'materia'),
        backend.saveQuickTest(user.uid, null, 'real')
      ]).catch(() => {})
    },
    [backend, user, profile, questions, progress]
  )

  const saveMateriaTest = useCallback(
    async (t: QuickTestState | null) => {
      const v = t ? { ...t, updatedAt: Date.now() } : null
      setMateriaTest(v)
      if (backend && user) await backend.saveQuickTest(user.uid, v, 'materia').catch(() => {})
    },
    [backend, user]
  )

  const saveRealTest = useCallback(
    async (t: QuickTestState | null) => {
      const v = t ? { ...t, updatedAt: Date.now() } : null
      setRealTest(v)
      if (backend && user) await backend.saveQuickTest(user.uid, v, 'real').catch(() => {})
    },
    [backend, user]
  )

  return (
    <Ctx.Provider
      value={{
        ready: authReady && dataReady && questions.length > 0,
        authReady,
        reconectando,
        backend,
        user,
        inativo,
        profile,
        progress,
        questions,
        setNickname,
        cargo: cargoDoPerfil(profile),
        setCargo,
        record,
        reloadProfile,
        reloadAjustes,
        bumpQuickStarts,
        quickTest,
        saveQuickTest,
        materiaTest,
        saveMateriaTest,
        realTest,
        saveRealTest,
        estudo,
        updateEstudo,
        salvas,
        alternarSalva,
        atualizarJogo
      }}
    >
      {children}
    </Ctx.Provider>
  )
}
