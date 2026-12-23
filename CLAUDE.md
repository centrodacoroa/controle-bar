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
- `node ferramentas/relatorio.js <backup.json> [de] [até]` tira os números de um backup.
- `node ferramentas/links.js entrada|precos <arquivo.json>` gera o link que lança mercadoria ou preços no app.

## Time de IAs (`.claude/agents/`)
Quando pedirem "o time", ou uma delas pelo nome, use estas em vez de fazer sozinho.

| IA | Chame quando |
| :- | :- |
| `testador` | mudou qualquer coisa no app, ou apareceu um erro para reproduzir |
| `caixa` | mexeu em conta, pagamento, fiado, fechamento, relatório ou estoque |
| `tablet` | mexeu na tela, ou alguém achou difícil de usar |
| `banco` | mexeu na sincronização, no `banco.sql`, na memória ou no `sw.js` |
| `publicador` | antes de pedir para publicarem |
| `mercadoria` | veio foto de nota fiscal, lista de preços ou produto novo |
| `gerente` | veio um backup, ou querem saber como o bar está indo |
| `treinador` | os funcionários ou o dono precisam aprender a usar |

- "Chama o time para revisar": `testador` primeiro. Depois `caixa`, `tablet` e `banco` ao mesmo tempo, só as que têm a ver com o que mudou. `publicador` por último.
- `testador`, `caixa`, `tablet`, `banco` e `publicador` só apontam. Quem corrige é a sessão principal, que confere cada achado antes.
- Junte as respostas em uma só: o que precisa de decisão primeiro, sem repetir.
