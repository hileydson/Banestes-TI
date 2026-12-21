import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { CheckCircle2, FileUp, Search, ShieldCheck, Trash2 } from 'lucide-react'
import { useSession } from '../lib/session'
import { ehAdmin, limpar, validarAjuste, type Ajuste } from '../lib/ajustes'
import { getQuestion, questaoOriginal } from '../lib/questions'
import AdminUsuarios from '../components/AdminUsuarios'

interface Item {
  ajuste: Ajuste
  tipo: 'nova' | 'altera' | 'inativa' | 'reativa'
  detalhe: string
  erros: string[]
  completo: boolean
}

const OBRIGATORIOS = ['m', 's', 'q', 'o', 'c', 'e', 'x']

// Lê o texto (um objeto ou uma lista de objetos) e confere cada ajuste contra o banco atual
function analisar(texto: string): { itens: Item[]; erro?: string } {
  let dados: unknown
  try {
    dados = JSON.parse(texto)
  } catch (e) {
    return { itens: [], erro: 'JSON inválido: ' + (e as Error).message }
  }
  const lista = Array.isArray(dados) ? dados : [dados]
  if (!lista.length) return { itens: [], erro: 'Nenhuma questão no texto.' }
  const vistos = new Set<string>()
  const itens = lista.map((raw): Item => {
    const a = (raw ?? {}) as Ajuste
    const atual = typeof a.id === 'string' ? getQuestion(a.id) : undefined
    const erros = validarAjuste(a, atual)
    if (typeof a.id === 'string') {
      if (vistos.has(a.id)) erros.push('id repetido na lista')
      vistos.add(a.id)
    }
    const completo = OBRIGATORIOS.every((k) => (a as Record<string, unknown>)[k] !== undefined)
    if (!atual && !completo && !erros.length) erros.push('questão nova precisa ter todos os campos (m, s, q, o, c, e, x)')
    let tipo: Item['tipo'] = atual ? 'altera' : 'nova'
    let detalhe = ''
    if (atual) {
      const campos = Object.keys(a).filter((k) => k !== 'id' && JSON.stringify((a as Record<string, unknown>)[k]) !== JSON.stringify((atual as unknown as Record<string, unknown>)[k]))
      detalhe = campos.length ? campos.join(', ') : 'sem diferenças'
      if (campos.length === 1 && campos[0] === 'inativa') tipo = a.inativa ? 'inativa' : 'reativa'
    } else detalhe = 'questão nova'
    return { ajuste: limpar(a), tipo, detalhe, erros, completo }
  })
  return { itens }
}

export default function Admin() {
  const { user, backend, questions, reloadAjustes } = useSession()
  const [texto, setTexto] = useState('')
  const [itens, setItens] = useState<Item[] | null>(null)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [busca, setBusca] = useState('')
  const [ids, setIds] = useState('')
  const [motivo, setMotivo] = useState('')
  const [publicados, setPublicados] = useState<Ajuste[] | null>(null)

  const carregarPublicados = () =>
    backend
      ?.listAjustes()
      .then((l) => setPublicados(l.sort((a, b) => a.id.localeCompare(b.id))))
      .catch(() => setPublicados([]))
  useEffect(() => {
    carregarPublicados()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend])

  const resumo = useMemo(() => {
    const por = { nova: 0, altera: 0, inativa: 0, reativa: 0 }
    publicados?.forEach((a) => {
      if (!questaoOriginal(a.id)) por.nova++
      else if (Object.keys(a).length === 2 && 'inativa' in a) por[a.inativa ? 'inativa' : 'reativa']++
      else por.altera++
    })
    return por
  }, [publicados])

  if (!ehAdmin(user)) return <Navigate to="/" replace />

  const limparMsgs = () => {
    setErro('')
    setOk('')
  }

  const conferir = () => {
    limparMsgs()
    const r = analisar(texto)
    if (r.erro) setErro(r.erro)
    setItens(r.erro ? null : r.itens)
  }

  const lerArquivo = async (f?: File) => {
    if (!f) return
    limparMsgs()
    setTexto(await f.text())
    setItens(null)
  }

  const carregarQuestao = () => {
    limparMsgs()
    const q = getQuestion(busca.trim())
    if (!q) return setErro(`Questão “${busca.trim()}” não encontrada.`)
    const { area: _area, ...raw } = q
    void _area
    setTexto(JSON.stringify(raw, null, 2))
    setItens(null)
  }

  const enviar = async (lista: Ajuste[], mesclar: boolean) => {
    if (!backend || !lista.length) return
    await backend.saveAjustes(lista, mesclar)
  }

  const publicar = async () => {
    if (!itens || itens.some((i) => i.erros.length)) return
    limparMsgs()
    setOcupado(true)
    try {
      // questão completa substitui o ajuste anterior; trecho (id + campos) é mesclado ao que já existe
      await enviar(itens.filter((i) => i.completo).map((i) => i.ajuste), false)
      await enviar(itens.filter((i) => !i.completo).map((i) => i.ajuste), true)
      await reloadAjustes()
      await carregarPublicados()
      setOk(`${itens.length} ajuste(s) publicado(s). Todos os usuários passam a ver ao abrir o app.`)
      setTexto('')
      setItens(null)
    } catch (e) {
      setErro((e as Error).message || 'Não foi possível publicar.')
    } finally {
      setOcupado(false)
    }
  }

  const mudarAtivas = async (ativar: boolean) => {
    limparMsgs()
    const lista = ids
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (!lista.length) return setErro('Informe ao menos um id de questão.')
    const inexistentes = lista.filter((id) => !getQuestion(id))
    if (inexistentes.length) return setErro(`Ids não encontrados: ${inexistentes.join(', ')}`)
    if (!ativar && !motivo.trim()) return setErro('Informe o motivo da inativação.')
    setOcupado(true)
    try {
      await enviar(
        lista.map((id) => ({ id, inativa: ativar ? '' : motivo.trim() })),
        true
      )
      await reloadAjustes()
      await carregarPublicados()
      setOk(`${lista.length} questão(ões) ${ativar ? 'reativada(s)' : 'inativada(s)'}.`)
      setIds('')
    } catch (e) {
      setErro((e as Error).message || 'Não foi possível salvar.')
    } finally {
      setOcupado(false)
    }
  }

  const remover = async (id: string) => {
    if (!backend) return
    limparMsgs()
    setOcupado(true)
    try {
      await backend.deleteAjuste(id)
      await reloadAjustes()
      await carregarPublicados()
      setOk(`Ajuste de ${id} removido: a questão volta a ser a do app.`)
    } catch (e) {
      setErro((e as Error).message || 'Não foi possível remover.')
    } finally {
      setOcupado(false)
    }
  }

  const invalidos = itens?.some((i) => i.erros.length)

  return (
    <div className="config admin">
      <h2 className="page-title">
        <ShieldCheck /> Administração
      </h2>
      <p className="muted small">
        Só a sua conta vê esta tela. O que for publicado aqui vale para todos os usuários na próxima vez que abrirem o app, sem precisar publicar uma nova versão.
        Banco atual: <b>{questions.length}</b> questões ativas.
      </p>

      {erro && <div className="alert error">{erro}</div>}
      {ok && (
        <div className="alert ok">
          <CheckCircle2 size={16} style={{ verticalAlign: '-3px' }} /> {ok}
        </div>
      )}

      <div className="glass config-card">
        <h3>
          <FileUp size={18} /> Enviar questões ou correções
        </h3>
        <p className="muted small">
          Cole um JSON (uma questão ou uma lista) ou escolha um arquivo. Questão <b>nova</b> precisa de todos os campos (id, m, a, s, q, o, c, e, x). Para <b>corrigir</b> uma que já existe,
          basta enviar o <code>id</code> e os campos que mudam (ou carregue a questão abaixo e edite). Para apagar um campo opcional (t, r, rc), envie-o vazio: <code>""</code>.
        </p>
        <div className="admin-linha">
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="id da questão, ex.: R-G077-Q31" onKeyDown={(e) => e.key === 'Enter' && carregarQuestao()} />
          <button className="btn ghost sm" onClick={carregarQuestao}>
            <Search size={14} /> Carregar
          </button>
        </div>
        <textarea
          className="admin-json"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value)
            setItens(null)
          }}
          placeholder='[{"id": "...", "m": "ESP", "a": "BD", "s": "Assunto", "q": "Enunciado", "o": ["A","B","C","D","E"], "c": 0, "e": "Explicação", "x": ["...","...","...","...","..."]}]'
          spellCheck={false}
        />
        <div className="admin-linha">
          <label className="btn ghost sm">
            Escolher arquivo .json
            <input type="file" accept=".json,application/json" hidden onChange={(e) => lerArquivo(e.target.files?.[0])} />
          </label>
          <button className="btn primary sm" disabled={!texto.trim()} onClick={conferir}>
            Conferir
          </button>
        </div>

        {itens && (
          <div className="admin-lista">
            {itens.map((i, k) => (
              <div key={k} className={'admin-item' + (i.erros.length ? ' erro' : '')}>
                <b>{i.ajuste.id ?? '(sem id)'}</b> <span className={'tag ' + i.tipo}>{i.tipo}</span>
                <small className="muted"> {i.detalhe}</small>
                {i.erros.map((e, j) => (
                  <div key={j} className="alert error small">
                    {e}
                  </div>
                ))}
              </div>
            ))}
            <button className="btn success big" disabled={ocupado || invalidos} onClick={publicar}>
              {ocupado ? 'Publicando…' : invalidos ? 'Corrija os erros para publicar' : `Publicar ${itens.length} ajuste(s) para todos`}
            </button>
          </div>
        )}
      </div>

      <div className="glass config-card">
        <h3>Inativar ou reativar questões</h3>
        <p className="muted small">Inativa sai do sorteio e das contagens de todos; o histórico de quem já respondeu continua. Informe um ou mais ids (separados por espaço, vírgula ou linha).</p>
        <textarea className="admin-json curta" value={ids} onChange={(e) => setIds(e.target.value)} placeholder="R-G077-Q31 R-G077-Q32 …" spellCheck={false} />
        <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (obrigatório para inativar)" />
        <div className="admin-linha">
          <button className="btn danger sm" disabled={ocupado} onClick={() => mudarAtivas(false)}>
            Inativar
          </button>
          <button className="btn ghost sm" disabled={ocupado} onClick={() => mudarAtivas(true)}>
            Reativar
          </button>
        </div>
      </div>

      <AdminUsuarios />

      <div className="glass config-card">
        <h3>Ajustes publicados</h3>
        {publicados === null ? (
          <p className="muted small">Carregando…</p>
        ) : !publicados.length ? (
          <p className="muted small">Nenhum ajuste publicado: todos usam o banco que está no app.</p>
        ) : (
          <>
            <p className="muted small">
              {resumo.nova} nova(s) · {resumo.altera} alterada(s) · {resumo.inativa} inativada(s) · {resumo.reativa} reativada(s)
            </p>
            <div className="admin-lista">
              {publicados.map((a) => (
                <div key={a.id} className="admin-item">
                  <div>
                    <b>{a.id}</b> <small className="muted">{getQuestion(a.id)?.s ?? a.s ?? ''}</small>
                    {'inativa' in a && a.inativa && <div className="muted small">Inativa: {a.inativa}</div>}
                  </div>
                  <button className="btn ghost sm" disabled={ocupado} onClick={() => remover(a.id)} title="Remove o ajuste: volta a valer a questão do app">
                    <Trash2 size={14} /> Remover
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
