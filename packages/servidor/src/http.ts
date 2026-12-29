import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
  type PipeTransform,
} from '@nestjs/common'
import type { ApiErro } from '@repo/models'
import type { Response } from 'express'
import type { z } from 'zod'

/** Erro de negócio com mensagem pronta para a tela. */
export class ErroApi extends HttpException {
  constructor(status: number, code: string, message: string, details?: Record<string, string>) {
    super({ error: { code, message, details } } satisfies ApiErro, status)
  }
}
export const naoEncontrado = (o: string) =>
  new ErroApi(404, 'nao_encontrado', `${o}: registro não encontrado.`)

/** Valida corpo, query ou parâmetro com Zod. Uso: `@Body(zod(schema))`. */
export const zod = <T extends z.ZodType>(schema: T): PipeTransform<unknown, z.output<T>> => ({
  transform: (valor) => {
    const resultado = schema.safeParse(valor)
    if (resultado.success) return resultado.data
    const details = Object.fromEntries(resultado.error.issues.map((i) => [i.path.join('.'), i.message]))
    throw new ErroApi(400, 'dados_invalidos', 'Confira os campos informados.', details)
  },
})

const codigoPg = (erro: unknown): string | undefined => {
  if (typeof erro !== 'object' || erro === null) return undefined
  if ('code' in erro && typeof erro.code === 'string') return erro.code
  return 'cause' in erro ? codigoPg(erro.cause) : undefined
}

@Catch()
export class FiltroErros implements ExceptionFilter {
  private readonly log = new Logger('Erro')

  catch(erro: unknown, host: ArgumentsHost) {
    const resposta = host.switchToHttp().getResponse<Response>()
    if (resposta.headersSent) return resposta.end()
    const [status, corpo] = this.traduzir(erro)
    return resposta.status(status).json(corpo)
  }

  private traduzir(erro: unknown): [number, ApiErro] {
    if (erro instanceof ErroApi) return [erro.getStatus(), erro.getResponse() as ApiErro]
    if (erro instanceof HttpException)
      return [erro.getStatus(), { error: { code: 'http', message: erro.message } }]
    if (typeof erro === 'object' && erro !== null && 'type' in erro && erro.type === 'entity.too.large')
      return [413, { error: { code: 'pedido_grande', message: 'O pedido passa do tamanho aceito.' } }]
    const codigo = codigoPg(erro)
    if (codigo === '23505')
      return [409, { error: { code: 'duplicado', message: 'Já existe um registro com esses dados.' } }]
    if (codigo === '23503')
      return [
        409,
        {
          error: { code: 'em_uso', message: 'Este registro está em uso ou aponta para algo que não existe.' },
        },
      ]
    this.log.error(erro instanceof Error ? (erro.stack ?? erro.message) : String(erro))
    return [500, { error: { code: 'interno', message: 'Erro interno. Tente de novo.' } }]
  }
}
