import { Param } from '@nestjs/common'
import { idSchema } from '@repo/models'
import { zod } from '@repo/servidor'

/** `:id` da rota, já conferido como UUID. Uso: `obter(@Id() id: string)`. */
export const Id = () => Param('id', zod(idSchema))
