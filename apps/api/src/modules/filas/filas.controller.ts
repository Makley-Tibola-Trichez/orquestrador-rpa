import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query, UseGuards } from '@nestjs/common'
import {
  decisaoItemSchema,
  type FiltroItens,
  filtroItensSchema,
  idSchema,
  type RegistroItens,
  registroItensSchema,
} from '@repo/models'
import { zod } from '@repo/servidor'
import type { z } from 'zod'
import { Id } from '../../comum/id'
import { Pessoa, Publico, type SessaoAtiva } from '../sessao/sessao.guard'
import { FilasService } from './filas.service'
import { Autor, GuardaRegistro } from './registro.guard'

type Decisao = z.infer<typeof decisaoItemSchema>
const ItemId = () => Param('itemId', zod(idSchema))
const Motivo = () => Body(zod(decisaoItemSchema))

@Controller('filas')
export class FilasController {
  constructor(@Inject(FilasService) private readonly servico: FilasService) {}

  @Get()
  listar() {
    return this.servico.listar()
  }

  @Get(':id')
  obter(@Id() id: string) {
    return this.servico.obter(id)
  }

  @Post(':id/pausar')
  @HttpCode(204)
  pausar(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    return this.servico.definirPausa(id, true, p.email)
  }

  @Post(':id/retomar')
  @HttpCode(204)
  retomar(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    return this.servico.definirPausa(id, false, p.email)
  }

  /** Aceito, e não criado: o item ainda vai passar pelo Kafka até ficar disponível. */
  @Publico()
  @UseGuards(GuardaRegistro)
  @Post(':id/itens')
  @HttpCode(202)
  async registrar(
    @Id() id: string,
    @Body(zod(registroItensSchema)) { itens }: RegistroItens,
    @Autor() autor: string,
  ) {
    return { itens: await this.servico.registrar(id, itens, autor) }
  }

  @Get(':id/itens')
  itens(@Id() id: string, @Query(zod(filtroItensSchema)) filtro: FiltroItens) {
    return this.servico.listarItens(id, filtro)
  }

  @Get(':id/itens/:itemId')
  item(@Id() id: string, @ItemId() itemId: string) {
    return this.servico.obterItem(id, itemId)
  }

  @Post(':id/itens/:itemId/reabrir')
  @HttpCode(204)
  reabrir(@Id() id: string, @ItemId() itemId: string, @Motivo() d: Decisao, @Pessoa() p: SessaoAtiva) {
    return this.servico.decidirItem(id, itemId, 'reabrir', d.motivo, p.email)
  }

  @Post(':id/itens/:itemId/concluir')
  @HttpCode(204)
  concluir(@Id() id: string, @ItemId() itemId: string, @Motivo() d: Decisao, @Pessoa() p: SessaoAtiva) {
    return this.servico.decidirItem(id, itemId, 'concluir', d.motivo, p.email)
  }

  @Post(':id/itens/:itemId/cancelar')
  @HttpCode(204)
  cancelar(@Id() id: string, @ItemId() itemId: string, @Motivo() d: Decisao, @Pessoa() p: SessaoAtiva) {
    return this.servico.decidirItem(id, itemId, 'cancelar', d.motivo, p.email)
  }
}
