#!/usr/bin/env node
// Lê um backup do bar (.json do botão "Enviar backup") e devolve os números em JSON, calculados pelo próprio app:
// são os mesmos que aparecem na Área do dono. Só lê; nada sai desta máquina.
//   node ferramentas/relatorio.js <backup.json> [de AAAA-MM-DD] [até AAAA-MM-DD]      (padrão: últimos 30 dias do backup)
const fs = require('fs'), path = require('path'), { chromium, aparelho } = require('../testes/bar');
(async () => {
  const [arq, de, ate] = process.argv.slice(2); let s;
  try { s = JSON.parse(fs.readFileSync(arq, 'utf8')); } catch (e) { console.error('Não consegui ler o backup: ' + e.message); process.exit(1); }
  if (s.app !== 'controle-bar' || !Array.isArray(s.contas) || isNaN(new Date(s.gerado))) { console.error('Este arquivo não é um backup do Controle de Bar.'); process.exit(1); }
  for (const d of [de, ate]) if (d && !/^\d{4}-\d\d-\d\d$/.test(d)) { console.error('Data no formato AAAA-MM-DD: ' + d); process.exit(1); }
  const nav = await chromium.launch();
  try {
    const { app, versao, gerado, ...estado } = s;
    const a = await aparelho(nav, path.join(__dirname, '..'), null, { solto: true, hora: new Date(gerado), memoria: { bar_v2: JSON.stringify(estado) } });
    if (a.erros.length || await a.ve(() => !!localStorage.getItem('bar_quebrado'))) throw Error('o app não conseguiu abrir este backup: ' + a.erros.join(' | '));
    const r = await a.ve(([de, ate]) => {
      const b = ate || hoje(), a = de || dstr(new Date(new Date(b + 'T12:00:00') - 29 * 864e5)), n = Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5) + 1;
      const menos = (d, k) => dstr(new Date(new Date(d + 'T12:00:00') - k * 864e5)), A = somaPer(a, b), B = somaPer(menos(a, n), menos(a, 1));
      const res = S => ({ vendido: S.vend, recebido: S.rec, pix: S.pix, dinheiro: S.din, cartao: S.cart, contas: S.n, dias_com_venda: S.dias, media_por_conta: S.n ? sm([S.vend / S.n]) : null });
      const achar = nome => produtos.find(p => p.nome === nome), hr = {};
      contas.filter(c => c.dia >= a && c.dia <= b && c.status !== 'casa').forEach(c => c.itens.forEach(i => { if (i.t) { const h = new Date(i.t).getHours(); hr[h] = sm([hr[h], i.preco]); } }));
      return {
        periodo: { de: a, ate: b }, resumo: res(A), periodo_anterior: { de: menos(a, n), ate: menos(a, 1), ...res(B) },
        dias: A.ts.map(([d, t]) => { const cx = (fechDe(d) || {}).cx; return { dia: d, semana: DSEM[new Date(d + 'T12:00:00').getDay()], vendido: t.vend, recebido: recT(t), contas: t.n, ficou_devendo: t.dev, consumo_casa: t.casa || 0, gaveta: !cx ? 'não fechou o caixa' : cx.cont == null ? 'não contou' : difTxt(cx.cont - cx.esp) }; }),
        produtos: A.prods.map(([nome, q, v]) => { const p = achar(nome), c = p && p.custo > 0 ? p.custo : null; return { nome, q, vendido: sm([v]), custo_unitario: c === null ? null : sm([c]), lucro_estimado: c === null ? null : sm([v - q * c]) }; }),
        vendido_por_hora: hr,
        devendo_hoje: todosClientes().filter(o => o.dev > 0).sort((x, y) => y.dev - x.dev).map(o => ({ nome: o.x.nome, valor: o.dev, desde: o.cs.filter(c => c.status === 'devendo').map(c => c.dia).sort()[0], tem_celular: !!o.x.tel })),
        falta_cobrar: acobrar().map(c => ({ nome: c.nome, dia: c.dia, valor: falta(c) })), contas_abertas: abertas().map(c => ({ nome: c.nome, dia: c.dia, valor: total(c) })),
        estoque: produtos.map(p => ({ nome: p.nome, tem: estoqueDe(p.id), minimo: p.min || null })).filter(x => x.tem !== null),
        avisos: { sem_preco: faltam().map(p => p.nome), sem_controle_de_estoque: produtos.filter(p => estoqueDe(p.id) === null).length, vendidos_sem_custo: A.prods.filter(([n]) => !((achar(n) || {}).custo > 0)).length },
      };
    }, [de, ate]);
    console.log(JSON.stringify({ backup_de: gerado, ...r }, null, 1));
  } finally { await nav.close(); }
})().catch(e => { console.error('Erro: ' + e.message); process.exit(1); });
