import { Body, Controller, Delete, Get, HttpCode, Inject, Post, Put } from '@nestjs/common'
import { type AreaEntrada, areaEntradaSchema } from '@repo/models'
import { zod } from '@repo/servidor'
import { Id } from '../../comum/id'
import { AreasService } from './areas.service'

@Controller('areas')
export class AreasController {
  constructor(@Inject(AreasService) private readonly servico: AreasService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Post()
  criar(@Body(zod(areaEntradaSchema)) dados: AreaEntrada) {
    return this.servico.criar(dados)
  }

  @Put(':id')
  alterar(@Id() id: string, @Body(zod(areaEntradaSchema)) dados: AreaEntrada) {
    return this.servico.alterar(id, dados)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string) {
    return this.servico.remover(id)
  }
}
