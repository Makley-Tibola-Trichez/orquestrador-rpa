import 'reflect-metadata'
import { Logger, Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { FiltroErros, gerarHashSenha, sha256 } from '@repo/servidor'
import { AdminController } from './admin.controller'
import { db, migrar } from './banco'
import { clientes, usuarios } from './db'
import { EMISSOR, env } from './env'
import { OAuthController } from './oauth.controller'
import { TokensService } from './tokens.service'

@Module({ controllers: [OAuthController, AdminController], providers: [TokensService] })
class AuthModule {}

const semear = async () => {
  const cliente = {
    nome: 'API do orquestrador',
    segredoHash: sha256(env.AUTH_CLIENT_SECRET),
    escopos: ['admin'],
    redirecionamentos: [`${env.WEB_URL}/api/sessao/retorno`],
  }
  await db
    .insert(clientes)
    .values({ id: env.AUTH_CLIENT_ID, ...cliente })
    .onConflictDoUpdate({ target: clientes.id, set: cliente })
  if ((await db.$count(usuarios)) === 0)
    await db.insert(usuarios).values({
      nome: env.USUARIO_INICIAL_NOME,
      email: env.USUARIO_INICIAL_EMAIL,
      senhaHash: await gerarHashSenha(env.USUARIO_INICIAL_SENHA),
    })
}

/**
 * Inicia o serviço de autenticação no mesmo processo da API, para publicar uma aplicação só. Ele escuta
 * apenas neste computador (127.0.0.1): quem vem de fora passa pelo gateway da API, em `/auth`.
 */
export const iniciarAutenticacao = async () => {
  await migrar()
  await semear()
  const app = await NestFactory.create<NestExpressApplication>(AuthModule, {
    logger: ['error', 'warn', 'log'],
  })
  app.disable('x-powered-by')
  // O endereço de quem está entrando vem no cabeçalho que o gateway envia
  app.set('trust proxy', 'loopback, linklocal, uniquelocal')
  app.useBodyParser('urlencoded', { extended: false })
  app.useGlobalFilters(new FiltroErros())
  await app.get(TokensService).preparar()
  await app.listen(env.AUTH_PORT, '127.0.0.1')
  Logger.log(`Autenticação interna na porta ${env.AUTH_PORT}, publicada em ${EMISSOR}`, 'Auth')
}
