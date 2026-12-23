const escapar = (texto: string) => texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Página de login servida pelo próprio serviço: a senha nunca passa pelo orquestrador. */
export const paginaLogin = (campos: Record<string, string>, erro?: string, email = '') => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Entrar · Orquestrador</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;background:#f4f2fb;color:#241d3d;font:14px/1.5 Inter,system-ui,sans-serif}
main{width:100%;max-width:380px;padding:32px;border-radius:16px;background:#fff;box-shadow:0 2px 12px rgb(36 29 61/.1)}
h1{margin:0 0 4px;font-size:22px}p{margin:0 0 24px;color:#5f5a70}
label{display:block;margin:16px 0 6px;font-weight:600}
input{width:100%;height:44px;padding:0 12px;border:1px solid #c9c4da;border-radius:8px;font:inherit}
input:focus{outline:3px solid #c9bdf5;border-color:#6a4fd0}
button{width:100%;height:44px;margin-top:24px;border:0;border-radius:999px;background:#5b3fc4;color:#fff;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
button:hover{background:#4a31a8}
.erro{padding:10px 12px;margin:0 0 8px;border-radius:8px;background:#fde8e8;color:#7a1414}
</style>
</head>
<body><main>
<h1>Orquestrador de RPAs</h1><p>Entre com o seu usuário.</p>
${erro ? `<div class="erro" role="alert">${escapar(erro)}</div>` : ''}
<form method="post" action="/authorize">
${Object.entries(campos)
  .map(([nome, valor]) => `<input type="hidden" name="${escapar(nome)}" value="${escapar(valor)}">`)
  .join('')}
<label for="email">E-mail</label>
<input id="email" name="email" type="email" autocomplete="username" required autofocus value="${escapar(email)}">
<label for="senha">Senha</label>
<input id="senha" name="senha" type="password" autocomplete="current-password" required>
<button>Entrar</button>
</form>
</main></body></html>`
