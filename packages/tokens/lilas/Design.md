# DESIGN.md — Pomodoro Lilás × shadcn/ui

> **Para o agente (Claude Code):** leia este arquivo inteiro antes de criar ou alterar qualquer UI neste projeto. Ele é a fonte da verdade do visual. Se uma instrução do usuário conflitar com ele, siga o usuário e avise do conflito. Se o código existente conflitar com ele, o código está errado.

## 1. O que é este design

- **Estrutura de papéis:** iFood **Pomodoro** (tokens, raios, espaçamento, regras de uso).
- **Paleta:** **lilás** no lugar do vermelho iFood. Todo papel que o Pomodoro dá ao vermelho (`primary.*`) é do lilás aqui.
- **Implementação:** React + **shadcn/ui** + Tailwind v4. Os tokens vivem em `packages/tokens/src/lilas.css` (valores da marca) sobre o contrato `packages/tokens/src/base.css`. Os componentes base vivem em `packages/shared` e os compostos em `packages/global` (ver skill `frontend-arquitetura`).
- **Tom visual:** plano, arredondado, claro. Poucas sombras, muito branco, lilás só onde há ação ou destaque. Mobile-first.

Referência visual: artboard **"Variação 5 · Lilás"** no canvas "Pomodoro — Referência de tokens".

## 2. Regra de ouro

**Nunca escreva um valor de cor, raio ou sombra literal.** Use sempre os tokens do Tailwind definidos em `packages/tokens` (`bg-primary`, `rounded-card`, `shadow-low`…). Se faltar um token, pare e proponha adicioná-lo ao contrato `base.css` (e o valor em `lilas.css`); não improvise `#hex` nem `rounded-[13px]` no componente.

Exceções permitidas: `size-[18px]` em ícones, `h-[26px]` no Switch e valores de tipografia da §3.4.

## 3. Tokens

### 3.1 Cores

| Papel               | Hex                   | Classe Tailwind                              | Uso                                                |
| ------------------- | --------------------- | -------------------------------------------- | -------------------------------------------------- |
| `primary`           | `#6E56E8`             | `bg-primary` `text-primary` `border-primary` | CTA, foco, estado ativo, badges de destaque        |
| `primary-light`     | `#8B77F0`             | `*-primary-light`                            | Hover claro em superfícies escuras, estados ativos |
| `primary-lightest`  | `#E6E1FD`             | `bg-primary-lightest`                        | Fundo sutil (tags, banners leves, avatar)          |
| `primary-dark`      | `#5640C9`             | `*-primary-dark`                             | Hover/pressed do botão, **texto e links em lilás** |
| `primary-darkest`   | `#402FA0`             | `*-primary-darkest`                          | Active intenso, texto sobre `primary-lightest`     |
| `secondary`         | `#E6E1FD`             | `bg-secondary text-secondary-foreground`     | Botão/cupom suave, promoções                       |
| `secondary-hover`   | `#D9D0FB`             | `bg-secondary-hover`                         | Hover de elementos secundários                     |
| `secondary-soft`    | `#F2EFFE`             | `bg-secondary-soft`                          | Cards e banners de destaque                        |
| `accent-yellow`     | `#FFB800`             | `bg-accent-yellow`                           | **Somente** estrelas, nota e fidelidade            |
| `accent-green`      | `#34B27B`             | `bg-accent-green`                            | "Aberto agora", frete grátis                       |
| `destructive`       | `#C62828`             | `bg-destructive`                             | Erro, cancelar, excluir                            |
| `success` / `-soft` | `#2E7D32` / `#C8E6C9` | `*-success` `bg-success-soft`                | Confirmado, entregue                               |
| `warning` / `-soft` | `#F9A825` / `#FFF9C4` | `*-warning` `bg-warning-soft`                | Atenção, espera alta                               |
| `info` / `-soft`    | `#1976D2` / `#BBDEFB` | `*-info` `bg-info-soft`                      | Informação, rastreamento                           |
| `destructive-soft`  | `#FFCDD2`             | `bg-destructive-soft`                        | Fundo de alerta de erro                            |

**Neutros (escala tingida de lilás, substitui o `gray` do Tailwind):**

| Token      | Hex       | Papel                                                                  |
| ---------- | --------- | ---------------------------------------------------------------------- |
| `gray-50`  | `#FAF9FF` | Fundo da página, hover de item de menu                                 |
| `gray-100` | `#F3F1FC` | Fundo secundário, search bar, `bg-muted`, trilho das tabs              |
| `gray-200` | `#E7E4F5` | Divisores, bordas sutis (`border-border`)                              |
| `gray-300` | `#D3CEE8` | Borda de input em repouso (`border-input`)                             |
| `gray-400` | `#9D97BC` | Controles desligados (switch, borda do checkbox). **Nunca para texto** |
| `gray-500` | `#655F85` | Texto secundário e placeholders (`text-muted-foreground`)              |
| `gray-600` | `#433E5E` | Texto de corpo, labels                                                 |
| `gray-700` | `#2C2745` | Headings. **Valor derivado**: não existe no artboard                   |
| `gray-800` | `#1B1830` | Texto principal, títulos (`text-foreground`)                           |

Papéis do shadcn: `background` branco · `foreground` gray-800 · `muted` gray-100 · `muted-foreground` gray-500 · `accent` gray-100 (hover de menu/ghost) · `border` gray-200 · `input` gray-300 · `ring` primary.

**Erro nunca é a cor primária.** No Pomodoro original erro e primária são o mesmo vermelho. Aqui o erro é um vermelho próprio (`destructive`) para não se confundir com o lilás.

### 3.2 Raios (atenção ao mapeamento de nomes)

Os nomes do shadcn/Tailwind **não** são os do Pomodoro. Use os do Tailwind:

| Classe Tailwind | Valor | Pomodoro        | Usar em                                                                   |
| --------------- | ----- | --------------- | ------------------------------------------------------------------------- |
| `rounded-sm`    | 4px   | `xs`            | Tags compactas, checkbox                                                  |
| `rounded-md`    | 8px   | `sm`            | **Inputs**, selects, textarea, itens de menu, tooltip, skeleton           |
| `rounded-lg`    | 12px  | `md`            | **Cards**, alertas, menus flutuantes, cards de promoção                   |
| `rounded-xl`    | 16px  | `lg`            | **Dialogs**, bottom sheets, cards de destaque                             |
| `rounded-full`  | 999px | `pill`/`circle` | Ações discretas, `SearchInput variant="bar"`, chips, tabs, avatar, switch |

**Raios semânticos (use estes nos componentes de `packages/shared` e `packages/global`):** a classe diz o que o elemento é, e cada marca define o valor em `packages/tokens`. Assim a mesma `Button` assume o raio de cada marca.

| Classe semântica       | Valor nesta marca | Equivale a     |
| ---------------------- | ----------------- | -------------- |
| `rounded-badge`        | 4px               | `rounded-sm`   |
| `rounded-input`        | 8px               | `rounded-md`   |
| `rounded-menu-item`    | 8px               | `rounded-md`   |
| `rounded-card`         | 12px              | `rounded-lg`   |
| `rounded-menu`         | 12px              | `rounded-lg`   |
| `rounded-dialog`       | 16px              | `rounded-xl`   |
| `rounded-button`       | 8px               | `rounded-md`   |
| `rounded-button-round` | pill              | `rounded-full` |

Mínimo de 4px em qualquer elemento interativo. Nada de cantos retos e nada de raio arbitrário.

### 3.3 Espaçamento (múltiplos de 4px)

| Pomodoro | px  | Tailwind | Uso                                             |
| -------- | --- | -------- | ----------------------------------------------- |
| `xxs`    | 4   | `1`      | Ícone–badge, estrelas                           |
| `xs`     | 8   | `2`      | Padding interno de tag, gap entre botões        |
| `sm`     | 12  | `3`      | Padding de chip, gap de label→campo             |
| `md`     | 16  | `4`      | Padding de card e input, gap mobile entre cards |
| `lg`     | 24  | `6`      | Gap entre cards no desktop                      |
| `xl`     | 32  | `8`      | Separação entre seções                          |
| `xxl`    | 48  | `12`     | Margem de seção no mobile                       |
| `xxxl`   | 64  | `16`     | Máximo entre blocos hero                        |

**Layout:** container `mx-auto max-w-[1200px]`, padding lateral `px-4 md:px-6 lg:px-8`, gap de cards `gap-4 lg:gap-6`. Breakpoints = padrão do Tailwind: `< md` mobile (1–2 col), `md` tablet (2–3), `lg` desktop (3–4), `xl` wide (4–5).

### 3.4 Tipografia

Família: `font-sans` = **Tipo iFood → iFood RC → Inter → system**. Tipo iFood é uma fonte proprietária; sem ela instalada o navegador cai em **Inter** (carregue Inter via `@fontsource-variable/inter` ou Google Fonts). Não troque a família por outra.

| Token       | Classe        | Peso típico | Uso                                 |
| ----------- | ------------- | ----------- | ----------------------------------- |
| caption 12  | `text-xs`     | 500–700     | Horário, distância, badges          |
| body2 14    | `text-sm`     | 400–600     | Descrição curta, labels, review     |
| body1 16    | `text-base`   | 400–600     | Corpo padrão, input, botão md       |
| subtitle 18 | `text-lg`     | 600–700     | Nome de restaurante, título de card |
| heading6 20 | `text-xl`     | 700         | Título de seção                     |
| heading5 24 | `text-2xl`    | 700         | Categorias                          |
| heading4 28 | `text-[28px]` | 700         | Título de página                    |
| heading3 32 | `text-[32px]` | 800         | Landing                             |
| heading2 40 | `text-[40px]` | 800         | Hero                                |
| heading1 48 | `text-5xl`    | 800         | Hero principal                      |
| display 56  | `text-[56px]` | 800         | Números de destaque                 |

Altura de linha: títulos `leading-[1.2]`, corpo `leading-[1.4]`, texto longo `leading-[1.6]`. Pesos: 400 corpo · 500 navegação · 600 nomes e preços · 700 títulos, CTAs, badges · 800 hero.

### 3.5 Elevação e overlay

| Classe           | Valor              | Uso                                       |
| ---------------- | ------------------ | ----------------------------------------- |
| (nenhuma)        | flat               | Listas, itens inline                      |
| `shadow-low`     | `0 1px 3px /0.08`  | **Card em repouso**, tab ativa            |
| `shadow-medium`  | `0 2px 8px /0.12`  | Card em hover, search bar em hover        |
| `shadow-high`    | `0 4px 16px /0.16` | Menus flutuantes, popovers, bottom sheets |
| `shadow-highest` | `0 8px 24px /0.20` | Dialog, drawer do carrinho                |

Scrim de modal: `bg-black/50`. Texto sobre foto: `bg-gradient-to-t from-black/60 to-transparent` por cima da imagem, sempre.

## 4. Regras de uso

### Faça

1. **Lilás com parcimônia.** `bg-primary` é para o CTA principal, foco e destaques. Uma ação primária por área de decisão.
2. **Cards 12px** (`rounded-lg`), fundo branco, `shadow-low`, sem borda.
3. **Botões com o mesmo raio dos campos** (`rounded-button`, 8px). Pill (`shape="round"`) só em ações discretas, como Ajuda e menu do usuário. Botão só com ícone é sempre redondo. Alturas 36 / 44 / 52. _(Decisão de 2026-11-10, a partir do app do iFood; substitui "botões sempre pill".)_
4. **Inputs 8px** (`rounded-md`), 44px de altura, borda `border-input`, foco `border-ring` + anel de 3px.
5. **Campo de busca (`SearchInput`, `Autocomplete`):** padrão `field`, igual ao `Input` (raio 8, borda) com ícone de lupa. A variante `bar` (pill, `bg-muted`, sem borda) fica para a busca principal da tela e deve ser pedida explicitamente. _(Decisão de 2026-11-12; substitui "search bar pill, único input pill".)_
6. **Hierarquia pelos neutros:** `text-foreground` títulos · `text-gray-600` corpo · `text-muted-foreground` meta (tempo, distância, placeholder).
7. **Estrelas e nota sempre `accent-yellow`**, via `<Badge variant="rating">` ou ícone amarelo.
8. **Rosa/lavanda suave para promoções e cupons:** `bg-secondary`, `bg-secondary-soft`.
9. **Fotos de comida em 16:9** (`aspect-video`) com `object-cover`, e gradiente quando houver texto por cima.
10. **Mobile-first:** escreva a classe base para o celular e acrescente `md:`/`lg:` depois.

### Evite

1. **Não use `text-primary` em texto longo.** Para links e textos curtos em lilás use `text-primary-dark` (contraste 7,06:1).
2. **Não misture raios.** Card 12, botão e input 8, pill só nos casos da regra 3. Nada de `rounded-[…]`.
3. **Não use sombra pesada.** Máximo `shadow-low` em repouso. `shadow-high`/`highest` só em camadas flutuantes.
4. **Não use cores de feedback como decoração.** Verde = aberto/sucesso, amarelo = atenção/estrela, vermelho = erro. Só isso.
5. **Não ponha texto sobre foto sem gradiente.**
6. **Não crie cantos retos** nem componentes interativos abaixo de 4px de raio.
7. **Não sobrecarregue cards de restaurante.** Máximo: foto, nome, nota, categoria, tempo, entrega.
8. **Não use `gray-400` para texto.** Contraste 2,77:1 com branco. Placeholder usa `text-muted-foreground`.
9. **Não use fonte condensada em corpo de texto.**
10. **Não ignore o mobile.** Toda tela precisa funcionar a 360px de largura antes de ser considerada pronta.

## 5. Componentes

### 5.1 Primitivos em `packages/shared` (camada shared)

Já tematizados. **Importe-os; não recrie.**

| Componente                                         | Variantes / API                                                                                                                                                  | Medidas                                                      |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `Button`                                           | `primary` `secondary` `tertiary` (outline lilás) `outline` `ghost` `destructive` `link` · `size`: `sm` `md` `lg` `icon` · `shape`: `default` `round` · `loading` | h 36/44/52, raio 8; `icon` 44×44 redondo                     |
| `Badge`                                            | `default` `secondary` `muted` `outline` `rating` `success` `warning` `count`                                                                                     | todas as variantes em pill (`rounded-full`)                  |
| `Input` / `SearchInput`                            | `aria-invalid` para erro                                                                                                                                         | h 44, raio 8. `SearchInput`: `field` (padrão) e `bar` (pill) |
| `Textarea`                                         | igual ao Input                                                                                                                                                   | min-h 72, sem resize                                         |
| `Label`                                            | —                                                                                                                                                                | 14px, semibold, `text-gray-600`                              |
| `Card` (+ Header/Title/Description/Content/Footer) | —                                                                                                                                                                | raio 12, padding 20, `shadow-low`                            |
| `Alert` (+ Title/Description)                      | `info` `success` `warning` `destructive`                                                                                                                         | raio 12, ícone automático                                    |
| `Tabs`                                             | segmented pill                                                                                                                                                   | trilho h 44, tab h 36                                        |
| `Switch`                                           | —                                                                                                                                                                | 44×26                                                        |
| `Checkbox`                                         | —                                                                                                                                                                | 20×20, raio 4                                                |
| `Skeleton`                                         | —                                                                                                                                                                | shimmer gray-200 → gray-100                                  |

### 5.2 Primitivos ainda sem arquivo (aplique estas classes ao rodar `npx shadcn add`)

Depois de adicionar, **edite o arquivo gerado** para estas classes. O CLI traz o estilo neutro padrão e ele não serve.

| Componente             | Ajuste                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------ |
| `Dialog` content       | `rounded-xl p-6 shadow-highest gap-4`; overlay `bg-black/50`                                                 |
| `Sheet` / bottom sheet | `rounded-t-xl shadow-high`                                                                                   |
| `DropdownMenu` content | `rounded-lg p-2 shadow-high w-60`                                                                            |
| `DropdownMenuItem`     | `rounded-md px-3 py-2 text-base focus:bg-gray-50`; item destrutivo `text-destructive font-semibold`          |
| `Select` trigger       | igual ao `Input` (`h-11 rounded-md border-input px-3 text-base`)                                             |
| `Tooltip`              | `rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background`                                   |
| `Table`                | `th`: `h-10 px-2 text-left text-sm font-semibold text-muted-foreground`; linhas com `border-b border-border` |
| `Avatar` fallback      | `bg-primary-lightest text-primary-darkest font-bold`                                                         |
| `Accordion`            | trigger `py-4 font-semibold`; divisor `border-border`                                                        |
| `Progress`             | trilho `h-1.5 rounded-full bg-gray-200`, barra `bg-primary`                                                  |
| `Slider`               | trilho `h-1.5 bg-gray-200`, range `bg-primary`, thumb `size-5 border-2 border-primary bg-white shadow-low`   |
| `RadioGroup` item      | `size-5 rounded-full border-2 border-gray-400`; marcado `border-primary` com ponto `bg-primary` 10px         |
| `Toast` (Sonner)       | sucesso verde, erro vermelho, `rounded-lg shadow-high`                                                       |

### 5.3 Compostos do Pomodoro (referência visual)

> No monorepo, estes compostos têm conhecimento de domínio (restaurante, pedido, cupom), então pertencem à camada **product** (`apps/<sistema>/src/modules/<modulo>/components`). Só sobem para `packages/global` se perderem o domínio e forem usados por mais de um app.

Monte a partir dos primitivos. Não duplique estilos, componha.

| Composto                     | Composição                                                                                                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RestaurantCard`             | `Card` + imagem `aspect-video rounded-t-lg` + nome (`text-lg font-semibold`) + `Badge rating` + categoria/tempo/entrega em `text-sm text-muted-foreground`. Nada além disso |
| `RestaurantCardCompact`      | `Card` horizontal, thumb quadrada à esquerda                                                                                                                                |
| `PromoCard` / `CouponBanner` | fundo `bg-secondary-soft` ou `bg-secondary`, texto de desconto, `Button variant="secondary"` ("Pegar cupom")                                                                |
| `FilterChips`                | botões `rounded-full border border-input px-3 h-9 text-sm font-semibold`; ativo `bg-primary-lightest border-primary text-primary-darkest` e `aria-pressed`                  |
| `OrderStatus`                | `role="progressbar"`, 4 segmentos `h-1.5 rounded-full` (`bg-primary` feitos, `bg-gray-200` pendentes) com legenda `text-xs`; etapa atual em bold                            |
| `QuantitySelector`           | pill com `–` / número / `+`, botões `icon` com `aria-label`                                                                                                                 |
| `CartButton`                 | `Button size="lg"` fixo no rodapé, contagem de itens + total                                                                                                                |
| `SearchBar`                  | `SearchInput`                                                                                                                                                               |
| `RatingStars`                | ícones `fill-accent-yellow text-accent-yellow` + nota numérica                                                                                                              |
| `DeliveryTimeTag`            | `Badge variant="muted"` com ícone de relógio                                                                                                                                |
| `EmptyState`                 | ilustração + título `text-lg font-bold` + texto `text-muted-foreground` + um `Button`                                                                                       |

### 5.4 Organização de pastas

A organização segue a skill `frontend-arquitetura` (camadas shared, global e product):

```
packages/
  tokens/src/base.css    # contrato de nomes de token
  tokens/src/lilas.css   # valores desta marca (único lugar com valores)
  tokens/lilas/Design.md # este arquivo
  shared/                # camada shared: shadcn sobre Base UI, sem regra de negócio
  global/                # camada global: compostos sem chamada de API
apps/<sistema>/src/modules/<modulo>/  # camada product: telas e lógica
```

Regra: `shared` não importa de `global` nem de apps. `global` importa só de `shared`.

## 6. Acessibilidade (obrigatório)

- Contraste mínimo 4,5:1 para texto. Pares já validados: branco/`primary` 5,05 · `primary-dark`/branco 7,06 · `gray-500`/branco 5,95 · `gray-500`/`gray-100` 5,33 · `primary-darkest`/`primary-lightest` 7,76 · branco/`destructive` 5,62.
- Todo `input` tem `Label` associado por `htmlFor`/`id`. Placeholder não substitui label.
- Botão só com ícone leva `aria-label`. Ícones decorativos levam `aria-hidden`.
- Estado nunca depende só de cor: ícone ou texto acompanha (alertas já trazem ícone; badges de status trazem texto).
- Erro de campo: `aria-invalid="true"` + `aria-describedby` apontando para a mensagem em `text-destructive text-xs`.
- Foco visível sempre (`focus-visible:ring-[3px]`). Nunca `outline-none` sem substituto.
- Alvos de toque ≥ 44px no mobile.
- Respeite `prefers-reduced-motion` (o shimmer já usa `motion-safe:`).

## 7. Checklist antes de entregar

- [ ] Nenhum `#hex`, `rgb()` ou `rounded-[…]` literal nos componentes.
- [ ] Card `rounded-card`, botão `rounded-button` (ícone e ações discretas `rounded-button-round`), input `rounded-input`, dialog `rounded-dialog`.
- [ ] Uma única ação primária (`bg-primary`) por área.
- [ ] Estrelas em amarelo; erro em `destructive`, nunca em lilás.
- [ ] Texto sobre foto tem gradiente.
- [ ] Funciona a 360px e a 1280px.
- [ ] Labels, `aria-*` e foco visível conferidos.
- [ ] Componente novo composto a partir de `@repo/shared`, na camada certa.

## 8. Lacunas conhecidas (não invente; pergunte ou peça ao designer)

- **Modo escuro:** não foi desenhado. `lilas.css` só define o tema claro. Não gere `.dark` por conta própria.
- **Tipo iFood:** fonte proprietária, não distribuída aqui. Fallback Inter.
- **`gray-700`:** derivado (`#2C2745`), ausente no artboard.
- **Label do campo:** o design usa label **fixa acima** do campo. O Pomodoro cita label flutuante, que não foi adotada.
- **Estados de hover/pressed** dos componentes seguem a escala `primary-dark` → `primary-darkest`. Não há mockup deles.
- **Ilustrações, ícones de categoria e fotografia:** fora do escopo. Ícones: `lucide-react`, traço 2.

## 9. Origem

Baseado no spec do design system Pomodoro do iFood (`@ifood-design-system/pomodoro`), com paleta lilás definida para este projeto. Valores de cor lilás validados por contraste (WCAG) nos pares da §6.
