# Como usar a página `/budget`

## Para que serve

A página **Orçamento Inteligente** existe para responder 4 perguntas:

1. Quanto eu quero gastar por categoria neste ciclo?
2. No ritmo atual, vou estourar esse orçamento?
3. Como separar o dinheiro por finalidade sem me perder?
4. O que fazer com sobra de caixa e com a reserva de emergência?

Ela não substitui a página do mês.  
Ela funciona como **camada de planejamento e leitura**, enquanto a página [`/month/:year/:month`](../app/pages/month/[year]/[month].vue) continua sendo a tela operacional de lançamentos.

---

## Diferença entre orçamento, limite e envelope

### Orçamento por categoria
- É um **teto mensal planejado** por categoria.
- Exemplo: `Variáveis = R$ 3.400`.
- Serve para projeção, comparação histórica e velocidade de gasto.

### Spending limit
- É um **alerta pontual** por categoria ou template.
- Exemplo: avisar quando `Mercado` chegar em 80% do teto.
- Fica mais ligado a aviso de risco do que a planejamento global.

### Envelope digital
- É uma **separação intencional de verba**.
- Exemplo: `Mercado do mês = R$ 1.800`, `Delivery = R$ 520`.
- Pode ser livre, por categoria ou por template específico.

Resumo curto:
- `orcamento` = teto estratégico
- `spending limit` = alerta
- `envelope` = dinheiro separado para uma finalidade

---

## Como ler o topo da página

### Mês de referência
- Define qual mês será usado para comparar gasto, envelope, velocidade e sobra.
- A leitura da página inteira muda com esse select.

### Atual lógico
- Mostra o mês que o app considera como "corrente".
- Segue a regra já usada na dashboard:
- se o mês do calendário foi finalizado, o atual lógico vira o próximo mês
- se não foi finalizado, continua no mês do calendário

---

## O que significa cada card de resumo

### Orçamento configurado
- Soma todos os orçamentos ativos por categoria.
- Mostra o tamanho do teto mensal planejado.

### Gasto no recorte
- Soma o que realmente foi gasto no mês selecionado.
- Serve para comparar com o orçamento configurado.

### Categorias no trilho
- Conta quantas categorias estão dentro do teto.
- Se aparecer `3/4`, então 3 categorias estão dentro do orçamento e 1 não.

### Risco no ritmo atual
- Conta quantas categorias devem estourar se o padrão de gasto continuar igual.
- Não depende só do valor já gasto.
- Depende do **ritmo diário projetado**.

### Reserva de emergência
- Converte a reserva atual em **meses de cobertura**.
- Usa a média de gastos recentes como base.

---

## Bloco “Teto por categoria”

### Para que serve
- Cadastrar ou ajustar o orçamento mensal de cada categoria principal:
- `Cartões`
- `Fixos`
- `Empréstimos`
- `Variáveis`

### Campos
- `Categoria`: qual grupo vai receber o teto.
- `Valor mensal (R$)`: orçamento desejado.
- `Nota`: contexto opcional.

### Botões
- `Limpar`: zera o formulário e sai do modo de edição.
- `Criar orçamento`: cria um novo teto.
- `Salvar orçamento`: atualiza um teto já existente.

### Quando usar
- Quando você quer dizer para o app:
- “neste mês eu aceito gastar até X nessa categoria”

---

## Bloco “Envelope digital”

### Para que serve
- Separar verba mensal por finalidade.
- Ideal para áreas em que você quer controle fino, sem misturar tudo no orçamento geral.

### Campos
- `Nome`: nome do envelope.
- `Alocação (R$)`: quanto dinheiro você quer reservar.
- `Escopo`:
- `Livre`: envelope genérico
- `Categoria`: envelope cobre uma categoria inteira
- `Template`: envelope cobre um item/template específico
- `Nota`: regra opcional

### Botões
- `Limpar`: reseta o formulário.
- `Criar envelope`: cria um envelope novo.
- `Salvar envelope`: atualiza um envelope existente.

### Exemplo real
- `Mercado do mês` ligado ao template `Mercado`
- `Reserva flex` sem vínculo, para imprevistos pequenos

---

## Gráficos

### “Orçamento vs gasto”
- Compara 3 coisas por categoria:
- teto atual
- gasto real
- sugestão histórica

Uso:
- ajuda a enxergar rápido se seu teto está apertado, folgado ou fora da realidade.

### “Ritmo de gasto”
- Mostra o percentual projetado de consumo do orçamento.
- Se passar de `100%`, o app entende que essa categoria tende a estourar.

### “Tendência da categoria”
- Mostra o histórico recente de uma categoria específica.
- O select ao lado troca a categoria analisada.
- A linha tracejada representa o teto do orçamento.

### “Envelopes do ciclo”
- Compara quanto foi alocado em cada envelope e quanto já foi consumido.

---

## Lista “Categorias configuradas”

Cada linha mostra a leitura operacional de uma categoria.

### O que aparece
- `gasto`: valor real consumido no mês
- `sobra`: quanto ainda resta dentro do teto
- `sem teto`: categoria ainda sem orçamento configurado
- `ritmo`: média diária e projeção final do mês

### Botões
- `Usar sugestão`: aplica o valor sugerido pelo histórico como orçamento real.
- `Editar`: joga aquela categoria no formulário do topo para ajuste.
- `Excluir`: remove o orçamento da categoria.

### Como interpretar
- `soft-success`: categoria saudável
- `soft-warning`: precisa atenção
- `soft-danger`: já estourou ou tende a estourar

---

## Lista “Envelopes ativos”

Cada envelope mostra:
- nome
- escopo
- valor reservado
- percentual usado
- quanto resta ou quanto falta

### Botões
- `Editar`: carrega o envelope no formulário.
- `Excluir`: remove o envelope.

Use essa área quando quiser responder:
- “quanto ainda tenho reservado só para isso?”

---

## Bloco “Sobra do mês passado”

### Para que serve
- Analisar o saldo positivo do mês anterior e sugerir um destino.

### O que a tela sugere
- reforçar metas
- acelerar wishlist
- dividir a sobra entre metas e wishlist
- priorizar reserva/metas quando a cobertura ainda está baixa

### Botões
- `Distribuir nas metas`: pega a sobra positiva do mês anterior e aloca proporcionalmente entre metas ainda abertas.
- `Abrir metas`: leva para `/goals`
- `Abrir wishlist`: leva para `/wishlist`

Importante:
- o card continua trazendo uma **sugestão de decisão**, mas agora o botão `Distribuir nas metas` executa a alocação automática nas metas.
- a distribuição respeita o gap restante de cada meta aberta, então metas quase concluídas recebem menos e metas mais distantes recebem mais.

---

## Bloco “Reserva de emergência”

### Para que serve
- Traduzir o valor guardado em meses de proteção.

### O que aparece
- `Cobertura`: quantos meses a reserva cobre
- `Média mensal`: base usada para cálculo
- `Meta de 6 meses`: alvo recomendado nesta versão
- `Gap restante`: quanto falta para chegar no alvo

### Como ler
- se a cobertura estiver baixa, a página tende a sugerir mais prudência com sobra do mês
- se a cobertura estiver alta, abre mais espaço para wishlist e decisões menos defensivas

---

## Bloco “Sugestões do próximo ciclo”

### Para que serve
- Mostrar os gastos variáveis recorrentes que o app detectou no histórico.
- Exemplo: `Uber`, `Mercado`, `Delivery`.

### Como funciona
- Quando um mês novo é criado, essas sugestões ficam disponíveis no detalhe do mês.
- Elas aparecem como sugestão, não entram automaticamente no total.
- O usuário escolhe aplicar ou ignorar cada uma.

### Botão principal
- `Criar mês com sugestões`:
- cria o próximo mês e leva para a página do mês
- mantém as sugestões prontas para aplicação

- `Abrir mês`:
- aparece quando esse mês já existe

---

## Fluxo recomendado de uso

1. Escolha o `Mês de referência`.
2. Cadastre o `Teto por categoria`.
3. Crie `Envelopes` para os gastos que precisam de controle fino.
4. Veja `Orçamento vs gasto` e `Ritmo de gasto`.
5. Ajuste categorias usando `Usar sugestão` ou `Editar`.
6. Confira a `Sobra do mês passado` e a `Reserva de emergência`.
7. Abra o próximo mês por `Criar mês com sugestões`.

---

## Quando abrir essa página

- Quando quiser planejar o mês antes de lançar tudo.
- Quando sentir que está gastando “sem saber onde o teto está”.
- Quando quiser decidir se sobra vai para metas ou wishlist.
- Quando quiser medir se a reserva atual está suficiente.

---

## Limitações atuais

- A página sugere alocação, mas não move dinheiro automaticamente.
- A análise depende da qualidade do histórico salvo no app.
- Gastos variáveis recorrentes só aparecem como sugestão quando existe histórico suficiente.

---

## Arquivos relacionados

- Página: [`app/pages/budget.vue`](../app/pages/budget.vue)
- Cálculos: [`app/composables/useBudgetPlanner.ts`](../app/composables/useBudgetPlanner.ts)
- Store: [`app/stores/finance.ts`](../app/stores/finance.ts)
