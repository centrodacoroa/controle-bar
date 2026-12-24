// Abre o app como ele roda de verdade (mesmo endereço do site), só que servido desta pasta e com banco de mentira.
// Nada sai para a internet: pedido para qualquer outro endereço é barrado e anotado em "fora".
const fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  console.error('Falta o Playwright. Rode: npm install --no-save playwright && npx playwright install chromium'); process.exit(2);
}
const SITE = 'https://centrodacoroa.github.io/controle-bar/';
const SOLTO = 'https://bar.invalid/'; // outro endereço: o app não se liga sozinho no banco
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const TABLET = { width: 1280, height: 800 };

// O navegador sai por um endereço que não existe: mesmo se um roteiro soltar o bloqueio de rede, nada chega ao banco do bar.
const navegador = () => chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: '<-loopback>' } });
const versao = app => +(fs.readFileSync(path.join(app, 'sw.js'), 'utf8').match(/controle-bar-v(\d+)/) || [])[1] || 0;

/* aparelho: um tablet ou celular, com memória própria
 opc: tela, hora (Date), solto (sem banco), memoria (localStorage inicial), sw (liga o service worker) */
async function aparelho(nav, app, banco, opc = {}) {
  const base = opc.solto ? SOLTO : SITE;
  const ctx = await nav.newContext({
    viewport: opc.tela || TABLET, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo',
    serviceWorkers: opc.sw ? 'allow' : 'block',
  });
  const a = { ctx, rede: true, perdeResposta: false, erros: [], fora: [], avisos: [], responde: true };
  await ctx.route('**/*', async rota => {
    const req = rota.request(), u = req.url();
    if (!a.rede) return rota.abort('internetdisconnected');
    if (u.startsWith(base)) {
      const f = path.resolve(app, decodeURIComponent(new URL(u).pathname.slice(new URL(base).pathname.length)) || 'index.html');
      if (!f.startsWith(path.resolve(app) + path.sep) || !fs.existsSync(f)) return rota.fulfill({ status: 404, body: '' });
      return rota.fulfill({ body: fs.readFileSync(f), contentType: TIPO[path.extname(f)] || 'application/octet-stream' });
    }
    if (banco && /\/rest\/v1\/rpc\/bar_sync$/.test(u)) {
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (req.method() === 'OPTIONS') return rota.fulfill({ status: 204, headers: cors });
      const j = await banco.rpc(req.postDataJSON()).catch(e => { if (!a.fim) throw e; });
      if (a.fim) return; // o teste já acabou e o banco dele foi desligado: a conversa que ficou no meio não interessa
      if (a.morre && req.postDataJSON().p_ops.some(o => o.k.startsWith('i:'))) { a.morto = await p.evaluate(() => ({ ...localStorage })); a.rede = false; return rota.abort('connectionreset'); } // o app morre depois de mandar um item e antes da resposta: "morto" é o que ficou gravado
      if (a.perdeResposta) return rota.abort('connectionreset'); // o banco gravou, mas a resposta não chegou
      return rota.fulfill({ json: j, headers: cors });
    }
    a.fora.push(u); return rota.abort();
  });
  const p = a.p = await ctx.newPage();
  p.on('pageerror', e => a.erros.push(e.message));
  p.on('dialog', d => { a.avisos.push(d.message()); return a.responde ? d.accept() : d.dismiss(); });
  if (!opc.sw) await p.addInitScript(() => { delete Navigator.prototype.serviceWorker; }); // bloqueado, o register() do Playwright volta vazio
  if (!opc.semRelogio) await p.clock.install({ time: opc.hora || new Date('2027-01-05T21:00:00-03:00') });
  if (opc.memoria) await p.addInitScript(m => { if (!localStorage.getItem('_posto')) { localStorage.setItem('_posto', '1'); for (const k in m) localStorage.setItem(k, m[k]); } }, opc.memoria);
  await p.goto(base + (opc.hash || ''));
  a.passa = ms => p.clock.fastForward(ms);
  a.ve = (f, x) => p.evaluate(f, x);
  a.toque = async s => { await p.locator(s).first().click(); };
  /* conversa com o banco até não sobrar nada para mandar */
  a.sinc = async () => {
    await p.waitForFunction(() => sync.ligado && !rodando, null, { timeout: 10000, polling: 50 });
    await p.evaluate(async () => { for (let i = 0; i < 4; i++) { while (rodando) await new Promise(r => queueMicrotask(() => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); })); await sincroniza(); } });
  };
  a.precos = o => p.evaluate(o => { for (const n in o) { const x = produtos.find(p => p.nome === n); if (!x) throw Error('sem produto ' + n); x.preco = o[n]; } salvar(); }, o);
  a.abre = async nome => { await p.fill('#nome', nome); await a.toque('#novo'); await a.passa(500); };
  /* lança pela busca da conta, com o dedo, como o funcionário */
  a.lanca = async (nome, n = 1) => {
    await p.fill('#pBusca', nome);
    const id = await p.evaluate(n => (produtos.find(p => p.nome === n) || {}).id, nome);
    for (let i = 0; i < n; i++) { await a.toque(`#pRes [data-p="${id}"]`); await a.passa(900); }
  };
  a.fechar = async () => { await a.toque('#bFechar'); await a.passa(800); };
  a.paga = async forma => { await a.toque(`#fechar [data-f="${forma}"]`); await a.passa(800); };
  /* fica devendo: sem celular na ficha o app pede o número antes (v33); aqui segue sem ele */
  a.fiado = async () => { await a.toque('#fechar [data-f="dev"]'); await a.passa(800); if (await p.isVisible('#fTelNao')) { await a.toque('#fTelNao'); await a.passa(800); } };
  a.conta = nome => p.evaluate(n => { const c = contas.filter(c => c.nome === n).pop(); return c && { ...c, total: total(c), pago: pagoTot(c), falta: aPagar(c) }; }, nome);
  a.dia = d => p.evaluate(d => { const t = diaTot(d || hoje()); return { ...t, rec: recT(t) }; }, d);
  return a;
}
module.exports = { navegador, aparelho, versao, SITE, SOLTO, TABLET };
