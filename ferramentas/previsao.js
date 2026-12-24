#!/usr/bin/env node
// Prevê quanto cada produto vai sair e quanto comprar, a partir de um backup do app.
//   node ferramentas/previsao.js <backup.json> [opções]
//   --abre 2027-01-08,2027-01-09      dias em que o bar vai abrir (padrão: os próximos 7 dias corridos, nos dias da semana em que ele costuma vender)
//   --movimento 1.3                   30% a mais em todos os dias. Só um dia: 2027-01-09=1.5,2027-01-10=0.8. Só use com um motivo.
//   --fora 2026-12-19                 dias passados fora do comum (jogo, festa, temporal): a previsão não aprende com eles
//   --acabou '{"Original":["2026-12-18"]}'   dias em que o produto acabou no meio da noite: a venda foi menor que a procura
//   --fardos '{"Original":24}'        para fechar a compra em fardo cheio
// Conta: venda por dia aberto (os dias recentes pesam mais) x força do dia da semana + folga + aviso mínimo - o que tem.
// Os números de ajuste (8, 1, 15, 6) foram escolhidos com vendas simuladas: node testes/previsao.js refaz a comparação.
const DIA = 864e5, meio = d => new Date(d + 'T12:00:00Z'), soma = (d, n) => new Date(+meio(d) + n * DIA).toISOString().slice(0, 10), sem = d => meio(d).getUTCDay();
const r1 = v => Math.round(v * 10) / 10, SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/* dias: [{dia, qtd:{produto:n}}] em ordem; acabou: {produto:[dias]}. Aprende a venda por produto, a força de cada dia da semana e quanto tudo isso varia. */
function aprende(dias, acabou = {}) {
  const n = dias.length, w = dias.map(d => sem(d.dia)), peso = dias.map((_, i) => 0.5 ** ((n - 1 - i) / 8)), sp = peso.reduce((s, x) => s + x, 0);
  const tot = dias.map(d => Object.values(d.qtd).reduce((s, x) => s + x, 0));
  // força do dia da semana, puxada para 1 enquanto há poucas semanas; o nível desconta a força, então as duas contas se acertam em voltas
  let F = Array(7).fill(1), L = 1;
  for (let v = 0; v < 12; v++) {
    L = tot.reduce((s, x, i) => s + peso[i] * x / F[w[i]], 0) / sp || 1;
    F = F.map((_, d) => { let a = 1, b = 1; tot.forEach((x, i) => { if (w[i] === d) { a += x / L; b++; } }); return a / b; });
  }
  const efetivos = sp * sp / peso.reduce((s, x) => s + x * x, 0); // dias que contam de verdade, já que os antigos pesam menos
  // quanto o movimento da casa inteira foge do previsto, além do acaso (parte de 22% e vai trocando pelo que o bar mostra)
  const phi2 = Math.max(0.005, (6 * 0.22 ** 2 + tot.reduce((s, x, i) => { const m = L * F[w[i]]; return s + (x / m - 1) ** 2 - 1 / m; }, 0)) / (6 + Math.max(0, n - 2)));
  const guarda = {};
  const produto = nome => guarda[nome] ||= (() => {
    const sem_falta = dias.map(d => !(acabou[nome] || []).includes(d.dia)), vale = sem_falta.some(Boolean) ? sem_falta : dias.map(() => true);
    const q = dias.map(d => d.qtd[nome] || 0), g = peso.map((x, i) => vale[i] ? x : 0), fatia = q.reduce((s, x, i) => s + g[i] * x, 0) / (tot.reduce((s, x, i) => s + g[i] * x, 0) || 1);
    // produto que sai mais num dia (caipirinha no sábado) ganha força própria, conforme aparecem vendas
    const f = F.map((x, d) => { let a = 15, b = 15; q.forEach((y, i) => { if (w[i] === d) { a += g[i] * y; b += g[i] * fatia * tot[i]; } }); return x * a / b; });
    const nivel = q.reduce((s, x, i) => s + g[i] * x, 0) / g.reduce((s, x, i) => s + x * f[w[i]], 0);
    let a = 6, b = 6; q.forEach((x, i) => { const m = nivel * f[w[i]]; if (vale[i] && m > 0) { a += (x - m) ** 2 / (m + phi2 * m * m); b++; } }); // sai em rodada, não de um em um
    return { nivel, f, junto: Math.max(1, a / b) };
  })();
  const dia = (nome, d, mov = 1) => { const p = produto(nome); return p.nivel * p.f[sem(d)] * mov; };
  // folga: acaso das vendas + noite mais cheia que o comum + o quanto ainda não se conhece o bar. Feita para faltar em cerca de 1 a cada 10
  const folga = (nome, por) => { const s = por.reduce((x, y) => x + y, 0), s2 = por.reduce((x, y) => x + y * y, 0), j = produto(nome).junto; return 1.28 * Math.sqrt(j * (s + phi2 * s2) + (s * s * phi2 + j * s * por.length) / efetivos); };
  // erro que sobra mesmo sabendo a média certa (variação v em torno de m)
  const acaso = m => { const v = m + phi2 * m * m; return Math.min(2 * m, Math.sqrt(2 / Math.PI * v)); };
  return { F, dia, folga, acaso };
}
/* refaz o passado: prevê cada um dos últimos dias só com o que se sabia antes dele */
function acerto(dias, acabou) {
  let e = 0, em = 0, v = 0, n = 0, piso = 0, faltou = 0, casos = 0;
  for (let i = Math.max(4, dias.length - 8); i < dias.length; i++) {
    const antes = dias.slice(0, i), m = aprende(antes, acabou), d = dias[i], nomes = new Set(antes.flatMap(x => Object.keys(x.qtd)).concat(Object.keys(d.qtd))); n++;
    for (const nome of nomes) {
      if ((acabou[nome] || []).includes(d.dia)) continue; // não se sabe quanto teria saído
      const real = d.qtd[nome] || 0, p = m.dia(nome, d.dia); v += real; e += Math.abs(real - p); piso += m.acaso(p); em += Math.abs(real - antes.reduce((s, x) => s + (x.qtd[nome] || 0), 0) / i);
      casos++; if (real > Math.ceil(p + m.folga(nome, [p]))) faltou++;
    }
  }
  const pct = x => Math.round(x / v * 100);
  return n >= 2 && v ? { dias_testados: n, erro_medio_pct: pct(e), erro_da_media_simples_pct: pct(em), erro_so_do_acaso_pct: pct(piso), teria_faltado_pct: Math.round(faltou / casos * 100) } : null;
}
/* os 4 últimos dias venderam o quanto se esperava antes deles? Avisa quando o bar mudou de patamar, que é onde a previsão mais erra */
function mudou(dias, acabou) {
  if (dias.length < 12) return null; // com menos, 1 em cada 4 avisos seria falso
  const antes = dias.slice(0, -4), m = aprende(antes, acabou), nomes = new Set(antes.flatMap(d => Object.keys(d.qtd))); let real = 0, prev = 0;
  for (const d of dias.slice(-4)) { real += Object.values(d.qtd).reduce((s, x) => s + x, 0); for (const n of nomes) prev += m.dia(n, d.dia); }
  const x = Math.round(real / prev * 100) / 100;
  return { ultimos_4_dias_contra_o_esperado: x, ...(x < 0.75 || x > 1.33 ? { atencao: 'o movimento mudou: pergunte o motivo antes de comprar' } : {}) };
}
/* faixas tiradas de vendas simuladas (testes/previsao.js), não do bar de verdade */
function confia(n) {
  if (n < 8) return 'baixa: menos de 8 dias com venda. Use só para ter uma ideia e compre em duas vezes';
  if (n < 16) return 'começando: dá para usar na compra da semana, conferindo com quem trabalha no balcão';
  return 'boa para semana comum. Jogo, feriado e mudança de movimento ela não adivinha';
}
function preve({ hoje, dias, produtos }, { aberturas, movimento = 1, fardos = {}, fora = [], acabou = {} } = {}) {
  for (const d of fora) if (!dias.some(x => x.dia === d)) throw Error('--fora: não há venda no dia ' + d);
  for (const n in acabou) if (!produtos.some(p => p.nome === n)) throw Error('--acabou: produto que não existe: ' + n); else for (const d of acabou[n]) if (!dias.some(x => x.dia === d)) throw Error('--acabou: não há venda no dia ' + d);
  const todos = dias; dias = dias.filter(d => !fora.includes(d.dia));
  if (dias.length < 4) throw Error(`poucos dias com venda para prever (${dias.length}; precisa de 4 ou mais)`);
  for (const n in fardos) if (!produtos.some(p => p.nome === n)) throw Error('fardo de produto que não existe: ' + n); else if (!Number.isInteger(fardos[n]) || fardos[n] < 1) throw Error('fardo inválido: ' + n);
  if (!aberturas) {
    const ini = soma(hoje, -27), rec = todos.filter(d => d.dia >= ini), ws = new Set((rec.length ? rec : todos).map(d => sem(d.dia)));
    aberturas = Array.from({ length: 7 }, (_, i) => soma(hoje, i + 1)).filter(d => ws.has(sem(d)));
  }
  aberturas = [...new Set(aberturas)].sort(); if (!aberturas.length || aberturas.some(d => d < hoje)) throw Error('os dias de abertura precisam ser de hoje em diante');
  const movs = typeof movimento === 'object' ? movimento : Object.fromEntries(aberturas.map(d => [d, movimento]));
  for (const d in movs) if (!aberturas.includes(d)) throw Error('--movimento: o bar não abre no dia ' + d); else if (!(movs[d] > 0 && movs[d] <= 5)) throw Error('--movimento deve ficar entre 0 e 5');
  const m = aprende(dias, acabou), comprar = [], tranquilo = [], sem_contagem = [], parados = [];
  for (const p of produtos) {
    const sai = todos.reduce((s, d) => s + (d.qtd[p.nome] || 0), 0);
    if (!sai) { if (p.tem > 0) parados.push({ nome: p.nome, tem: p.tem, dinheiro_parado: p.custo ? r1(p.tem * p.custo) : null }); continue; }
    const por = aberturas.map(d => m.dia(p.nome, d, movs[d])), previsto = por.reduce((s, n) => s + n, 0);
    const folga = m.folga(p.nome, por), precisa = Math.ceil(previsto + folga + (p.min || 0));
    const x = { nome: p.nome, tem: p.tem, previsto: r1(previsto), folga: r1(folga), precisa };
    if (p.tem === null) { sem_contagem.push(x); continue; }
    let resta = Math.max(0, p.tem); const i = por.findIndex(n => (resta -= n) < 0); x.acaba_em = i < 0 ? null : aberturas[i];
    const f = fardos[p.nome] || 1, q = Math.ceil(Math.max(0, precisa - p.tem) / f) * f;
    if (!q) { tranquilo.push(x); continue; }
    comprar.push({ ...x, comprar: q, ...(f > 1 ? { fardos: q / f } : {}), valor: p.custo ? r1(q * p.custo) : null, ...(p.tem < 0 ? { atencao: 'estoque negativo: falta lançar compra ou contar' } : {}) });
  }
  comprar.sort((a, b) => (a.acaba_em || '9').localeCompare(b.acaba_em || '9') || b.previsto - a.previsto); sem_contagem.sort((a, b) => b.previsto - a.previsto);
  return {
    aberturas: aberturas.map(d => `${d} (${SEM[sem(d)]}, força ${m.F[sem(d)].toFixed(2)})`), movimento,
    confianca: confia(dias.length), dias_usados: dias.length, teste_no_passado: acerto(dias, acabou), movimento_recente: mudou(dias, acabou), ...(fora.length ? { dias_fora: fora } : {}),
    comprar, valor_da_compra: r1(comprar.reduce((s, x) => s + (x.valor || 0), 0)), itens_sem_custo: comprar.filter(x => x.valor === null).length, tranquilo, sem_contagem, parados,
  };
}
module.exports = { preve, aprende };
if (require.main === module) (async () => {
  const { comBackup, data } = require('./dados'), arg = process.argv.slice(2), opc = n => { const i = arg.indexOf(n); return i < 0 ? undefined : arg.splice(i, 2)[1]; };
  const abre = opc('--abre'), mov = opc('--movimento'), far = opc('--fardos'), fora = opc('--fora'), acabou = opc('--acabou');
  if (arg.length !== 1) throw Error('uso: previsao.js <backup.json> [--abre datas] [--movimento n ou data=n] [--fora datas] [--acabou json] [--fardos json]');
  await comBackup(arg[0], async (a, gerado) => {
    const d = await a.ve(() => {
      const h = hoje(), ds = diasTodos().sort().map(dia => {
        const qtd = {}, poe = (n, q) => { const c = (produtos.find(p => p.nome === n) || {}).combo; if (!c) qtd[n] = (qtd[n] || 0) + q; else c.forEach(([id, k]) => { const p = produtos.find(p => p.id === id); if (p) qtd[p.nome] = (qtd[p.nome] || 0) + q * k; }); }; // combo: conta os produtos que vêm nele
        const vivos = contas.filter(c => c.dia === dia && c.status !== 'casa').flatMap(c => c.itens), combos = {};
        const item = i => { if (!i.cb) return poe(i.nome, 1); i.cb.forEach(([id, k]) => { const p = produtos.find(p => p.id === id); if (p) qtd[p.nome] = (qtd[p.nome] || 0) + k; }); }; // cb: o que saiu mesmo naquela venda
        vivos.filter(i => i.cb).forEach(i => { combos[i.nome] = (combos[i.nome] || 0) + 1; item(i); });
        (totDe(dia).prods || []).forEach(([n, q]) => { if (q > (combos[n] || 0)) poe(n, q - (combos[n] || 0)); });
        contas.filter(c => c.dia === dia && c.status === 'casa').forEach(c => c.itens.forEach(item)); // a casa também gasta estoque
        return { dia, qtd };
      }).filter(d => Object.keys(d.qtd).length && !(d.dia === h && abertas().some(c => c.dia === h))).slice(-60); // hoje só conta se as contas já fecharam
      return { hoje: h, dias: ds, produtos: produtos.filter(p => !p.combo).map(p => ({ nome: p.nome, tem: estoqueDe(p.id), min: p.min || 0, custo: p.custo > 0 ? p.custo : null })) };
    });
    console.log(JSON.stringify({ backup_de: gerado, ...preve(d, { aberturas: abre && abre.split(',').map(data), movimento: !mov ? 1 : mov.includes('=') ? Object.fromEntries(mov.split(',').map(x => { const [d, n] = x.split('='); return [data(d), +n]; })) : +mov, fora: fora ? fora.split(',').map(data) : [], acabou: acabou ? JSON.parse(acabou) : {}, fardos: far ? JSON.parse(far) : {} }) }, null, 1));
  });
})().catch(e => { console.error('Erro: ' + e.message); process.exit(1); });
