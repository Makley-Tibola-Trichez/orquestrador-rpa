import 'reflect-metadata'
import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { iniciarAutenticacao } from '@repo/auth'
import { FiltroErros } from '@repo/servidor'
import { AppModule } from './app.module'
import { migrar } from './db/banco'
import { env } from './env'
import { ligarGatewayDeAutenticacao } from './modules/autenticacao/gateway'
import { RotinasService } from './modules/rotinas/rotinas.service'
import { ligarSockets } from './sockets'

// Ordem de subida: bancos atualizados, autenticação interna, HTTP, WebSockets e, por último, o relógio que gera execuções
await migrar()
await iniciarAutenticacao()
const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn', 'log'] })
app.disable('x-powered-by')
app.setGlobalPrefix('api')
// Antes das rotas, para repassar o corpo dos pedidos sem ler
ligarGatewayDeAutenticacao(app)
// Um lote de itens de fila passa do padrão de 100 KB
app.useBodyParser('json', { limit: '5mb' })
app.useGlobalFilters(new FiltroErros())
app.enableShutdownHooks()
await app.listen(env.API_PORT)
ligarSockets(app)
app.get(RotinasService).iniciar()
Logger.log(`API em http://localhost:${env.API_PORT}/api`, 'Api')
