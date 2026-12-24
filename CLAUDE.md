# Controle de Bar

App do balcão do bar: um `index.html` só (HTML, CSS e JS), sem build. Usado em tablet de 10" pelos funcionários e pelo dono. Fale com as pessoas em português simples, sem termo técnico.

## Regras que não mudam sem o responsável pedir
- Lançar um item em no máximo 3 toques.
- O total e o caixa ficam escondidos: o cliente vê a tela.
- Acesso aberto, sem PIN e sem link secreto.
- Merge na `main` publica na hora no site que o bar usa. Só o responsável faz, com o bar fechado.
- Mudou `index.html`, foto, logo, ícone ou manifest: suba o `CACHE` no `sw.js`. Foto nova entra também na lista `ARQS`.
- O repositório é público. Backup, nome, celular ou dívida de cliente nunca entram aqui, nem em PR ou exemplo de teste.
- Nunca teste no banco de verdade nem no site publicado: ele grava sozinho nas contas do bar.

## Ferramentas
- `node testes/rodar.js` testa o app inteiro com banco de mentira. Aceita grupo (`caixa banco tablet estoque links geral`), `--so "texto"` e `--app <pasta>`. As fotos das telas ficam em `testes/saida/`.
- `node ferramentas/conferir.js` confere versão, fotos, sintaxe e dados que não podem ir para o repositório.
- `node ferramentas/relatorio.js <backup> [de] [até]` tira os números de um backup.
- `node ferramentas/previsao.js <backup> [--abre datas] [--movimento 1.3 ou data=1.3] [--fora datas] [--acabou json] [--fardos json]` prevê a venda por produto e o que comprar. `node testes/previsao.js` compara a previsão com a média simples em bares inventados: rode ao mexer na conta.
- `node ferramentas/links.js entrada|precos <arquivo.json>` gera o link que lança mercadoria ou preços no app.
- `node ferramentas/cardapio.js <link.txt> --sai <pasta>` monta o cardápio que o cliente abre pelo QR code da mesa. O link vem do app: "Preços" → "Enviar preços". A página pronta é publicada fora deste site: o endereço do app nunca vai para cliente.

## Time de IAs (`.claude/agents/`)
Quando pedirem "o time", ou uma delas pelo nome, use estas em vez de fazer sozinho.

**Gestão do bar** (precisam do backup: no app, "Fechar dia" → "Enviar backup do dia", e a pessoa manda o arquivo na conversa)

| IA | Chame quando |
| :- | :- |
| `gerente` | veio um backup, querem saber como o bar está indo, ou é hora do plano da semana |
| `compras` | vão comprar, tem jogo ou feriado chegando, ou algo está acabando |
| `vendas` | querem faturar mais, rever preço, combo ou cardápio |
| `financeiro` | querem fechar o mês, cobrar fiado ou saber se dá lucro |
| `marketing` | querem encher o bar, divulgar jogo ou promoção |
| `mercadoria` | veio foto de nota fiscal, lista de preços ou produto novo |

**App**

| IA | Chame quando |
| :- | :- |
| `testador` | mudou qualquer coisa no app, ou apareceu um erro para reproduzir |
| `caixa` | mexeu em conta, pagamento, fiado, fechamento, relatório ou estoque |
| `tablet` | mexeu na tela, ou alguém achou difícil de usar |
| `banco` | mexeu na sincronização, no `banco.sql`, na memória ou no `sw.js` |
| `publicador` | antes de pedir para publicarem |
| `treinador` | os funcionários ou o dono precisam aprender a usar |

- "Plano da semana": `compras`, `vendas`, `financeiro` e `marketing` ao mesmo tempo, com o mesmo backup. Depois `gerente`, com as quatro respostas e o plano anterior, se houver. Entregue só o que o `gerente` escreveu e a lista de compra.
- "Revisa o app": `testador` primeiro. Depois `caixa`, `tablet` e `banco` ao mesmo tempo, só as que têm a ver com o que mudou. `publicador` por último.
- As IAs do app só apontam. Quem corrige é a sessão principal, que confere cada achado antes.
- As de gestão só recomendam. Comprar, mudar preço, cobrar e postar é com o dono.
- Passe a cada IA o que já se sabe e ela não vê: dias em que abre, despesas fixas, taxa da maquininha, tamanho dos fardos, decisões anteriores.
- Junte as respostas em uma só: o que precisa de decisão primeiro, sem repetir.
