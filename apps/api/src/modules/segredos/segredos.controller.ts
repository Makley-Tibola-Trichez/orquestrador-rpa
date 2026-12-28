import { Body, Controller, Delete, Get, HttpCode, Inject, Put } from '@nestjs/common'
import { type VariavelEntrada, variavelEntradaSchema } from '@repo/models'
import { zod } from '@repo/servidor'
import { Id } from '../../comum/id'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao.guard'
import { SegredosService } from './segredos.service'

@Controller('segredos')
export class SegredosController {
  constructor(@Inject(SegredosService) private readonly servico: SegredosService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Put()
  gravar(@Body(zod(variavelEntradaSchema)) dados: VariavelEntrada, @Pessoa() p: SessaoAtiva) {
    return this.servico.gravar(dados, p.email)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    return this.servico.remover(id, p.email)
  }
}
