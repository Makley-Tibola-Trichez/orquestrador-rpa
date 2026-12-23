import { createFileRoute } from '@tanstack/react-router'
import { TelaMaquinas } from '~/modules/maquinas/tela-maquinas'

export const Route = createFileRoute('/_app/maquinas')({ component: TelaMaquinas })
