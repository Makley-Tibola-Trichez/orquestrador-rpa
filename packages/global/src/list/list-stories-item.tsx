import { Avatar, AvatarFallback, Badge } from '@repo/shared'
import type { Contato } from './list-stories-data'

/** Exemplo de conteúdo de item. Em produção cada tela define o seu. */
export const ItemContato = ({ contato }: { contato: Contato }) => (
  <div className="flex items-start gap-3">
    <Avatar>
      <AvatarFallback>{contato.nome.slice(-2)}</AvatarFallback>
    </Avatar>
    <div className="min-w-0 flex-1">
      <p className="font-semibold text-foreground">{contato.nome}</p>
      <p className="text-sm text-muted-foreground">{contato.descricao}</p>
    </div>
    <Badge variant={contato.situacao === 'ativo' ? 'success' : 'warning'}>
      {contato.situacao === 'ativo' ? 'Ativo' : 'Pendente'}
    </Badge>
  </div>
)
