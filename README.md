# Meus Gastos

Controle de gastos pessoais pensado para o celular: registre uma despesa em segundos, acompanhe o orçamento do mês e veja para onde vai o seu dinheiro.
É um PWA feito com HTML, CSS e JavaScript puro, sem framework e sem build: instala na tela inicial e funciona sem internet.

**App no ar:** https://thiagomartinsmdev.github.io/meus-gastos/

<p align="center">
  <img src="docs/screenshots/inicio.png" alt="Tela Início com o total gasto no mês, barra de orçamento, atalhos e gastos recentes" width="260">
  <img src="docs/screenshots/novo-gasto.png" alt="Tela Novo gasto com categoria sugerida pelo nome e valor em reais" width="260">
  <img src="docs/screenshots/relatorios.png" alt="Histórico por categoria com total do mês, comparação com o mês anterior e barras proporcionais" width="260">
</p>

## Funcionalidades

- **Resumo do mês:** total gasto, barra de progresso do orçamento e quanto ainda está disponível.
- **Novo gasto rápido:** a categoria é sugerida pelo nome ("uber" → Transporte), o valor tem máscara de R$ e a data vem preenchida com hoje (datas futuras não são aceitas).
- **Editar e excluir** qualquer lançamento, inclusive a data; a exclusão pede confirmação.
- **Histórico** por lançamentos ou por categoria, com navegação entre meses e variação em relação ao mês anterior.
- **Gastos fixos:** marcados como fixos, são lançados sozinhos no mês seguinte quando o dia do vencimento chega. Um fixo do dia 31 cai no último dia dos meses mais curtos.
- **Orçamento mensal** editável.
- **Exportar CSV** dos lançamentos do mês, pronto para abrir no Excel em português.
- **Backup em JSON:** exportar e importar; o arquivo é validado por inteiro antes de substituir qualquer dado.
- **Começar do zero:** apaga os dados de exemplo (ou todos os gastos) com confirmação.
- **Instalável e offline:** funciona sem internet depois da primeira visita.

## Tecnologias

- HTML, CSS e JavaScript (módulos ES), sem dependências de runtime.
- `localStorage` para guardar os dados no próprio aparelho.
- Service worker e Web App Manifest (PWA).
- `Intl.NumberFormat` e `Intl.DateTimeFormat` para moeda e datas em pt-BR.
- Testes com o executor nativo do Node (`node --test`), sem bibliotecas.

## Como rodar localmente

O app usa módulos ES e service worker, então precisa ser servido por HTTP (abrir o `index.html` direto do disco não funciona).

```bash
git clone https://github.com/thiagomartinsmdev/meus-gastos.git
cd meus-gastos

# qualquer servidor estático serve; por exemplo:
python -m http.server 8000
# ou: npx serve .
```

Depois abra http://localhost:8000.

Para rodar os testes (Node 20 ou mais recente):

```bash
node --test
```

## Estrutura de pastas

```
meus-gastos/
├── index.html            # todas as telas (seções) e o sprite de ícones SVG
├── manifest.webmanifest  # nome, cores e ícones do app instalado
├── sw.js                 # service worker: cache offline
├── css/
│   └── style.css         # tokens de design e estilos (mobile-first)
├── js/
│   ├── app.js            # interface: telas, navegação e eventos
│   ├── core.js           # regras puras: moeda, datas, totais, fixos, CSV, backup
│   ├── storage.js        # única camada que acessa o localStorage
│   └── sample-data.js    # dados fictícios da primeira abertura
├── icons/                # ícones do PWA (SVG de origem e PNGs)
├── tests/                # testes com node --test
├── docs/screenshots/     # imagens deste README
├── package.json          # só declara módulos ES e o script de teste
└── LICENSE
```

## Decisões técnicas

- **Armazenamento isolado em `storage.js`.** Nenhuma outra parte do código conhece o `localStorage`. As funções `loadData` e `saveData` já são assíncronas, então trocar por um banco ou uma API no futuro não muda quem as chama. Os dados só substituem o estado da tela depois de gravados com sucesso.
- **Valores em centavos.** Todo valor é um inteiro em centavos (R$ 23,80 = `2380`), o que evita os erros de arredondamento de ponto flutuante. A conversão para reais acontece só na exibição, com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
- **Datas como texto e fuso de São Paulo.** As datas são guardadas como `AAAA-MM-DD`, e o "hoje" é calculado no fuso `America/Sao_Paulo`, para um gasto feito às 23h não cair no dia seguinte por causa do fuso do aparelho.
- **Regras puras em `core.js`.** Cálculos, geração de fixos, CSV e validação de backup não tocam no DOM nem no armazenamento, por isso são testáveis direto no Node.
- **Gastos fixos sem data futura.** O app guarda o último dia processado (`fixedRunDate`) e, ao abrir, lança apenas os vencimentos entre esse dia e hoje. Assim nada é duplicado, uma cópia excluída não volta e meses sem abrir o app são recuperados em sequência.
- **PWA offline.** O service worker guarda os arquivos do app na instalação e responde a partir do cache, atualizando em segundo plano (*stale-while-revalidate*): o app abre na hora, mesmo sem rede, e uma versão nova aparece na abertura seguinte. As fontes ficam em cache separado depois do primeiro uso.
- **Caminhos relativos.** Manifest, service worker e ícones usam caminhos relativos, então o mesmo código funciona em `localhost` e em uma subpasta como `/meus-gastos/` no GitHub Pages.
- **Segurança dos dados.** Textos digitados são escapados antes de entrar no HTML; o CSV neutraliza células que virariam fórmula no Excel; o backup importado é validado campo a campo e só os campos conhecidos são aproveitados.

## Acessibilidade

- Botões e campos nativos (`<button>`, `<label>`, `<dialog>`, radios e checkbox reais), com foco visível.
- Contraste de texto de no mínimo 4,5:1 em todas as cores usadas.
- Alvos de toque de pelo menos 44 px.
- Ícones decorativos ocultos de leitores de tela; botões só com ícone têm `aria-label`.

## Próximos passos

- **Parcelas:** lançar compras parceladas e acompanhar as parcelas restantes.
- **Metas:** definir limites por categoria ou objetivos de economia.
- **Notificações:** lembretes de gastos fixos e avisos ao se aproximar do orçamento.
- Sincronização entre aparelhos, trocando o `storage.js` por uma API com login.

## Licença

[MIT](LICENSE) © Thiago Filipe Martins Matosinhos
