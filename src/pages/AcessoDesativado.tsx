import { LogOut, UserX } from 'lucide-react'
import { useSession } from '../lib/session'

export default function AcessoDesativado() {
  const { backend } = useSession()
  return (
    <div className="acesso-desativado">
      <UserX size={48} />
      <h2>Acesso desativado</h2>
      <p className="muted">Esta conta foi desativada pelo administrador do app.</p>
      <button className="btn ghost" onClick={() => backend?.logout()}>
        <LogOut size={18} /> Sair
      </button>
    </div>
  )
}
