import { env } from '../../env'

/** Como o navegador e as VMs chegam à autenticação: pelo gateway, no mesmo endereço do sistema. */
export const AUTH_PUBLICO = `${env.WEB_URL}/auth`

/** Como a API fala com ela, sem passar pelo gateway. */
export const AUTH_INTERNO = `http://127.0.0.1:${env.AUTH_PORT}`
