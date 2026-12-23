#!/usr/bin/env node
// Compara a previsão de compra com a média simples em bares inventados, onde se sabe a procura certa.
//   node testes/previsao.js [bares por cenário, padrão 100]
// Serve para comparar jeitos de prever e acertar a folga. NÃO prova quanto a previsão acerta no bar de verdade: aqui o movimento segue as regras escritas neste arquivo.
const { aprende } = require('../ferramentas/previsao');
const CENARIOS = {
  comum: 'semana comum', cresce: 'movimento sobe 6% por semana', caiu: 'movimento cai 35% de uma semana para cá', jogos: 'alguns dias passados de jogo, ninguém avisou',
  avisou: 'os mesmos jogos, com --fora', feriado: 'um dia cheio pela frente, ninguém avisou', previu: 'o mesmo dia cheio, com --movimento', mistura: 'cada produto tem seu dia forte', rodada: 'venda sai em rodada de 1 a 5', acabou: 'os 3 mais vendidos às vezes acabam', marcou: 'os mesmos dias, com --acabou',
};
const DIAS = [4, 8, 12, 16, 24, 40], PRODUTOS = 14, sem = d => new Date(d + 'T12:00:00Z').getUTCDay();
const sorteio = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const chega = (r, m) => { if (m > 60) return Math.max(0, Math.round(m + Math.sqrt(m) * normal(r))); const l = Math.exp(-m); let k = -1, p = 1; do { k++; p *= r(); } while (p > l); return k; };

function bar(semente, cen, nd) {
  const r = sorteio(semente * 7919 + nd * 13), ws = [[4, 5, 6, 0], [5, 6, 0], [3, 4, 5, 6, 0], [2, 3, 4, 5, 6, 0]][Math.floor(r() * 4)], sm = ws.length, f = {};
  ws.forEach(w => { f[w] = ({ 6: 1.5, 5: 1.25, 0: 0.95 }[w] || 0.65) * Math.exp(0.2 * normal(r)); }); const mf = ws.reduce((s, w) => s + f[w], 0) / sm;
  const total = 35 + r() * 110, cauda = 1 + r() * 0.65, varia = 0.12 + r() * 0.2, parte = Array.from({ length: PRODUTOS }, (_, i) => 1 / (i + 1) ** cauda), sp = parte.reduce((s, x) => s + x, 0);
  const seu = parte.map(() => ws.map(() => cen === 'mistura' ? Math.exp(0.5 * normal(r)) : 1)), cheios = [], faltas = {}, dias = [];
  for (let t = Date.UTC(2026, 9, 1, 12); dias.length < nd + sm; t += 864e5) {
    const dia = new Date(t).toISOString().slice(0, 10), w = sem(dia), i = dias.length; if (!ws.includes(w)) continue;
    let g = f[w] / mf; if (cen === 'cresce') g *= 1.06 ** ((i - nd) / sm); if (cen === 'caiu' && i >= nd - sm) g *= 0.65;
    const s = r(); if ((cen === 'jogos' || cen === 'avisou') && i < nd && s < 0.12) { g *= 1.7; cheios.push(dia); } if ((cen === 'feriado' || cen === 'previu') && i === nd + sm - 2) { g *= 1.6; cheios.push(dia); }
    const noite = Math.exp(varia * normal(r) - varia ** 2 / 2), qtd = {}, certo = {};
    parte.forEach((x, p) => {
      const nome = 'p' + p, m = total * x / sp * g * seu[p][ws.indexOf(w)]; let n = 0; if (cen === 'rodada') for (let k = chega(r, m * noite / 3); k--;) n += 1 + Math.floor(r() * 5); else n = chega(r, m * noite);
      if ((cen === 'acabou' || cen === 'marcou') && p < 3 && i < nd && r() < 0.25) { const max = Math.floor(m * 0.6); if (n > max) { n = max; (faltas[nome] ||= []).push(dia); } }
      certo[nome] = m; if (n) qtd[nome] = n;
    });
    dias.push({ dia, qtd, certo });
  }
  return { antes: dias.slice(0, nd), semana: dias.slice(nd), cheios, faltas };
}
function mede(cen, nd, bares, de = 1) {
  const z = () => ({ dia: 0, sem: 0, falta: 0, sobra: 0 }), R = { nova: z(), media: z(), certo: z() }; let v = 0, n = 0;
  for (let s = de; s < de + bares; s++) {
    const b = bar(s, cen, nd), limpo = cen === 'avisou' ? b.antes.filter(d => !b.cheios.includes(d.dia)) : b.antes, m = aprende(limpo.length < 4 ? b.antes : limpo, cen === 'marcou' ? b.faltas : {});
    for (let p = 0; p < PRODUTOS; p++) {
      const nome = 'p' + p, real = b.semana.map(d => d.qtd[nome] || 0), tr = real.reduce((x, y) => x + y, 0), med = b.antes.reduce((x, d) => x + (d.qtd[nome] || 0), 0) / nd; v += tr; n++;
      const por = { nova: b.semana.map(d => m.dia(nome, d.dia, cen === 'previu' && b.cheios.includes(d.dia) ? 1.6 : 1)), media: real.map(() => med), certo: b.semana.map(d => d.certo[nome]) };
      for (const k in R) {
        const t = por[k].reduce((x, y) => x + y, 0), compra = Math.ceil(t + (k === 'nova' ? m.folga(nome, por[k]) : k === 'media' ? 1.28 * Math.sqrt(t) : 0)), o = R[k];
        o.dia += por[k].reduce((x, y, i) => x + Math.abs(y - real[i]), 0); o.sem += Math.abs(t - tr); o.falta += tr > compra; o.sobra += Math.max(0, compra - tr);
      }
    }
  }
  for (const k in R) { const o = R[k]; o.dia *= 100 / v; o.sem *= 100 / v; o.sobra *= 100 / v; o.falta *= 100 / n; }
  return R;
}
module.exports = { mede, CENARIOS, DIAS };
if (require.main === module) {
  const bares = +process.argv[2] || 100, p = x => x.toFixed(0).padStart(3) + '%';
  console.log('Vendas inventadas. Erro por dia e por semana, por produto: previsão / média simples / sabendo a média certa (só o acaso).\nFaltou: produtos em que a compra da semana não deu (previsão / média). Sobrou: unidades a mais (previsão).\n');
  for (const c in CENARIOS) { console.log(`${CENARIOS[c]}`); for (const nd of DIAS) { const { nova: a, media: b, certo: z } = mede(c, nd, bares); console.log(`  ${String(nd).padStart(2)} dias   dia ${p(a.dia)}/${p(b.dia)}/${p(z.dia)}   semana ${p(a.sem)}/${p(b.sem)}/${p(z.sem)}   faltou ${p(a.falta)}/${p(b.falta)}   sobrou ${p(a.sobra)}`); } }
}
