#!/usr/bin/env node
// Testes do Controle de Bar. Uso:
//   node testes/rodar.js                  todos
//   node testes/rodar.js caixa banco      só os grupos (caixa, banco, tablet, estoque, links, geral)
//   node testes/rodar.js --so "fiado"     só os que têm esse texto no nome
//   --app <pasta>        testa outra cópia do app        --banco memoria|postgres   (padrão: postgres se houver)
const path = require('path'), fs = require('fs');
const { navegador, aparelho, versao } = require('./bar'), B = require('./banco');
const arg = process.argv.slice(2), opc = n => { const i = arg.indexOf(n); return i < 0 ? null : arg.splice(i, 2)[1]; };
const app = path.resolve(opc('--app') || path.join(__dirname, '..')), so = opc('--so'), qual = opc('--banco') || (B.pastaPostgres() ? 'postgres' : 'memoria');
const saida = path.join(__dirname, 'saida');

(async () => {
  const lista = require('./casos'), v = versao(app);
  const grupos = new Set(lista.map(t => t.grupo)), ruim = arg.filter(g => !grupos.has(g));
  if (ruim.length || !['memoria', 'postgres'].includes(qual)) { console.error('Não conheço: ' + (ruim.join(', ') || qual) + '. Grupos: ' + [...grupos].join(', ')); process.exit(2); }
  const fila = lista.filter(t => (!arg.length || arg.includes(t.grupo)) && (!so || t.nome.toLowerCase().includes(so.toLowerCase())));
  if (!fila.length) { console.error('Nenhum teste com esse nome.'); process.exit(2); }
  fs.mkdirSync(saida, { recursive: true });
  console.log(`App v${v} em ${app} · banco de teste: ${qual}\n`);
  const bancos = new Set(); // interrompido no meio: não deixa Postgres ligado para trás
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, async () => { for (const b of bancos) await b.fecha(); process.exit(130); });
  const nav = await navegador(); let ok = 0, pulou = 0; const falhas = [];
  const um = async t => {
    if (t.desde && v < t.desde) { pulou++; console.log(`– [${t.grupo}] ${t.nome} (só a partir da v${t.desde})`); return; }
    const abertos = []; let banco = null;
    try {
      if (t.banco) banco = qual === 'postgres' ? await B.postgres(path.join(app, 'banco/banco.sql')) : B.memoria();
      if (banco) bancos.add(banco);
      const novo = async o => { const a = await aparelho(nav, app, banco, { solto: !t.banco, ...o }); abertos.push(a); return a; };
      await t.f({ novo, banco, saida, app });
      for (const a of abertos) {
        if (a.erros.length) throw Error('erro de JavaScript na tela: ' + a.erros.join(' | '));
        if (a.fora.length) throw Error('o app tentou acessar outro endereço: ' + a.fora.join(', '));
      }
      ok++; console.log(`✓ [${t.grupo}] ${t.nome}`);
    } catch (e) { falhas.push(t.nome); console.log(`✗ [${t.grupo}] ${t.nome}\n    ${String(e.message).split('\n').slice(0, 12).join('\n    ')}`); }
    for (const a of abertos) a.fim = true;
    for (const a of abertos) await a.ctx.close().catch(() => {});
    if (banco) { bancos.delete(banco); await banco.fecha(); }
  };
  // alguns ao mesmo tempo: cada teste tem memória e banco próprios
  await Promise.all(Array.from({ length: Math.min(4, require('os').cpus().length) }, async () => { while (fila.length) await um(fila.shift()); }));
  await nav.close();
  console.log(`\n${ok} passaram, ${falhas.length} falharam, ${pulou} pulados.`);
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
