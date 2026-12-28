import { Body, Controller, Delete, Get, HttpCode, Inject, Put } from '@nestjs/common'
import { type VariavelEntrada, variavelEntradaSchema } from '@repo/models'
import { zod } from '@repo/servidor'
import { Id } from '../../comum/id'
import { VariaveisService } from './variaveis.service'

@Controller('variaveis')
export class VariaveisController {
  constructor(@Inject(VariaveisService) private readonly servico: VariaveisService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Put()
  gravar(@Body(zod(variavelEntradaSchema)) dados: VariavelEntrada) {
    return this.servico.gravar(dados)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string) {
    return this.servico.remover(id)
  }
}
