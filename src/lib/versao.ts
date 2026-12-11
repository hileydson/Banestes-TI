import { useCallback, useEffect, useState } from 'react'

// Controle de versão do app:
//  “*v1.2.0”  atualizou hoje (some no dia seguinte)
//  “!v1.2.0”  há versão mais nova publicada: aparece o botão Atualizar
//  “v1.2.0”   tudo certo
export const VERSAO: string = __APP_VERSION__
export const BUILD: string = __BUILD_ID__

const CHAVE = 'bti-versao'
const hoje = () => {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

// Guarda qual build este aparelho já usou e o dia em que ele passou a usar a atual
function diaDaAtualizacao(): string {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as { build: string; dia: string } | null
    if (salvo?.build === BUILD) return salvo.dia
    localStorage.setItem(CHAVE, JSON.stringify({ build: BUILD, dia: hoje() }))
  } catch {
    /* sem armazenamento: trata como atualizado hoje */
  }
  return hoje()
}

// Pergunta à rede qual versão está publicada; null se não deu para saber (offline, ambiente local)
async function versaoPublicada(): Promise<string | null> {
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return null
    const j = (await r.json()) as { build?: string }
    return typeof j.build === 'string' ? j.build : null
  } catch {
    return null
  }
}

/** Limpa o que o app guardou para funcionar offline e recarrega, já com a versão nova */
async function recarregarComVersaoNova() {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? []
    await Promise.all(regs.map((r) => r.unregister()))
    if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)))
  } catch {
    /* recarrega mesmo assim */
  }
  location.reload()
}

export function useVersao() {
  const [dia] = useState(diaDaAtualizacao)
  const [agora, setAgora] = useState(hoje)
  const [desatualizado, setDesatualizado] = useState(false)
  const [atualizando, setAtualizando] = useState(false)

  const verificar = useCallback(async () => {
    setAgora(hoje())
    const publicada = await versaoPublicada()
    if (publicada) setDesatualizado(publicada !== BUILD)
  }, [])

  useEffect(() => {
    verificar()
    const t = setInterval(verificar, 10 * 60 * 1000)
    const ao = () => document.visibilityState === 'visible' && verificar()
    document.addEventListener('visibilitychange', ao)
    window.addEventListener('online', verificar)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', ao)
      window.removeEventListener('online', verificar)
    }
  }, [verificar])

  const atualizar = useCallback(() => {
    setAtualizando(true)
    recarregarComVersaoNova()
  }, [])

  const sinal = desatualizado ? '!' : dia === agora ? '*' : ''
  return { versao: VERSAO, sinal, desatualizado, atualizando, atualizar }
}
