import { createFileRoute } from '@tanstack/react-router'
import { TelaVariaveis } from '~/modules/cadastros/tela-variaveis'

export const Route = createFileRoute('/_app/variaveis')({ component: TelaVariaveis })
