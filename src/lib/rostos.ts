import hileydson from '../assets/rostos/hileydson.webp'
import aline from '../assets/rostos/aline.webp'
import camila from '../assets/rostos/camila.webp'

// Foto do rosto por uid (Firebase Auth); quem não está aqui continua com a inicial no círculo
const ROSTOS: Record<string, string> = {
  DCxpyi0tk7U3P1LTTANbhXa7hwI3: hileydson,
  QuZGQ1IF9bMyzrkWK8fyqsUMxMu1: aline,
  Zeq82okisifdABnCxAkOBXfzd0Z2: camila
}

export const rostoDe = (uid: string): string | undefined => ROSTOS[uid]
