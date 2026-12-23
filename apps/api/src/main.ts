import 'reflect-metadata'
import { Logger, Module } from '@nestjs/common'
import { APP_GUARD, NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { FiltroErros } from '@repo/servidor'
import { AgendamentosController } from './agendamentos/agendamentos.controller'
import { AutomacoesController } from './cadastros/automacoes.controller'
import {
  AreasController,
  CalendariosController,
  PoolsController,
  ProcessosController,
  SegredosController,
  VariaveisController,
} from './cadastros/cadastros.controller'
import { migrar } from './db/banco'
import { env } from './env'
import { AgendaService } from './execucoes/agenda.service'
import { DespachoService } from './execucoes/despacho.service'
import { ExecucoesController } from './execucoes/execucoes.controller'
import { NucleoService } from './execucoes/nucleo.service'
import { AvisosService } from './operacao/avisos.service'
import { OperacaoController } from './operacao/operacao.controller'
import { RotinasService } from './operacao/rotinas.service'
import { AuthClienteService } from './sessao/auth-cliente.service'
import { GuardaSessao } from './sessao/sessao'
import { SessaoController, UsuariosController } from './sessao/sessao.controller'
import { ligarSockets } from './sockets'
import { ConexoesService } from './workers/conexoes.service'
import { WorkersController } from './workers/workers.controller'
import { WorkersGateway } from './workers/workers.gateway'

@Module({
  controllers: [
    SessaoController,
    UsuariosController,
    AreasController,
    ProcessosController,
    PoolsController,
    CalendariosController,
    VariaveisController,
    SegredosController,
    AutomacoesController,
    AgendamentosController,
    ExecucoesController,
    WorkersController,
    OperacaoController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: GuardaSessao },
    AuthClienteService,
    AvisosService,
    ConexoesService,
    NucleoService,
    DespachoService,
    AgendaService,
    WorkersGateway,
    RotinasService,
  ],
})
class ApiModule {}

await migrar()
const app = await NestFactory.create<NestExpressApplication>(ApiModule, { logger: ['error', 'warn', 'log'] })
app.disable('x-powered-by')
app.setGlobalPrefix('api')
app.useGlobalFilters(new FiltroErros())
app.enableShutdownHooks()
await app.listen(env.API_PORT)
ligarSockets(app)
app.get(RotinasService).iniciar()
Logger.log(`API em http://localhost:${env.API_PORT}/api`, 'Api')
