// Realtime Database num arquivo à parte (rtdb-*.js): só é baixado quando alguém abre o jogo
// e fica fora do cache offline do app (ver globIgnores em vite.config.ts).
export * from 'firebase/database'
