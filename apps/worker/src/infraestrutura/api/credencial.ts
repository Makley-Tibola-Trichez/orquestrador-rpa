import { z } from 'zod'
import type { Configuracao } from '../configuracao'

const tokenSchema = z.object({ access_token: z.string() })

/** Troca a credencial da VM por um token de curta duração (OAuth2, Client Credentials). */
export const obterToken = async (configuracao: Configuracao) => {
  const { WORKER_CLIENT_ID: id, WORKER_CLIENT_SECRET: segredo, ORQUESTRADOR_URL } = configuracao
  const credencial = Buffer.from(`${encodeURIComponent(id)}:${encodeURIComponent(segredo)}`)
  const resposta = await fetch(new URL('/auth/token', ORQUESTRADOR_URL), {
    method: 'POST',
    headers: {
      authorization: `Basic ${credencial.toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials&scope=worker',
    signal: AbortSignal.timeout(10_000),
  })
  if (!resposta.ok) throw new Error(`credencial recusada (${resposta.status})`)
  return tokenSchema.parse(await resposta.json()).access_token
}
