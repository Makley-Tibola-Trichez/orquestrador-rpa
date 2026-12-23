import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common'
import {
  type AreaEntrada,
  areaEntradaSchema,
  type CalendarioEntrada,
  calendarioEntradaSchema,
  idSchema,
  type PoolEntrada,
  poolEntradaSchema,
  type ProcessoEntrada,
  processoEntradaSchema,
  type VariavelEntrada,
  variavelEntradaSchema,
} from '@repo/models'
import { cifrar, zod } from '@repo/servidor'
import { eq, sql } from 'drizzle-orm'
import { auditar, db } from '../db/banco'
import { areas, calendarios, pools, processos, segredos, variaveis } from '../db/schema'
import { env } from '../env'
import { DespachoService } from '../execucoes/despacho.service'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao'

const Id = () => Param('id', zod(idSchema))

@Controller('areas')
export class AreasController {
  @Get()
  listar() {
    return db.select().from(areas).orderBy(areas.nome)
  }
  @Post()
  async criar(@Body(zod(areaEntradaSchema)) dados: AreaEntrada) {
    return (await db.insert(areas).values(dados).returning())[0]
  }
  @Put(':id')
  async alterar(@Id() id: string, @Body(zod(areaEntradaSchema)) dados: AreaEntrada) {
    return (await db.update(areas).set(dados).where(eq(areas.id, id)).returning())[0]
  }
  @Delete(':id')
  @HttpCode(204)
  async remover(@Id() id: string) {
    await db.delete(areas).where(eq(areas.id, id))
  }
}

@Controller('processos')
export class ProcessosController {
  @Get()
  listar() {
    return db.select().from(processos).orderBy(processos.nome)
  }
  @Post()
  async criar(@Body(zod(processoEntradaSchema)) dados: ProcessoEntrada) {
    return (await db.insert(processos).values(dados).returning())[0]
  }
  @Put(':id')
  async alterar(@Id() id: string, @Body(zod(processoEntradaSchema)) dados: ProcessoEntrada) {
    return (await db.update(processos).set(dados).where(eq(processos.id, id)).returning())[0]
  }
  @Delete(':id')
  @HttpCode(204)
  async remover(@Id() id: string) {
    await db.delete(processos).where(eq(processos.id, id))
  }
}

@Controller('pools')
export class PoolsController {
  constructor(@Inject(DespachoService) private readonly despacho: DespachoService) {}

  @Get()
  async listar() {
    const { rows } = await db.execute(sql`
      select p.id, p.nome, p.descricao, p.limite_por_vm as "limitePorVm", p.pausado,
        (select count(*)::int from workers w where w.pool_id = p.id and w.ativo) as vms,
        (select count(*)::int from workers w where w.pool_id = p.id and w.ativo
          and w.ultimo_sinal_em > now() - interval '35 seconds') as "vmsOnline",
        (select count(*)::int from execucoes e where e.pool_id = p.id
          and e.estado in ('pendente', 'em_execucao', 'cancelando')) as rodando,
        (select count(*)::int from execucoes e where e.pool_id = p.id
          and e.estado in ('na_fila', 'atrasada', 'aguardando_retentativa')) as "naFila"
      from pools p order by p.nome`)
    return rows
  }
  @Post()
  async criar(@Body(zod(poolEntradaSchema)) dados: PoolEntrada) {
    return (await db.insert(pools).values(dados).returning())[0]
  }
  @Put(':id')
  async alterar(@Id() id: string, @Body(zod(poolEntradaSchema)) dados: PoolEntrada) {
    const [pool] = await db.update(pools).set(dados).where(eq(pools.id, id)).returning()
    void this.despacho.despachar()
    return pool
  }
  @Delete(':id')
  @HttpCode(204)
  async remover(@Id() id: string) {
    await db.delete(pools).where(eq(pools.id, id))
  }
}

@Controller('calendarios')
export class CalendariosController {
  @Get()
  listar() {
    return db.select().from(calendarios).orderBy(calendarios.nome)
  }
  @Post()
  async criar(@Body(zod(calendarioEntradaSchema)) dados: CalendarioEntrada) {
    return (await db.insert(calendarios).values(this.ordenar(dados)).returning())[0]
  }
  @Put(':id')
  async alterar(@Id() id: string, @Body(zod(calendarioEntradaSchema)) dados: CalendarioEntrada) {
    return (
      await db.update(calendarios).set(this.ordenar(dados)).where(eq(calendarios.id, id)).returning()
    )[0]
  }
  @Delete(':id')
  @HttpCode(204)
  async remover(@Id() id: string) {
    await db.delete(calendarios).where(eq(calendarios.id, id))
  }
  private ordenar(dados: CalendarioEntrada) {
    const unicos = new Map(dados.dias.map((d) => [d.dia, d]))
    return { ...dados, dias: [...unicos.values()].toSorted((a, b) => a.dia.localeCompare(b.dia)) }
  }
}

@Controller('variaveis')
export class VariaveisController {
  @Get()
  listar() {
    return db.select().from(variaveis).orderBy(variaveis.nome)
  }
  @Put()
  async gravar(@Body(zod(variavelEntradaSchema)) dados: VariavelEntrada) {
    const alvo = { target: variaveis.nome, set: { valor: dados.valor } }
    return (await db.insert(variaveis).values(dados).onConflictDoUpdate(alvo).returning())[0]
  }
  @Delete(':id')
  @HttpCode(204)
  async remover(@Id() id: string) {
    await db.delete(variaveis).where(eq(variaveis.id, id))
  }
}

/** O valor entra cifrado e nunca volta pela API. */
@Controller('segredos')
export class SegredosController {
  private readonly publico = { id: segredos.id, nome: segredos.nome, atualizadoEm: segredos.atualizadoEm }

  @Get()
  listar() {
    return db.select(this.publico).from(segredos).orderBy(segredos.nome)
  }
  @Put()
  async gravar(@Body(zod(variavelEntradaSchema)) { nome, valor }: VariavelEntrada, @Pessoa() p: SessaoAtiva) {
    const cifrado = cifrar(valor, env.CHAVE_CIFRA)
    await auditar(p.email, 'segredo.gravar', nome)
    const [segredo] = await db
      .insert(segredos)
      .values({ nome, cifrado })
      .onConflictDoUpdate({ target: segredos.nome, set: { cifrado, atualizadoEm: new Date() } })
      .returning(this.publico)
    return segredo
  }
  @Delete(':id')
  @HttpCode(204)
  async remover(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    const [segredo] = await db.delete(segredos).where(eq(segredos.id, id)).returning(this.publico)
    if (segredo) await auditar(p.email, 'segredo.remover', segredo.nome)
  }
}
