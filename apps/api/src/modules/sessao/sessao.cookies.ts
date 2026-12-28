import { env } from '../../env'

export const COOKIE_SESSAO = 'orq_sessao'
export const COOKIE_LOGIN = 'orq_login'
export const opcoesCookie = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.WEB_URL.startsWith('https'),
} as const

export const lerCookie = (cabecalho: string | undefined, nome: string) => {
  const par = cabecalho?.split('; ').find((p) => p.startsWith(`${nome}=`))
  return par ? decodeURIComponent(par.slice(nome.length + 1)) : undefined
}
