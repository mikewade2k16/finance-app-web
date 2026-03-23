# Themes — Documentação do Sistema de Temas

Este arquivo documenta as regras que o SCSS segue para o sistema de temas do app.

---

## Estrutura de tokens

Todos os temas definem as mesmas variáveis CSS no arquivo `_tokens.scss`, aplicadas via `[data-theme="id"]` no elemento `<html>`.

### Variáveis obrigatórias por tema

```
Backgrounds
  --color-bg            Fundo geral da página
  --color-surface       Superfície de cards, modais
  --color-surface-2     Superfície secundária (inputs, hover areas)
  --color-surface-3     Superfície terciária (badges, desativados)
  --color-overlay       Overlay de modais (rgba com opacidade)

Borders
  --color-border        Borda padrão
  --color-border-2      Borda forte / ênfase

Text
  --color-text          Texto principal
  --color-text-2        Texto secundário
  --color-text-muted    Texto reduzido
  --color-text-faint    Texto fantasma (desabilitado, hints)

Accent (cor interativa principal)
  --color-accent        Cor dos botões, links, foco
  --color-accent-hover  Hover do accent
  --color-accent-dim    Accent com baixa opacidade (backgrounds sutis)
  --color-accent-glow   Accent para glow/shadow

Categorias de despesas
  --color-cards         Cartões de crédito
  --color-fixed         Gastos fixos
  --color-loans         Empréstimos
  --color-variable      Gastos variáveis

Semânticos
  --color-success       Verde (pago, quitado)
  --color-warning       Amarelo (parcial, atenção)
  --color-danger        Vermelho (erro, excluir, pendente)

Scrollbars
  --scrollbar-width     (padrão: 5px)
  --scrollbar-track
  --scrollbar-thumb
  --scrollbar-thumb-hover

Shadows
  --shadow-sm
  --shadow-md
  --shadow-lg
  --shadow-glow

Border-radius
  --radius-sm           8px
  --radius-md           12px
  --radius-lg           16px
  --radius-xl           20px
  (retro sobrescreve tudo com 0px)
```

---

## Temas disponíveis

### 🌑 Dark (padrão)
- **Bg:** `#0D1117` (GitHub dark)
- **Accent:** `#4F8CFF` (azul elétrico)
- **Categorias:** blue / purple / orange / green
- **Visual:** Escuro premium, contraste equilibrado, tech elegante

### ☀️ Light
- **Bg:** `#F8FAFC`
- **Accent:** `#2563EB` (azul profissional)
- **Visual:** Limpo, confiável, corporativo

### 📜 Retro (Vintage)
- **Bg:** `#F5E9D3` (creme envelhecido)
- **Accent:** `#B56A3C` (terracota)
- **Categorias:** tons terrosos / sépia / oliva
- **Visual:** Papel envelhecido, cartaz antigo, mapa antigo
- **Regras especiais:**
  - `border-radius: 0` em **tudo** — estética completamente quadrada
  - Fonte: Georgia / serif
  - Sem gradientes nos backgrounds de superfície
  - Sem efeitos glow ou neon

### 📟 Matrix (ex-Retro)
- **Bg:** `#030800` (preto esverdeado)
- **Accent:** `#00ff41` (verde CRT)
- **Categorias:** cyan / verde-limão / âmbar
- **Visual:** Terminal CRT monocromático, hack aesthetic
- **Regras especiais:**
  - Fonte: JetBrains Mono / Courier New (monospace)
  - Tudo em tons de verde
  - Glow verde nos shadows

### ⚡ Cyberpunk
- **Bg:** `#09090F` (quase preto)
- **Accent:** `#FF2BD6` (magenta neon)
- **Secondary:** `#00E5FF` (cyan neon)
- **Categorias:** cyan / violet / orange / neon-green
- **Visual:** Cidade futurista, neon, sci-fi, 2077
- **Regras especiais (em `_base.scss`):**
  - `.card` tem animação `cpBorderPulse` — borda pulsa entre magenta e cyan (5s loop)
  - `.card:hover` — levita `translateY(-2px)` + glow neon forte, pausa a animação
  - `h1, h2` têm animação `cpFlicker` — flicker sutil de opacidade (12s loop)
  - `.btn-primary` tem glow magenta permanente + glow mais forte no hover
  - `.input:focus` tem ring neon magenta
  - `.modal-dialog` tem borda neon magenta + glow duplo magenta/cyan

---

## Classes semânticas (utilities)

Definidas em `@layer utilities` no `main.scss`. Usadas nos templates ao invés de classes Tailwind de cor.

```
Backgrounds      s-bg, s-surface, s-surface-2, s-surface-3
Hover bg         hover:s-surface-2, hover:s-surface-3
Borders          s-border, s-border-2
Text             s-text, s-text-2, s-muted, s-faint
Hover text       hover:s-text, hover:s-muted, hover:s-accent, hover:s-danger
Accent           s-accent
States           s-success, s-danger, s-warning
Categories       c-cards, c-fixed, c-loans, c-variable
Category borders bc-cards, bc-fixed, bc-loans, bc-variable
Soft surfaces    soft-accent, soft-success, soft-warning, soft-danger
Category soft    soft-fixed, soft-cards, soft-loans
Panel helpers    surface-panel, soft-muted, soft-muted-strong, soft-accent-subtle
Semantic dots    dot-accent, dot-success, dot-warning, dot-danger, dot-fixed, dot-cards, dot-loans
```

**Regra:** NUNCA usar classes Tailwind de cor hardcoded (`text-gray-500`, `bg-indigo-600`, etc). Toda cor vai via CSS var ou classe semântica.

---

## Componentes com classes semânticas

```scss
.card        bg-surface, border, radius-lg, shadow-sm, padding
.card-sm     variante menor, padding reduzido
.btn-primary accent bg, texto branco, radius-md
.btn-ghost   sem bg, borda, texto muted
.btn-danger  danger bg/text
.input       bg-surface-2, border, radius-sm, focus ring accent
.label       text-xs, s-muted, mb-1
.toggle      pill toggle button (width: 2rem, height: 1.25rem)
.toggle-thumb bolinha branca interna
.badge       rounded pill, accent
.badge-count rounded circle, surface-3
```

---

## Estrutura de modais

```
.modal-backdrop   fixed inset-0 z-[60] overflow-y-auto, margin:0 !important
  .modal-center   flex min-h-full items-center justify-center p-4
    .modal-dialog bg-surface, border, radius-xl, shadow-lg
      .modal-header flex, border-b, padding, s-text, font-semibold
      .modal-body  padding
```

**Regra crítica:** `overflow-y-auto` SEMPRE no `.modal-backdrop`, NUNCA no `.modal-dialog`. Isso garante que dropdowns `position:absolute` dentro do dialog não sejam clipados.

**Regra z-index:** Modais em `z-[60]`, acima do header sticky `z-50`.

**Regra margin:** `.modal-backdrop` tem `margin: 0 !important` para evitar que `space-y-*` do container pai adicione `margin-top` ao elemento fixed, deslocando-o para baixo.

---

## Scrollbars

Definidas em `_scrollbars.scss`. Thin scrollbars de 5px via CSS vars do tema.
Classes utilitárias: `.scrollbar-none`, `.scrollbar-accent`.
