import { createFileRoute } from '@tanstack/react-router'
import { TelaProcessos } from '~/modules/cadastros/tela-processos'

export const Route = createFileRoute('/_app/processos')({ component: TelaProcessos })
