import { Body, Controller, Delete, Get, HttpCode, Inject, Post, Put } from '@nestjs/common'
import {
  type VariaveisDaVm,
  variaveisDaVmSchema,
  type WorkerEntrada,
  workerEntradaSchema,
} from '@repo/models'
import { zod } from '@repo/servidor'
import { Id } from '../../comum/id'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao.guard'
import { WorkersService } from './workers.service'

@Controller('workers')
export class WorkersController {
  constructor(@Inject(WorkersService) private readonly servico: WorkersService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Post()
  criar(@Body(zod(workerEntradaSchema)) dados: WorkerEntrada, @Pessoa() p: SessaoAtiva) {
    return this.servico.criar(dados, p.email)
  }

  @Put(':id')
  alterar(@Id() id: string, @Body(zod(workerEntradaSchema)) dados: WorkerEntrada) {
    return this.servico.alterar(id, dados)
  }

  @Get(':id/variaveis')
  variaveis(@Id() id: string) {
    return this.servico.listarVariaveis(id)
  }

  @Put(':id/variaveis')
  @HttpCode(204)
  gravarVariaveis(
    @Id() id: string,
    @Body(zod(variaveisDaVmSchema)) dados: VariaveisDaVm,
    @Pessoa() p: SessaoAtiva,
  ) {
    return this.servico.gravarVariaveis(id, dados, p.email)
  }

  @Post(':id/segredo')
  trocarSegredo(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    return this.servico.trocarSegredo(id, p.email)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    return this.servico.remover(id, p.email)
  }
}
