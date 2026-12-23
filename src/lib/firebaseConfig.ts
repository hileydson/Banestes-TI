// Configuração pública do app web do Firebase (não é segredo; a segurança fica nas regras do Firestore).
// Se for null, o app roda em "modo local" (dados só neste navegador) — útil para desenvolvimento.
// Para usar o modo local no seu computador, crie o arquivo .env.development.local com VITE_MODO_LOCAL=1
// (o git ignora esse arquivo e o app publicado nunca o usa). Não altere este arquivo para isso.
const modoLocal = import.meta.env.DEV && import.meta.env.VITE_MODO_LOCAL === '1'

export const firebaseConfig: Record<string, string> | null = modoLocal ? null : {
  apiKey: 'AIzaSyCpIAgH80osHum8QXimv4oidBLAEeOHVAU',
  authDomain: 'banestes-ti-estudos.firebaseapp.com',
  projectId: 'banestes-ti-estudos',
  storageBucket: 'banestes-ti-estudos.firebasestorage.app',
  messagingSenderId: '698773196231',
  appId: '1:698773196231:web:5eb4e1ab373101b9d9dde2'
}

// Realtime Database (Jogo do Banestes: jogadores online e batalhas em tempo real).
// Endereço padrão do banco criado na região "Estados Unidos (us-central1)" do console do Firebase;
// se o banco for criado em outra região, troque pelo endereço que o console mostrar.
export const DATABASE_URL = 'https://banestes-ti-estudos-default-rtdb.firebaseio.com'
