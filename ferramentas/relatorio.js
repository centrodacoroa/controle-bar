#!/usr/bin/env node
// Lê um backup do bar (arquivo do botão "Enviar backup") e devolve os números em JSON, calculados pelo próprio app:
// são os mesmos que aparecem na Área do dono. Só lê; nada sai desta máquina.
//   node ferramentas/relatorio.js <backup.json> [de AAAA-MM-DD] [até AAAA-MM-DD]      (padrão: últimos 30 dias do backup)
const { comBackup, data } = require('./dados');
(async () => {
  const [arq, de, ate] = process.argv.slice(2); data(de); data(ate);
  await comBackup(arq, async (a, gerado) => {
    const r = await a.ve(([de, ate]) => {
      const b = ate || hoje(), a = de || dstr(new Date(new Date(b + 'T12:00:00') - 29 * 864e5)), n = Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5) + 1;
      const menos = (d, k) => dstr(new Date(new Date(d + 'T12:00:00') - k * 864e5)), A = somaPer(a, b), B = somaPer(menos(a, n), menos(a, 1));
      const res = S => ({ vendido: S.vend, recebido: S.rec, pix: S.pix, dinheiro: S.din, cartao: S.cart, contas: S.n, dias_com_venda: S.dias, media_por_conta: S.n ? sm([S.vend / S.n]) : null });
      /* dos 6 que mais saem: em quantas contas entram e o que vai junto (só contas que ainda estão no aparelho) */
      const juntos = cs => { const top = {}; cs.forEach(c => new Set(c.itens.map(i => i.nome)).forEach(n => { top[n] = (top[n] || 0) + 1; }));
        return Object.entries(top).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([nome, n]) => { const com = cs.filter(c => c.itens.some(i => i.nome === nome)), g = {};
          com.forEach(c => new Set(c.itens.map(i => i.nome)).forEach(x => { if (x !== nome) g[x] = (g[x] || 0) + 1; }));
          return { nome, contas: n, de: cs.length, media_da_conta: sm([com.reduce((s, c) => s + total(c), 0) / n]), junto: Object.entries(g).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([x, q]) => `${x}: ${q} contas`) }; }); };
      const achar = nome => produtos.find(p => p.nome === nome), hr = {};
      const cs = contas.filter(c => c.dia >= a && c.dia <= b && c.status !== 'casa' && c.itens.length);
      cs.forEach(c => c.itens.forEach(i => { if (i.t) { const h = new Date(i.t).getHours(); hr[h] = sm([hr[h], i.preco]); } }));
      return {
        periodo: { de: a, ate: b }, resumo: res(A), periodo_anterior: { de: menos(a, n), ate: menos(a, 1), ...res(B) },
        dias: A.ts.map(([d, t]) => { const cx = (fechDe(d) || {}).cx; return { dia: d, semana: DSEM[new Date(d + 'T12:00:00').getDay()], vendido: t.vend, recebido: recT(t), contas: t.n, ficou_devendo: t.dev, consumo_casa: t.casa || 0, gaveta: !cx ? 'não fechou o caixa' : cx.cont == null ? 'não contou' : difTxt(cx.cont - gavEsp(d, cx)) }; }),
        produtos: A.prods.map(([nome, q, v]) => { const p = achar(nome), ct = custoVend(nome, q, a, b), c = ct === null ? null : ct / q; return { nome, q, vendido: sm([v]), preco: p ? p.preco : null, custo_unitario: c === null ? null : sm([c]), margem_pct: c === null || !v ? null : Math.round((1 - q * c / v) * 100), lucro_estimado: c === null ? null : sm([v - q * c]) }; }),
        vendido_por_hora: hr, sai_junto: juntos(cs),
        total_devendo: sm(devendo().map(aPagar)),
        devendo_hoje: todosClientes().filter(o => o.dev > 0).sort((x, y) => y.dev - x.dev).map(o => ({ nome: o.x.nome, valor: o.dev, contas: o.cs.filter(c => c.status === 'devendo').map(c => ({ dia: c.dia, falta: aPagar(c) })).sort((x, y) => x.dia.localeCompare(y.dia)), tem_celular: !!o.x.tel })),
        falta_cobrar: acobrar().map(c => ({ nome: c.nome, dia: c.dia, valor: falta(c) })), contas_abertas: abertas().map(c => ({ nome: c.nome, dia: c.dia, valor: total(c) })),
        estoque: produtos.map(p => ({ nome: p.nome, tem: estoqueDe(p.id), minimo: p.min || null })).filter(x => x.tem !== null),
        avisos: { produtos_sem_preco: faltam().length, vendidos_sem_preco: [...new Set(contas.flatMap(c => c.itens.filter(i => !(i.preco > 0)).map(i => i.nome)))], sem_controle_de_estoque: produtos.filter(p => !p.combo && estoqueDe(p.id) === null).length, vendidos_sem_custo: A.prods.filter(([n, q]) => custoVend(n, q, a, b) === null).length },
      };
    }, [de, ate]);
    console.log(JSON.stringify({ backup_de: gerado, ...r }, null, 1));
  });
})().catch(e => { console.error('Erro: ' + e.message); process.exit(1); });
