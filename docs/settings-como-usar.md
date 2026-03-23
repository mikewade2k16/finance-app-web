# Como usar a pagina `/settings`

## Para que serve

A pagina **Settings** voltou a concentrar todo o fluxo de base mensal em um lugar so.

Hoje ela reune:

- templates mensais de cartoes, fixos, emprestimos e variaveis recorrentes
- cadastro de cartoes
- spending limits
- importacao de extrato
- dados de teste

O objetivo e manter a operacao principal e os cadastros auxiliares na mesma tela, sem quebrar a UI que ja estava funcionando.

---

## Ordem recomendada de uso

1. Cadastre ou revise os **cartoes**.
2. Monte os **templates mensais** que entram automaticamente nos meses novos.
3. Configure **spending limits** por categoria ou template.
4. Use a **importacao de extrato** quando quiser trazer movimentos reais.
5. Use **dados de teste** so para resetar ou repopular o ambiente local.

---

## Bloco `Templates mensais da base`

### Para que serve

E a parte principal da pagina.

Ela define o que entra automaticamente em meses novos:

- faturas de cartao
- contas fixas
- emprestimos
- bases recorrentes de variaveis

### O que cada card mostra

- quantidade por categoria
- quantidade ativa
- soma ativa da categoria

### O que cada item permite

- `Editar`
- `Ativar` ou `Desativar`
- `Excluir`

### Botao `Novo template`

Abre o modal principal da pagina.

No modal voce escolhe a categoria e preenche os campos especificos:

- `Cartoes`: cartao e valor da fatura
- `Fixos`: conta, valor, beneficiario e vencimento
- `Emprestimos`: credor, parcela, total, restante, saldo e juros
- `Variaveis recorrentes`: descricao, valor estimado e observacao

---

## Bloco `Cartoes cadastrados`

### Para que serve

Define a base de cartoes usada pelos templates, emprestimos com cartao e leituras de fechamento.

### Botao `Novo cartao`

Cria um cartao com:

- nome
- pessoa
- dia de fechamento
- dia de vencimento

### Acoes por item

- `Editar`
- `Excluir`

---

## Bloco `Spending limits`

### Para que serve

Cria limites de alerta para acompanhar teto de gasto.

### Tipos de limite

- por `Categoria`
- por `Template`

### Campos do modal

- nome do limite
- valor
- percentual de alerta
- escopo
- categoria ou template alvo

### Acoes por item

- `Editar`
- `Excluir`

---

## Bloco de importacao

### Para que serve

Importar movimentos de extrato para ajudar no lancamento e classificacao.

### O que observar

- o mes padrao e preenchido automaticamente
- a importacao alimenta dados brutos
- os relatorios continuam sendo calculados pela aplicacao

---

## Bloco `Dados de teste`

### Botao `Popular dados`

Limpa o ambiente atual e recarrega a massa versionada do projeto.

### Botao `Limpar tudo`

Remove todos os dados locais.

Use esse bloco so quando quiser reiniciar testes.

---

## Quando usar `/settings`

Use `/settings` sempre que quiser mexer na base estrutural do fluxo mensal.

Se a acao for:

- registrar entradas: use `/income`
- acompanhar um mes especifico: use `/month/:year/:month`
- ver planejamento anual: use `/planning`
