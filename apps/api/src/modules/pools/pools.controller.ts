import { Body, Controller, Delete, Get, HttpCode, Inject, Post, Put } from '@nestjs/common'
import { type PoolEntrada, poolEntradaSchema } from '@repo/models'
import { zod } from '@repo/servidor'
import { Id } from '../../comum/id'
import { PoolsService } from './pools.service'

@Controller('pools')
export class PoolsController {
  constructor(@Inject(PoolsService) private readonly servico: PoolsService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Post()
  criar(@Body(zod(poolEntradaSchema)) dados: PoolEntrada) {
    return this.servico.criar(dados)
  }

  @Put(':id')
  alterar(@Id() id: string, @Body(zod(poolEntradaSchema)) dados: PoolEntrada) {
    return this.servico.alterar(id, dados)
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Id() id: string) {
    return this.servico.remover(id)
  }
}
