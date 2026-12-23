# Controle de Bar

App de anotação do balcão: substitui o caderno de contas. Uma tela só, imitando a folha do caderno.

- `index.html`: o app inteiro (HTML, CSS e JS num arquivo só)
- `sw.js` + `manifest.webmanifest`: abre sem internet e pode ser instalado na tela inicial
- Feito para celular e para tablet de 10" (em pé ou deitado; deitado mostra a conta em duas colunas)
- Dados ficam no próprio aparelho (localStorage `bar_v2`) e são compartilhados entre os aparelhos pelo banco online (`banco/banco.sql`). Sem internet continua funcionando e sobe depois. O backup é um arquivo `.txt` (JSON por dentro; os antigos são `.json` e continuam valendo), enviado pelo botão "Enviar backup" (área do dono ou "Fechar dia")

Regra que manda em tudo: lançar um item em no máximo 3 toques.

Publicado pelo GitHub Pages a partir da branch `main`: https://centrodacoroa.github.io/controle-bar/
