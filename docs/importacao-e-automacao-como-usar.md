# Como usar a Fase 17: importacao e automacao

## O que esta fase entrega

Esta fase adiciona 5 blocos operacionais ao app:

1. Importacao de extrato em `OFX` e `CSV`
2. Quick actions na dashboard para quitar despesas
3. Tags em despesas para leitura de corte
4. Alocacao automatica da sobra do mes passado nas metas
5. Resumo semanal automatico na dashboard

Ela nao cria uma pagina nova.  
Ela expande principalmente:

- `/settings`
- `/`
- `/month/:year/:month`
- `/budget`

---

## Importacao de extrato em `/settings`

### Para que serve

Ler um extrato bancario bruto e transformar isso em:

- entradas variaveis no mes
- conciliacao de despesas ja existentes
- criacao de despesas novas quando necessario

Tudo continua sendo salvo como dado bruto.  
O app **nao importa totais consolidados**.

### Onde fica

Na pagina [`/settings`](../app/pages/settings.vue), no bloco `Importacao de extrato`.

### Como usar

1. Abra `/settings`
2. Escolha um arquivo `.csv` ou `.ofx`
3. Defina o `Mes fallback`
4. Opcionalmente marque `Forcar tudo para o mes selecionado`
5. Revise o preview
6. Clique em `Importar lancamentos`

### O que cada campo faz

- `Arquivo`: extrato a ser lido
- `Mes fallback`: mes usado quando o arquivo vier sem data confiavel
- `Forcar tudo para o mes selecionado`: joga todas as linhas no mesmo ciclo, mesmo que o arquivo tenha datas diferentes

### O que o preview mostra

- descricao do lancamento
- mes de destino
- valor
- se o app entendeu como `Entrada` ou `Saida`
- categoria sugerida
- confianca da sugestao
- tags sugeridas

### Como a conciliacao funciona

- se o extrato bater com um template do mes, o app atualiza aquele lancamento e marca como pago
- se for uma entrada positiva, o app cria uma `incomeEntry`
- se for um gasto variavel repetido, o app adiciona como sub-lancamento (`entry`)
- se nao houver item correspondente, o app cria uma nova despesa

---

## Quick actions na dashboard `/`

### Para que serve

Permitir quitar despesas pendentes sem abrir o detalhe do mes.

### O que aparece

- nome da despesa
- categoria
- vencimento estimado
- valor
- tags

### Botao

- `Marcar pago`: executa o mesmo comportamento do toggle de pagamento do detalhe do mes

Use esse bloco quando a dashboard estiver sendo usada como painel diario de operacao.

---

## Resumo semanal automatico na dashboard `/`

### Para que serve

Responder rapido:

- quanto foi gasto nos ultimos 7 dias
- qual a media diaria observada
- quanto ainda sobra ou falta no mes
- quais itens puxaram mais a semana

### Como o calculo funciona

- para gastos variaveis, o app usa as datas das `entries`
- para despesas sem `entries`, o app usa `paidAt`
- se o mes estiver finalizado, ele considera o mes inteiro

### Limite importante

Se nao existir atividade suficiente com data, o bloco fica vazio de forma intencional.

---

## Tags em despesas no detalhe do mes

### Para que serve

Classificar cada gasto de forma rapida para analise de corte:

- `Essencial`
- `Lazer`
- `Pode cortar`

### Onde editar

No componente [`ExpenseItem`](../app/components/ExpenseItem.vue), dentro da pagina do mes.

### Como usar

- clique em uma tag para ativar
- clique de novo para remover
- a mesma despesa pode ter mais de uma tag

### Quando isso faz diferenca

Essas tags alimentam o bloco `Analise de corte` da dashboard.

---

## Analise de corte na dashboard `/`

### Para que serve

Separar o gasto do mes entre:

- base essencial
- lazer
- volume potencial de corte

### O que aparece

- grafico com os totais por tag
- percentual do que esta marcado como `Pode cortar`
- lista dos maiores itens cortaveis

Se esse card aparecer vazio, normalmente falta tag nas despesas do mes atual.

---

## Alocacao automatica da sobra em `/budget`

### Para que serve

Se o mes anterior terminou positivo, voce pode distribuir a sobra automaticamente entre metas abertas.

### Botao

- `Distribuir nas metas`

### Regra de distribuicao

- o app pega a sobra positiva do mes anterior
- olha o gap restante de cada meta aberta
- reparte proporcionalmente
- salva o novo `currentAmount` das metas

### Onde conferir o resultado

No proprio card `Sobra do mes passado`, que mostra:

- total alocado
- quanto foi para cada meta

---

## Como testar com a massa versionada

### Seed principal

Use o seed bruto em:

- [`app/data/seed-finance-large.json`](../app/data/seed-finance-large.json)

### O que ja existe nesse seed para validar a fase

- meses reais ate `2026-04`
- tags explicitas no ciclo mais recente
- gastos variaveis com `entries` datadas
- despesas pendentes para quick action
- metas abertas para validar a distribuicao automatica

---

## Fluxo recomendado de teste

1. Popular dados de teste em `/settings`
2. Abrir `/`
3. Validar `Quick actions`, `Resumo semanal` e `Analise de corte`
4. Abrir um `/month/:year/:month` e alterar tags manualmente
5. Voltar para `/` e confirmar a mudanca na analise
6. Abrir `/budget`
7. Usar `Distribuir nas metas`
8. Conferir o reflexo em `/goals`
