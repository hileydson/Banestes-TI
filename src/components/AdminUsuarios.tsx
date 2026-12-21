import { useCallback, useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { useSession } from '../lib/session'
import { cargoDoPerfil } from '../lib/cargos'
import type { Profile } from '../lib/types'

const data = (t?: number) => (t ? new Date(t).toLocaleDateString('pt-BR') : '—')

// Inativar tira o acesso e o nome do ranking, sem apagar nada: dá para reativar depois
export default function AdminUsuarios() {
  const { backend, user } = useSession()
  const [perfis, setPerfis] = useState<Profile[] | null>(null)
  const [inativos, setInativos] = useState<string[]>([])
  const [busca, setBusca] = useState('')
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    if (!backend) return
    try {
      setPerfis(await backend.listProfiles())
      setInativos(await backend.listInativos())
    } catch (e) {
      setPerfis((p) => p ?? [])
      setErro('Não foi possível ler os usuários. Confira se as regras novas do Firestore foram publicadas. ' + ((e as Error).message ?? ''))
    }
  }, [backend])
  useEffect(() => {
    carregar()
  }, [carregar])

  const mudar = async (uid: string, inativo: boolean) => {
    if (!backend) return
    setErro('')
    setOcupado(true)
    try {
      await backend.setInativo(uid, inativo)
      await carregar()
    } catch (e) {
      setErro((e as Error).message || 'Não foi possível salvar.')
    } finally {
      setOcupado(false)
      setConfirmando(null)
    }
  }

  const termo = busca.trim().toLowerCase()
  const lista = (perfis ?? [])
    .filter((p) => p.nickname.toLowerCase().includes(termo))
    .sort((a, b) => a.nickname.localeCompare(b.nickname))

  return (
    <div className="glass config-card">
      <h3>
        <Users size={18} /> Usuários
      </h3>
      <p className="muted small">
        Inativar tira o acesso da pessoa ao app e o nome dela do ranking. Nada é apagado, e você pode reativar quando quiser.
        {perfis && ` ${perfis.length} usuário(s), ${perfis.filter((p) => inativos.includes(p.uid)).length} inativo(s).`}
      </p>
      {erro && <div className="alert error">{erro}</div>}
      <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo apelido" />
      {perfis === null ? (
        <p className="muted small">Carregando…</p>
      ) : (
        <div className="admin-lista">
          {lista.map((p) => {
            const inativo = inativos.includes(p.uid)
            const eu = p.uid === user?.uid
            return (
              <div key={p.uid} className={'admin-item admin-usuario' + (inativo ? ' inativo' : '')}>
                <div>
                  <b>{p.nickname}</b> <small className="muted">{cargoDoPerfil(p).curto}</small>
                  {eu && <small className="muted"> · você</small>}
                  {inativo && <span className="tag inativa"> inativo</span>}
                  <div className="muted small">
                    {p.pontos} pontos · {p.testes} testes · {p.provas} provas · entrou em {data(p.createdAt)} · última atividade {data(p.updatedAt)}
                  </div>
                </div>
                {eu ? null : inativo ? (
                  <button className="btn ghost sm" disabled={ocupado} onClick={() => mudar(p.uid, false)}>
                    Reativar
                  </button>
                ) : confirmando === p.uid ? (
                  <div className="admin-linha">
                    <button className="btn danger sm" disabled={ocupado} onClick={() => mudar(p.uid, true)}>
                      Confirmar
                    </button>
                    <button className="btn ghost sm" disabled={ocupado} onClick={() => setConfirmando(null)}>
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button className="btn ghost sm" disabled={ocupado} onClick={() => setConfirmando(p.uid)}>
                    Inativar
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
