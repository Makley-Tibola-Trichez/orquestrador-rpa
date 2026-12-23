import 'reflect-metadata'
import { Logger, Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { FiltroErros, gerarHashSenha, sha256 } from '@repo/servidor'
import { AdminController } from './admin.controller'
import { db, migrar } from './banco'
import { clientes, usuarios } from './db'
import { env } from './env'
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

await migrar()
await semear()
const app = await NestFactory.create<NestExpressApplication>(AuthModule, { logger: ['error', 'warn', 'log'] })
app.disable('x-powered-by')
app.useBodyParser('urlencoded', { extended: false })
app.useGlobalFilters(new FiltroErros())
app.enableShutdownHooks()
await app.get(TokensService).preparar()
await app.listen(env.AUTH_PORT)
Logger.log(`Autenticação em ${env.AUTH_URL}`, 'Auth')
