import { Module } from '@nestjs/common'
import { BancoModule } from './db/banco.module'
import { AgendamentosModule } from './modules/agendamentos/agendamentos.module'
import { AlertasModule } from './modules/alertas/alertas.module'
import { AreasModule } from './modules/areas/areas.module'
import { AutomacoesModule } from './modules/automacoes/automacoes.module'
import { CalendariosModule } from './modules/calendarios/calendarios.module'
import { EventosModule } from './modules/eventos/eventos.module'
import { ExecucoesModule } from './modules/execucoes/execucoes.module'
import { FilasModule } from './modules/filas/filas.module'
import { IntegracoesModule } from './modules/integracoes/integracoes.module'
import { PainelModule } from './modules/painel/painel.module'
import { PoolsModule } from './modules/pools/pools.module'
import { ProcessosModule } from './modules/processos/processos.module'
import { RotinasModule } from './modules/rotinas/rotinas.module'
import { SaudeModule } from './modules/saude/saude.module'
import { SegredosModule } from './modules/segredos/segredos.module'
import { SessaoModule } from './modules/sessao/sessao.module'
import { UsuariosModule } from './modules/usuarios/usuarios.module'
import { VariaveisModule } from './modules/variaveis/variaveis.module'
import { WorkersModule } from './modules/workers/workers.module'

@Module({
  imports: [
    BancoModule,
    // Acesso
    SessaoModule,
    UsuariosModule,
    // Cadastros
    AreasModule,
    ProcessosModule,
    AutomacoesModule,
    CalendariosModule,
    VariaveisModule,
    SegredosModule,
    // Execução
    PoolsModule,
    WorkersModule,
    AgendamentosModule,
    ExecucoesModule,
    FilasModule,
    IntegracoesModule,
    RotinasModule,
    // Acompanhamento
    PainelModule,
    EventosModule,
    AlertasModule,
    SaudeModule,
  ],
})
export class AppModule {}
