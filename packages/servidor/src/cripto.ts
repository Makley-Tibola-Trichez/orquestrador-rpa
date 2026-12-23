import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
  type ScryptOptions,
} from 'node:crypto'

/** AES-256-GCM. O texto guardado é `iv.tag.cifrado`, em base64url. */
export const cifrar = (texto: string, chave: Buffer) => {
  const iv = randomBytes(12)
  const cifra = createCipheriv('aes-256-gcm', chave, iv)
  const cifrado = Buffer.concat([cifra.update(texto, 'utf8'), cifra.final()])
  return [iv, cifra.getAuthTag(), cifrado].map((parte) => parte.toString('base64url')).join('.')
}

export const decifrar = (guardado: string, chave: Buffer) => {
  const [iv, tag, cifrado] = guardado.split('.').map((parte) => Buffer.from(parte, 'base64url'))
  if (!iv || !tag || !cifrado) throw new Error('Valor cifrado inválido')
  const cifra = createDecipheriv('aes-256-gcm', chave, iv, { authTagLength: 16 })
  cifra.setAuthTag(tag)
  return Buffer.concat([cifra.update(cifrado), cifra.final()]).toString('utf8')
}

export const tokenAleatorio = () => randomBytes(32).toString('base64url')
export const sha256 = (texto: string) => createHash('sha256').update(texto).digest('base64url')

export const iguais = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())

const PARAMETROS: ScryptOptions = { N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
const derivar = (senha: string, sal: Buffer) =>
  new Promise<Buffer>((ok, falha) => {
    scrypt(senha, sal, 32, PARAMETROS, (erro, chave) => (erro ? falha(erro) : ok(chave)))
  })

export const gerarHashSenha = async (senha: string) => {
  const sal = randomBytes(16)
  return `${sal.toString('base64url')}.${(await derivar(senha, sal)).toString('base64url')}`
}

export const conferirSenha = async (senha: string, hash: string) => {
  const [sal, esperado] = hash.split('.').map((parte) => Buffer.from(parte, 'base64url'))
  if (!sal || !esperado) return false
  return timingSafeEqual(await derivar(senha, sal), esperado)
}
