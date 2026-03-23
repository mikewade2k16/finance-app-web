# Como usar a pagina `/achievements`

## Para que serve

A pagina **Conquistas e saude financeira** transforma o historico do app em uma leitura mais direta de desempenho.

Ela responde 5 perguntas:

1. O mes atual ficou no azul?
2. Existe sequencia de meses saudaveis?
3. O gasto do ciclo esta melhorando ou piorando?
4. As contas com vencimento foram pagas no prazo?
5. Qual e a nota geral de saude financeira agora?

Ela nao substitui:
- `/month/:year/:month` para operacao do mes
- `/budget` para orcamento e limites
- `/goals` para metas
- `/debts` para dividas

Ela funciona como **painel de leitura e incentivo**, usando os dados brutos do app para gerar badges e score.

---

## Filtros do topo

### Mes de referencia
- Define qual mes sera usado para calcular os badges principais.
- O select mostra apenas meses que existem no store.

### Janela
- Define quantos meses entram nos graficos e no historico da tela.
- Opcoes:
- `Ultimos 6 meses`
- `Ultimos 12 meses`
- `Todo o historico`

### Atual logico
- Mostra o mesmo mes logico usado pela dashboard.
- Regra:
- se o mes do calendario estiver finalizado, o app considera o proximo mes
- se nao estiver finalizado, continua no mes do calendario

---

## Cards de resumo

### Score de saude
- Nota geral de `0 a 100`.
- Mistura:
- saldo
- limites/orcamentos
- metas
- dividas

### Badges ativos
- Mostra quantos badges estao ativos no mes de referencia.
- O total atual da fase e `5`.

### Streak atual
- Quantos meses seguidos fecharam com saldo positivo.

### Meses no azul
- Quantos meses do recorte selecionado terminaram com saldo positivo.

---

## Regras de cada badge

### Mes no azul
- Ativa quando:
- `renda total do mes > gasto total do mes`

### Streak
- Ativa quando existe sequencia de meses positivos.
- A tela mostra quantos meses positivos consecutivos existem ate o mes de referencia.

### Economista
- Ativa quando o gasto do mes atual fica abaixo da media dos 3 meses anteriores.
- Se nao houver 3 meses anteriores suficientes, a tela mostra que ainda falta historico.

### Meta batida
- Ativa quando pelo menos uma meta em `/goals` chega ou passa do valor alvo.
- A pagina tambem mostra a proxima meta mais perto de ser concluida, se ainda nao houver badge ativo.

### Tudo quitado
- Ativa quando todas as despesas com vencimento conhecido foram pagas ate a data limite.
- Para isso, a pagina usa:
- `dueDay` do template ou cartao
- `paidAt` da despesa

Importante:
- despesas sem vencimento conhecido nao entram nesse badge
- despesas pagas sem `paidAt` ficam fora do status de quitação em dia

---

## Bloco “Saldo e gasto do recorte”

### O que mostra
- linha de `saldo`
- linha de `gasto`
- linha tracejada com `media de gasto dos 3 meses anteriores`

### Como usar
- Se o saldo esta caindo, o badge `Mes no azul` tende a falhar.
- Se o gasto atual esta acima da media 3m, o badge `Economista` tende a ficar pendente.

---

## Bloco “Historico de badges”

### O que mostra
- barras mensais para:
- `Mes no azul`
- `Economista`
- `Tudo quitado`

### Como ler
- valor `1` = badge ativo no mes
- valor `0` = badge nao ativo

Esse bloco serve para identificar consistencia, nao so um resultado isolado.

---

## Bloco “Componentes do score”

### O que mostra
- quanto cada eixo contribui para a nota final:
- `Saldo`
- `Limites`
- `Metas`
- `Dividas`

### Como interpretar
- Um score alto em `Saldo` com score baixo em `Limites` significa que ainda existe folga financeira, mas a disciplina de teto esta ruim.
- Um score alto em `Metas` com score baixo em `Dividas` mostra patrimonio andando, mas com comprometimento ainda pesado.

---

## Bloco “Guardrails do mes”

### O que entra aqui
- orcamentos ativos de `/budget`
- spending limits de `/settings`

### O que cada linha mostra
- nome do guardrail
- gasto atual
- teto
- barra de consumo
- percentual de alerta

### Tons visuais
- `soft-success`: dentro da faixa confortavel
- `soft-warning`: perto do teto
- `soft-danger`: estourado

---

## Bloco “Pendencias do badge Tudo quitado”

### Para que serve
- Mostrar exatamente o que ainda impede o badge de ficar ativo.

### Status possiveis
- `Ainda nao pago`
- `Pago apos o vencimento`
- `Pago sem data registrada`

### Botao
- `Abrir mes`: leva para a pagina operacional do mes de referencia

---

## Bloco “Acoes para subir de nivel”

### Para que serve
- Gerar proximos passos objetivos, sem voce precisar interpretar tudo sozinho.

### Exemplos de sugestao
- abrir o mes para corrigir saldo
- abrir metas para concluir a mais proxima
- abrir budget para reforcar guardrails
- abrir debts para atacar o pior componente do score

---

## Botoes e links da pagina

### Abrir mes
- Vai para o detalhe do mes selecionado.
- Use quando quiser agir sobre pagamentos, saldo e despesas reais.

### Abrir planejamento
- Vai para `/planning`.
- Melhor para enxergar sequencia de meses e contexto anual.

### Abrir orcamento
- Vai para `/budget`.
- Melhor para corrigir teto e velocidade de gasto.

### Abrir metas
- Vai para `/goals`.
- Melhor para concluir uma meta e ativar `Meta batida`.

### Abrir pagina
- Atalho contextual para a area que mais precisa de ajuste no momento.

---

## Fluxo recomendado de uso

1. Escolha o `Mes de referencia`.
2. Veja `Score de saude` e `Badges ativos`.
3. Leia os 5 badges para entender o que ja esta bom e o que ainda falta.
4. Abra `Historico de badges` para descobrir se o problema e pontual ou recorrente.
5. Veja `Componentes do score` para achar o eixo mais fraco.
6. Use `Pendencias do badge Tudo quitado` para corrigir vencimentos.
7. Use `Acoes para subir de nivel` para abrir a pagina certa e agir.

---

## Regras importantes desta versao

### O score nao e salvo
- A pagina nao grava score pronto no storage nem no seed.
- Tudo e calculado a partir dos dados brutos.

### O badge Tudo quitado depende de data
- Sem `paidAt`, nao existe como provar se a conta foi paga antes ou depois do vencimento.
- Por isso a massa de seed agora inclui `paidAt` nas despesas pagas.

### O badge Meta batida olha o estado atual das metas
- Nesta versao, ele considera metas concluidas pelo valor atual salvo em `/goals`.
- Ele nao usa historico de depositos por data.

### O historico de limites usa a configuracao atual
- Como o app ainda nao guarda versoes historicas de orcamento/limites por mes, a leitura do score usa a configuracao ativa no momento.

---

## Quando consultar esta pagina

- no fechamento do mes
- ao abrir um novo ciclo
- antes de revisar metas
- quando o score parecer incoerente com a sensacao do mes
- quando quiser descobrir por que a saude financeira caiu mesmo sem divida nova
