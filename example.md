# Paletas de Cores do Aplicativo

Este documento define 4 paletas de cores para o aplicativo:
1. Tema Dark
2. Tema Light
3. Tema Cyberpunk
4. Tema Vintage

Cada paleta foi estruturada com cores funcionais para uso em interface, mantendo consistência visual e facilidade de implementação.

---

## 1. Tema Dark

### Conceito
Tema escuro moderno, elegante e confortável para uso prolongado. Ideal para interfaces sofisticadas, dashboards, apps de produtividade e experiências com estética tech.

### Paleta
- `background`: `#0D1117`
- `surface`: `#161B22`
- `card`: `#1F2630`
- `primary`: `#4F8CFF`
- `secondary`: `#7C5CFF`
- `accent`: `#22C55E`
- `text_primary`: `#F5F7FA`
- `text_secondary`: `#9CA3AF`
- `border`: `#2D3748`
- `error`: `#EF4444`

### Características Visuais
- Visual premium
- Contraste equilibrado
- Boa legibilidade
- Estética tecnológica e discreta

### Uso Recomendado
- Aplicativos de produtividade
- Dashboards
- Fintechs
- Plataformas com visual moderno e profissional

---

## 2. Tema Light

### Conceito
Tema claro, limpo e profissional. Pensado para interfaces amigáveis, organizadas e com excelente leitura.

### Paleta
- `background`: `#F8FAFC`
- `surface`: `#FFFFFF`
- `card`: `#EEF2F7`
- `primary`: `#2563EB`
- `secondary`: `#7C3AED`
- `accent`: `#14B8A6`
- `text_primary`: `#0F172A`
- `text_secondary`: `#64748B`
- `border`: `#DCE3EC`
- `error`: `#DC2626`

### Características Visuais
- Leve
- Moderna
- Clara
- Confiável

### Uso Recomendado
- Apps de estudo
- Plataformas de serviço
- Produtos corporativos
- E-commerce
- Sistemas com foco em usabilidade

---

## 3. Tema Cyberpunk

### Conceito
Tema futurista, vibrante e marcante. Inspirado em neon, cidades tecnológicas, interfaces sci-fi e estética digital ousada. Deve transmitir energia, inovação e impacto visual.

### Paleta
- `background`: `#09090F`
- `surface`: `#11131A`
- `card`: `#191C26`
- `primary`: `#FF2BD6`
- `secondary`: `#00E5FF`
- `accent_purple`: `#8B5CF6`
- `accent_green`: `#00FFA3`
- `highlight`: `#FFE600`
- `text_primary`: `#F4F7FF`
- `text_secondary`: `#A1A8C3`
- `border`: `#2A2F45`

### Características Visuais
- Futurista
- Neon
- Ousada
- Energética
- Forte identidade visual

### Diretrizes de Uso
- Priorizar fundo escuro
- Usar 1 cor neon principal por tela
- Usar a segunda cor neon como destaque
- Aplicar cores vibrantes em botões, links, ícones e detalhes
- Evitar excesso de cores simultâneas para não poluir a interface

### Uso Recomendado
- Apps gamers
- Interfaces experimentais
- Plataformas de entretenimento
- Produtos com identidade jovem e futurista

---

## 4. Tema Vintage

### Conceito
Tema nostálgico com referência a papel envelhecido, cartazes antigos, tons terrosos, sépia e estética clássica. Ideal para transmitir tradição, história e calor visual.

### Paleta
- `background`: `#F5E9D3`
- `surface`: `#EAD7B7`
- `card`: `#DCC3A1`
- `primary`: `#8A5A44`
- `secondary`: `#6E6A3B`
- `accent`: `#B56A3C`
- `deep_red`: `#7A3B2E`
- `text_primary`: `#3B2A1F`
- `text_secondary`: `#6F5A46`
- `border`: `#B89B7A`

### Características Visuais
- Retrô
- Aconchegante
- Clássica
- Artesanal
- Antiga sem perder sofisticação

### Uso Recomendado
- Apps editoriais
- Livrarias
- Cafeterias
- Antiguidades
- Experiências narrativas e culturais

---

# Resumo das Paletas

## Dark
- `#0D1117`
- `#161B22`
- `#1F2630`
- `#4F8CFF`
- `#7C5CFF`
- `#22C55E`
- `#F5F7FA`

## Light
- `#F8FAFC`
- `#FFFFFF`
- `#EEF2F7`
- `#2563EB`
- `#7C3AED`
- `#14B8A6`
- `#0F172A`

## Cyberpunk
- `#09090F`
- `#11131A`
- `#191C26`
- `#FF2BD6`
- `#00E5FF`
- `#8B5CF6`
- `#00FFA3`
- `#FFE600`
- `#F4F7FF`

## Vintage
- `#F5E9D3`
- `#EAD7B7`
- `#DCC3A1`
- `#8A5A44`
- `#6E6A3B`
- `#B56A3C`
- `#7A3B2E`
- `#3B2A1F`

---

# Estrutura Sugerida para Implementação

Cada tema pode seguir esta estrutura base:

```json
{
  "background": "",
  "surface": "",
  "card": "",
  "primary": "",
  "secondary": "",
  "accent": "",
  "text_primary": "",
  "text_secondary": "",
  "border": "",
  "error": ""
}