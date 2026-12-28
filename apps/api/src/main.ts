import 'reflect-metadata'
import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { FiltroErros } from '@repo/servidor'
import { AppModule } from './app.module'
import { migrar } from './db/banco'
import { env } from './env'
import { RotinasService } from './modules/rotinas/rotinas.service'
import { ligarSockets } from './sockets'

// Ordem de subida: banco atualizado, HTTP, WebSockets e, por último, o relógio que gera execuções
await migrar()
const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn', 'log'] })
app.disable('x-powered-by')
app.setGlobalPrefix('api')
app.useGlobalFilters(new FiltroErros())
app.enableShutdownHooks()
await app.listen(env.API_PORT)
ligarSockets(app)
app.get(RotinasService).iniciar()
Logger.log(`API em http://localhost:${env.API_PORT}/api`, 'Api')
