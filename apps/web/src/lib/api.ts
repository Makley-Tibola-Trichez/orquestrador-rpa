import type { ApiErro } from '@repo/models'

export class ErroDaApi extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
    /** Mensagens por campo do formulário. */
    readonly campos: Record<string, string> = {},
  ) {
    super(mensagem)
  }
}

const chamar = async <T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> => {
  const resposta = await fetch(`/api/${caminho}`, {
    method: metodo,
    headers: corpo === undefined ? undefined : { 'content-type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  }).catch(() => {
    throw new ErroDaApi(0, 'Sem conexão com o servidor.')
  })
  const texto = await resposta.text()
  if (resposta.ok) return (texto ? JSON.parse(texto) : undefined) as T
  try {
    const { error } = JSON.parse(texto) as ApiErro
    throw new ErroDaApi(resposta.status, error.message, error.details)
  } catch (erro) {
    if (erro instanceof ErroDaApi) throw erro
    throw new ErroDaApi(resposta.status, 'O servidor não respondeu como esperado.')
  }
}

export const api = {
  get: <T>(caminho: string) => chamar<T>('GET', caminho),
  post: <T>(caminho: string, corpo?: unknown) => chamar<T>('POST', caminho, corpo),
  put: <T>(caminho: string, corpo?: unknown) => chamar<T>('PUT', caminho, corpo),
  patch: <T>(caminho: string, corpo?: unknown) => chamar<T>('PATCH', caminho, corpo),
  delete: (caminho: string) => chamar<void>('DELETE', caminho),
}

/** Cadastro novo usa POST; edição usa PUT no mesmo recurso. */
export const salvarEm = (recurso: string, id: string | undefined) => (dados: unknown) =>
  id ? api.put(`${recurso}/${id}`, dados) : api.post(recurso, dados)
