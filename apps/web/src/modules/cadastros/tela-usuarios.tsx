import { PageHeader } from '@repo/global'
import { usuarioAlteracaoSchema, usuarioEntradaSchema } from '@repo/models'
import { FormInput, FormPasswordInput, FormSwitch } from '@repo/shared/form'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { DialogFormulario } from '~/components/dialog-formulario'
import { SeloAtivo } from '~/components/estado-execucao'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { Cadastro } from './cadastro'

const edicaoSchema = usuarioAlteracaoSchema.extend({
  // Em branco, a senha não muda
  senha: z.union([z.literal('').transform(() => undefined), z.string().min(8, 'Mínimo de 8 caracteres')]),
})

export const TelaUsuarios = () => (
  <div className="flex flex-col gap-6">
    <PageHeader title="Usuários" description="Nesta versão, todos podem fazer tudo" />
    <Cadastro
      titulo="Pessoas com acesso"
      recurso="usuarios"
      rotuloNovo="Novo usuário"
      consulta={useQuery(consultas.usuarios)}
      vazio="Nenhum usuário."
      podeExcluir={false}
      colunas={[
        { titulo: 'Nome', celula: (u) => <span className="font-semibold">{u.nome}</span> },
        { titulo: 'E-mail', celula: (u) => u.email },
        { titulo: 'Estado', celula: (u) => <SeloAtivo ativo={u.ativo} /> },
      ]}
      dialogo={(usuario, fechar) =>
        usuario ? (
          <DialogFormulario
            titulo={`Editar ${usuario.nome}`}
            schema={edicaoSchema}
            valores={{ nome: usuario.nome, senha: '', ativo: usuario.ativo }}
            salvar={(dados) => api.patch(`usuarios/${usuario.id}`, dados)}
            recursos={['usuarios']}
            fechar={fechar}
          >
            <FormInput name="nome" label="Nome" required className="md:col-span-3" />
            <FormPasswordInput
              name="senha"
              label="Nova senha"
              autoComplete="new-password"
              helper="Em branco, mantém a atual."
              className="md:col-span-3"
            />
            <FormSwitch name="ativo" label="Ativo (pode entrar)" className="md:col-span-6" />
          </DialogFormulario>
        ) : (
          <DialogFormulario
            titulo="Novo usuário"
            schema={usuarioEntradaSchema}
            valores={{ nome: '', email: '', senha: '' }}
            salvar={(dados) => api.post('usuarios', dados)}
            recursos={['usuarios']}
            fechar={fechar}
          >
            <FormInput name="nome" label="Nome" required className="md:col-span-6" />
            <FormInput name="email" label="E-mail" type="email" required className="md:col-span-3" />
            <FormPasswordInput
              name="senha"
              label="Senha"
              autoComplete="new-password"
              required
              className="md:col-span-3"
            />
          </DialogFormulario>
        )
      }
    />
  </div>
)
