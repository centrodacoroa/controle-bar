#!/usr/bin/env node
// Prevê quanto cada produto vai sair e quanto comprar, a partir de um backup do app.
//   node ferramentas/previsao.js <backup.json> [--abre 2027-01-08,2027-01-09] [--movimento 1.3] [--fardos '{"Original":24}']
//   --abre       dias em que o bar vai abrir (padrão: os próximos 7 dias corridos, nos dias da semana em que ele costuma vender)
//   --movimento  ajuste para jogo, feriado ou chuva: 1.3 = 30% a mais. Só use com um motivo.
// Conta: venda por dia aberto (os dias recentes pesam mais) x força do dia da semana + folga para dia acima do comum + aviso mínimo - o que tem.
const DIA = 864e5, meio = d => new Date(d + 'T12:00:00Z'), soma = (d, n) => new Date(+meio(d) + n * DIA).toISOString().slice(0, 10), sem = d => meio(d).getUTCDay();
const r1 = v => Math.round(v * 10) / 10, SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/* dias: [{dia, qtd:{produto:n}}] em ordem. Aprende a venda média por produto e a força de cada dia da semana. */
function aprende(dias) {
  const tot = dias.map(d => Object.values(d.qtd).reduce((s, n) => s + n, 0)), media = tot.reduce((s, n) => s + n, 0) / dias.length || 1;
  // força do dia da semana, puxada para 1 enquanto há poucas semanas
  const forca = w => { const x = tot.filter((_, i) => sem(dias[i].dia) === w); return (x.reduce((s, n) => s + n / media, 0) + 2) / (x.length + 2); };
  const F = [0, 1, 2, 3, 4, 5, 6].map(forca), peso = dias.map((_, i) => 0.5 ** ((dias.length - 1 - i) / 8)), sp = peso.reduce((s, n) => s + n, 0);
  const nivel = nome => dias.reduce((s, d, i) => s + peso[i] * (d.qtd[nome] || 0) / F[sem(d.dia)], 0) / sp;
  // quanto um dia costuma fugir do previsto (no mínimo, o acaso de vendas avulsas)
  const varia = nome => { const n = nivel(nome); return Math.max(n, dias.reduce((s, d, i) => s + peso[i] * ((d.qtd[nome] || 0) - n * F[sem(d.dia)]) ** 2, 0) / sp); };
  return { F, nivel, varia };
}
/* refaz o passado: prevê cada um dos últimos dias só com o que se sabia antes dele */
function acerto(dias) {
  let e = 0, em = 0, v = 0, n = 0;
  for (let i = Math.max(4, dias.length - 8); i < dias.length; i++) {
    const antes = dias.slice(0, i), m = aprende(antes), nomes = new Set(antes.flatMap(d => Object.keys(d.qtd)).concat(Object.keys(dias[i].qtd))); n++;
    for (const nome of nomes) { const real = dias[i].qtd[nome] || 0; v += real; e += Math.abs(real - m.nivel(nome) * m.F[sem(dias[i].dia)]); em += Math.abs(real - antes.reduce((s, d) => s + (d.qtd[nome] || 0), 0) / i); }
  }
  return n >= 2 && v ? { dias_testados: n, erro_medio_pct: Math.round(e / v * 100), erro_da_media_simples_pct: Math.round(em / v * 100) } : null;
}
function preve({ hoje, dias, produtos }, { aberturas, movimento = 1, fardos = {} } = {}) {
  if (dias.length < 4) throw Error(`poucos dias com venda para prever (${dias.length}; precisa de 4 ou mais)`);
  if (!(movimento > 0 && movimento <= 5)) throw Error('--movimento deve ficar entre 0 e 5');
  for (const n in fardos) if (!produtos.some(p => p.nome === n)) throw Error('fardo de produto que não existe: ' + n); else if (!Number.isInteger(fardos[n]) || fardos[n] < 1) throw Error('fardo inválido: ' + n);
  if (!aberturas) {
    const ini = soma(hoje, -27), rec = dias.filter(d => d.dia >= ini), ws = new Set((rec.length ? rec : dias).map(d => sem(d.dia)));
    aberturas = Array.from({ length: 7 }, (_, i) => soma(hoje, i + 1)).filter(d => ws.has(sem(d)));
  }
  aberturas = [...new Set(aberturas)].sort(); if (!aberturas.length || aberturas.some(d => d < hoje)) throw Error('os dias de abertura precisam ser de hoje em diante');
  const m = aprende(dias), comprar = [], tranquilo = [], sem_contagem = [], parados = [];
  for (const p of produtos) {
    const sai = dias.reduce((s, d) => s + (d.qtd[p.nome] || 0), 0);
    if (!sai) { if (p.tem > 0) parados.push({ nome: p.nome, tem: p.tem, dinheiro_parado: p.custo ? r1(p.tem * p.custo) : null }); continue; }
    const por = aberturas.map(d => m.nivel(p.nome) * m.F[sem(d)] * movimento), previsto = por.reduce((s, n) => s + n, 0);
    const folga = 1.28 * Math.sqrt(m.varia(p.nome) * aberturas.length * movimento), precisa = Math.ceil(previsto + folga + (p.min || 0));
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
    confianca: dias.length < 12 ? 'baixa: menos de 12 dias com venda' : 'média: use junto com o que você sabe da semana', dias_usados: dias.length, teste_no_passado: acerto(dias),
    comprar, valor_da_compra: r1(comprar.reduce((s, x) => s + (x.valor || 0), 0)), itens_sem_custo: comprar.filter(x => x.valor === null).length, tranquilo, sem_contagem, parados,
  };
}
module.exports = { preve, aprende };
if (require.main === module) (async () => {
  const { comBackup, data } = require('./dados'), arg = process.argv.slice(2), opc = n => { const i = arg.indexOf(n); return i < 0 ? undefined : arg.splice(i, 2)[1]; };
  const abre = opc('--abre'), mov = opc('--movimento'), far = opc('--fardos');
  if (arg.length !== 1) throw Error('uso: previsao.js <backup.json> [--abre datas] [--movimento n] [--fardos json]');
  await comBackup(arg[0], async (a, gerado) => {
    const d = await a.ve(() => {
      const h = hoje(), ds = diasTodos().sort().map(dia => {
        const qtd = {}; (totDe(dia).prods || []).forEach(([n, q]) => { qtd[n] = (qtd[n] || 0) + q; });
        contas.filter(c => c.dia === dia && c.status === 'casa').forEach(c => c.itens.forEach(i => { qtd[i.nome] = (qtd[i.nome] || 0) + 1; })); // a casa também gasta estoque
        return { dia, qtd };
      }).filter(d => Object.keys(d.qtd).length && !(d.dia === h && abertas().some(c => c.dia === h))).slice(-60); // hoje só conta se as contas já fecharam
      return { hoje: h, dias: ds, produtos: produtos.map(p => ({ nome: p.nome, tem: estoqueDe(p.id), min: p.min || 0, custo: p.custo > 0 ? p.custo : null })) };
    });
    console.log(JSON.stringify({ backup_de: gerado, ...preve(d, { aberturas: abre && abre.split(',').map(data), movimento: mov === undefined ? 1 : +mov, fardos: far ? JSON.parse(far) : {} }) }, null, 1));
  });
})().catch(e => { console.error('Erro: ' + e.message); process.exit(1); });
