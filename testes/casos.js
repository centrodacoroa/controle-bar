// Cada caso é uma situação real do balcão. "desde" = versão (sw.js) a partir da qual o comportamento existe.
const A = require('assert/strict'), path = require('path'), { execFileSync } = require('child_process');
const casos = []; const caso = (grupo, nome, f, o = {}) => casos.push({ grupo, nome, f, ...o });
const online = { banco: true };
const P = { Original: 18, 'Coca-Cola': 10, Coxinha: 7.5 };
const links = (tipo, dados, app) => execFileSync(process.execPath, [path.join(__dirname, '../ferramentas/links.js'), tipo, '-'], { input: JSON.stringify(dados), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();

/* backup: o texto do arquivo, a restauração pela tela e um retrato do que está no aparelho */
const copia = a => a.ve(() => (mapa(), JSON.stringify({ app: 'controle-bar', versao: 5, gerado: new Date().toISOString(), ...estado() }))); // mapa(): dá código a cada item, como ao enviar para o banco
const restaura = async (a, texto) => {
  if (!await a.p.isVisible('#dArq, #dRest')) { await a.toque('#bDono'); await a.toque('[data-aba="produtos"]'); }
  await a.ve(() => { window._fim = 0; const r = restaurar; if (!r.vigia) { restaurar = async f => { await r(f); window._fim = 1; }; restaurar.vigia = 1; } });
  await a.p.setInputFiles('#dArq', { name: 'bar-backup.txt', mimeType: 'text/plain', buffer: Buffer.from(texto) });
  await a.p.waitForFunction(() => window._fim, null, { polling: 50 });
};
const foto = () => { const m = mapa(); return Object.fromEntries(Object.keys(m).sort().map(k => [k, canon(m[k])])); };
const dias = async (a, n) => { for (let i = 0; i < n; i++) await a.passa(864e5); };

/* ===== geral ===== */
caso('geral', 'item lançado em no máximo 3 toques', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('João'); await a.toque('#bVolta'); await a.passa(500);
  // conta vazia some ao sair: abre de novo e lança 1 para ela existir
  await a.abre('João'); await a.lanca('Coxinha'); await a.toque('#bVolta'); await a.passa(500);
  const alvo = await a.ve(() => { const p = produtos.find(p => p.cat && !maisPedidos().includes(p.id) && produtos.filter(x => x.cat === p.cat).length > 1); return { id: p.id, cat: p.cat }; });
  let toques = 0; const t = async s => { toques++; await a.toque(s); await a.passa(700); };
  await t('#folha .linha'); await t(`#sBody [data-c="${alvo.cat}"]`); await t(`#sBody .abre [data-p="${alvo.id}"]`);
  A.equal((await a.conta('João')).itens.length, 2); A.ok(toques <= 3);
});
caso('geral', 'toque duplo no produto lança só 1', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Ana'); await a.p.fill('#pBusca', 'Coxinha');
  await a.ve(() => { document.querySelector('#pRes [data-p]').click(); document.querySelector('#pRes [data-p], .prod[data-p]') && lancar(ultimo, false); });
  A.equal((await a.conta('Ana')).itens.length, 1);
});
caso('geral', '4 toques rápidos na mesma cerveja lançam 4, tremida no dedo lança 1', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Rápido');
  // o relógio do teste fica parado, para o intervalo entre os toques ser exato
  const n = await a.ve(() => { const real = Date.now, id = produtos.find(p => p.nome === 'Original').id; let t = real() + 5000; Date.now = () => t;
    const toca = ms => { t += ms; document.querySelector(`#sBody [data-p="${id}"]`).click(); return aberta.itens.length; };
    const r = [toca(0), toca(400), toca(400), toca(400), toca(150)]; Date.now = real; return r; });
  A.deepEqual(n, [1, 2, 3, 4, 4]);
}, { desde: 24 });
caso('geral', 'nome repetido pergunta antes de abrir outra conta', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('José'); await a.lanca('Coxinha'); await a.toque('#bVolta'); await a.passa(500);
  await a.p.fill('#nome', 'jose'); await a.p.press('#nome', 'Enter');
  A.ok(await a.p.isVisible('#dup')); A.equal(await a.ve(() => contas.length), 1);
});
caso('geral', 'nome com código não vira código na tela', async ({ novo }) => {
  const a = await novo(); await a.precos(P); const mau = '<img src=x onerror=window.furou=1>';
  await a.abre(mau); await a.lanca('Coxinha'); await a.fechar(); await a.fiado();
  await a.toque('#sepDev'); await a.toque('#bResumo'); await a.toque('#rDias'); await a.toque('#dBody [data-dia]'); await a.toque('[data-aba="clientes"]'); await a.toque('#dBody [data-ck]');
  A.equal(await a.ve(() => window.furou), undefined);
});
caso('geral', 'backup restaurado em outro aparelho fica igual', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Bia'); await a.lanca('Original', 2); await a.fechar(); await a.paga('pix');
  await a.ve(() => { clientes.push({ id: 'k1', nome: 'Bia', tel: '21999990000', t: 1 }); mov.push({ id: 'm1', tipo: 'compra', p: produtos.find(p => p.nome === 'Original').id, q: 24, t: 1 }); guardaFech(hoje(), { tot: diaTot(hoje()), cx: { troco: 50, esp: 50, cont: 50, t: 1 } }); mapa(); });
  const [d] = await Promise.all([a.p.waitForEvent('download'), a.ve(() => { delete Navigator.prototype.canShare; enviarBackup(); })]);
  A.match(d.suggestedFilename(), /^bar-backup-2027-01-05\.txt$/); A.match(await a.ve(() => ultimoBk()), /só neste aparelho/);
  const b = await novo(); await restaura(b, require('fs').readFileSync(await d.path(), 'utf8'));
  A.deepEqual(await b.ve(foto), await a.ve(foto)); A.equal((await b.dia()).pix, 36);
  await restaura(b, await copia(a)); A.match(await b.p.textContent('#toast'), /Já está tudo aqui/); A.equal(await b.ve(() => contas.length), 1);
}, { desde: 27 });
caso('geral', 'backup vai para o WhatsApp como .txt (o Chrome recusa .json)', async ({ novo }) => {
  const a = await novo(); const r = await a.ve(async () => { let f; Navigator.prototype.canShare = () => true; Navigator.prototype.share = async o => { f = o.files[0]; }; await enviarBackup(); return [f.name, f.type, JSON.parse(await f.text()).app, ultimoBk()]; });
  A.equal(r[0], 'bar-backup-2027-01-05.txt'); A.deepEqual(r.slice(1, 3), ['text/plain', 'controle-bar']); A.doesNotMatch(r[3], /só neste/);
}, { desde: 27 });
caso('geral', 'arquivo errado ou estragado não muda nada', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Fica'); await a.lanca('Original'); await a.toque('#bVolta'); const antes = await a.ve(foto);
  for (const t of ['oi', '{}', 'null', '{"app":"controle-bar"}']) { await restaura(a, t); A.match(await a.p.textContent('#toast'), /não é um backup/); }
  await restaura(a, JSON.stringify({ app: 'controle-bar', contas: [null, 5, { id: '"><img src=x onerror=window.furou=1>', dia: '2027-01-04', itens: [] }, { id: 'x1', dia: 'ontem', itens: 3 }], produtos: [null, { id: 'a b', nome: 'X' }], cats: [null], fech: [null, { dia: 'z' }], clientes: [7], mov: [null], arq: { ids: 3, vend: [1] } }));
  A.deepEqual(await a.ve(foto), antes); A.equal(await a.ve(() => window.furou), undefined);
}, { desde: 27 });
caso('geral', 'abre sem internet com tudo que estava anotado', async ({ novo }) => {
  const a = await novo({ sw: true, semRelogio: true });
  await a.ve(async () => { const p = produtos.find(p => p.nome === 'Original'); p.preco = 18; const n = Date.now(); contas.push({ id: 'c1', nome: 'Léo', dia: hoje(), status: 'aberta', t: n, abertaEm: n, itens: [{ p: p.id, nome: p.nome, preco: 18, t: n }] }); salvar(); await navigator.serviceWorker.ready; });
  a.rede = false; await a.p.reload();
  A.equal(await a.ve(() => !!navigator.serviceWorker.controller), true);
  A.equal(await a.p.locator('#folha .linha', { hasText: 'Léo' }).count(), 1);
});

/* ===== caixa ===== */
caso('caixa', 'conta paga: o recebido é igual ao vendido em cada forma', async ({ novo }) => {
  const a = await novo(); await a.precos(P);
  for (const f of ['pix', 'dinheiro', 'debito', 'credito']) { await a.abre('Cliente ' + f); await a.lanca('Original'); await a.lanca('Coxinha'); await a.fechar(); await a.paga(f); }
  const t = await a.dia(); A.deepEqual([t.pix, t.din, t.deb, t.cre], [25.5, 25.5, 25.5, 25.5]); A.equal(t.vend, 102); A.equal(t.rec, 102);
});
caso('caixa', 'dividir por 3 com centavo quebrado fecha exato', async ({ novo }) => {
  const a = await novo(); await a.precos({ 'Coca-Cola': 10 }); await a.abre('Mesa'); await a.lanca('Coca-Cola'); await a.fechar();
  await a.toque('[data-x="parte"]'); await a.toque('#fechar [data-n="3"]');
  for (const f of ['pix', 'dinheiro', 'debito']) await a.paga(f);
  const c = await a.conta('Mesa'), t = await a.dia(); A.equal(c.status, 'paga'); A.equal(c.pago, 10); A.equal(t.rec, 10); A.deepEqual([t.pix, t.din, t.deb].sort(), [3.33, 3.33, 3.34]);
});
caso('caixa', 'pagar por itens não cobra o mesmo item duas vezes', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Casal'); await a.lanca('Original'); await a.lanca('Coxinha'); await a.fechar();
  await a.toque('[data-x="parte"]'); await a.toque('[data-x="its"]'); await a.toque('#fechar label:has-text("Original") input'); await a.paga('pix');
  A.equal((await a.conta('Casal')).falta, 7.5); A.equal(await a.p.locator('#fechar [data-it]').count(), 1);
  await a.toque('[data-x="volta"]'); await a.paga('dinheiro');
  const t = await a.dia(); A.deepEqual([t.pix, t.din, t.rec], [18, 7.5, 25.5]);
});
caso('caixa', 'toque duplo ao dividir não cobra duas pessoas', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Dupla'); await a.lanca('Original'); await a.fechar(); await a.toque('[data-x="parte"]'); await a.toque('#fechar [data-n="2"]');
  await a.ve(() => { document.querySelector('#fechar [data-f="pix"]').click(); document.querySelector('#fechar [data-f="pix"]').click(); });
  A.equal((await a.conta('Dupla')).pago, 9);
}, { desde: 23 });
caso('caixa', 'fiado: vende no dia, entra no caixa só quando paga', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Caio'); await a.lanca('Original'); await a.fechar(); await a.fiado();
  let t = await a.dia('2027-01-05'); A.deepEqual([t.vend, t.rec, t.dev], [18, 0, 18]);
  await a.passa(86400e3); await a.ve(() => render()); await a.toque('#sepDev'); await a.toque('#folha .linha.dev'); await a.passa(500); await a.fechar(); await a.paga('dinheiro');
  t = await a.dia('2027-01-05'); A.deepEqual([t.vend, t.rec, t.dev], [18, 0, 0]);
  t = await a.dia('2027-01-06'); A.deepEqual([t.vend, t.din, t.outros], [0, 18, 18]);
});
caso('caixa', 'madrugada até as 6h ainda é o dia anterior', async ({ novo }) => {
  const a = await novo({ hora: new Date('2027-01-06T02:30:00-03:00') }); await a.precos(P); await a.abre('Coruja'); await a.lanca('Original'); await a.fechar(); await a.paga('pix');
  A.equal((await a.dia('2027-01-05')).pix, 18); A.equal((await a.dia('2027-01-06')).pix, 0);
  await a.passa(4 * 3600e3); A.equal(await a.ve(() => hoje()), '2027-01-06');
});
caso('caixa', 'reabrir conta tira o pagamento do caixa e mantém a parte já paga', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Rui'); await a.lanca('Original'); await a.fechar(); await a.toque('[data-x="parte"]'); await a.p.fill('#fV', '5'); await a.paga('pix');
  await a.toque('[data-x="volta"]'); await a.paga('dinheiro'); A.equal((await a.dia()).rec, 18);
  await a.toque('#folha .linha.pago'); await a.passa(500); await a.toque('#bFechar');
  const t = await a.dia(); A.deepEqual([t.pix, t.din], [5, 0]); A.equal((await a.conta('Rui')).falta, 13);
});
caso('caixa', 'mandar a conta aberta no WhatsApp: valores certos, só para o celular do cliente', async ({ novo }) => {
  const a = await novo(); await a.precos({ ...P, 'Guaraná Antarctica': 0 }); await a.abre('Nina'); A.equal(await a.p.locator('#cZap').count(), 0); // conta vazia não tem o que mandar
  await a.lanca('Original', 2);
  const manda = () => a.ve(() => { let foi = null; const z = document.querySelector('#cZap'), f = e => { if (!e.defaultPrevented) foi = e.target.href; e.preventDefault(); }; document.addEventListener('click', f); z.click(); document.removeEventListener('click', f); return foi; });
  A.equal(await manda(), null); await a.p.fill('#cTelI', '(21) 99999-0000'); await a.toque('#cTelOk'); // sem celular: pede o número
  let u = new URL(await manda()), t = u.searchParams.get('text').replace(/\u00a0/g, ' ');
  A.equal(u.origin + u.pathname, 'https://wa.me/5521999990000'); A.match(t, /2x Original = R\$ 36,00/); A.match(t, /\*Total: R\$ 36,00\*/); A.doesNotMatch(t, /devendo|Falta/);
  await a.fechar(); await a.ve(() => { fx = { v: '10' }; renderConta(); }); await a.paga('pix'); await a.toque('#bVolta'); await a.passa(500);
  if (!await a.p.isVisible('#cZap')) { await a.toque('#folha .linha'); await a.passa(800); }
  t = new URL(await manda()).searchParams.get('text').replace(/\u00a0/g, ' '); A.match(t, /Pago: R\$ 10,00 Pix/); A.match(t, /\*Falta: R\$ 26,00\*/);
  A.equal((await a.conta('Nina')).status, 'aberta'); // mandar não mexe na conta
  await a.ve(() => { const p = produtos.find(p => p.nome === 'Guaraná Antarctica'); aberta.itens.push({ p: p.id, nome: p.nome, preco: 0, sp: 1, t: Date.now(), u: 'sp1' }); salvar(); renderConta(); }); A.equal(await manda(), null); // falta preço: não manda total errado
  await a.ve(() => { clientes.find(x => x.nome === 'Nina').casa = 1; renderConta(); }); A.equal(await a.p.locator('#cZap').count(), 0);
}, { desde: 31 });
caso('caixa', 'consumo de funcionário fica fora do caixa e das vendas', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.ve(() => { clientes.push({ id: 'f1', nome: 'Garçom', t: 1, casa: 1 }); salvar(); });
  await a.abre('Garçom'); await a.lanca('Coxinha'); await a.toque('#bFechar');
  const t = await a.dia(); A.deepEqual([t.vend, t.rec, t.casa, t.n], [0, 0, 7.5, 0]);
});
caso('caixa', 'item sem preço: acerta a conta aberta e trava depois de paga', async ({ novo }) => {
  const a = await novo(); await a.precos({ Coxinha: 0 }); await a.abre('Duda'); await a.lanca('Coxinha'); A.equal((await a.conta('Duda')).total, 0);
  await a.precos({ Coxinha: 8 }); A.equal((await a.conta('Duda')).total, 8);
  await a.ve(() => renderConta()); await a.fechar(); await a.paga('pix'); await a.precos({ Coxinha: 50 });
  A.equal((await a.conta('Duda')).total, 8); A.equal((await a.dia()).pix, 8);
});
caso('caixa', 'gaveta: troco + dinheiro - retiradas', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Zé'); await a.lanca('Original'); await a.fechar(); await a.paga('dinheiro');
  await a.toque('#bResumo'); for (const [k, v] of [['troco', '100'], ['ret', '20,50'], ['cont', '97,50']]) await a.p.fill(`#rBody [data-g="${k}"]`, v);
  await a.toque('#rBody .gok'); const cx = await a.ve(() => fechDe(hoje()).cx); A.equal(cx.esp, 97.5); A.equal(cx.cont, 97.5);
});

caso('caixa', 'troco é sobre o que está sendo pago agora, não sobre a conta toda', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Troco'); await a.lanca('Original', 2); await a.fechar();
  const troco = async v => { await a.p.fill('#fDeu', v); return (await a.p.textContent('#fTr')).replace(/\s/g, ' '); };
  A.equal(await troco('50'), 'Troco R$ 14,00'); A.equal(await troco('30'), 'Falta R$ 6,00');
  await a.toque('[data-x="parte"]'); await a.toque('#fechar [data-n="2"]'); A.equal(await troco('20'), 'Troco R$ 2,00');
  await a.toque('[data-x="valor"]'); await a.p.fill('#fV', '20'); A.equal(await troco('50'), 'Troco R$ 30,00'); await a.paga('pix');
  await a.toque('[data-x="volta"]'); A.equal(await troco('20'), 'Troco R$ 4,00');
});
caso('caixa', 'total devendo desconta o que já foi pago, na tela e no WhatsApp', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Nico'); await a.lanca('Original'); await a.fechar(); await a.toque('[data-x="parte"]'); await a.p.fill('#fV', '5'); await a.paga('pix');
  await a.toque('[data-x="volta"]'); await a.fiado(); await a.toque('#bResumo');
  A.match(await a.p.textContent('#rBody'), /Total devendo \(todos os dias\)R\$ 13,00/); A.match(decodeURIComponent(await a.p.getAttribute('#rZap', 'href')), /Total devendo: R\$ 13,00/);
});

/* ===== estoque ===== */
caso('estoque', 'compra, venda e contagem batem', async ({ novo }) => {
  const a = await novo(); await a.precos(P); const id = await a.ve(() => produtos.find(p => p.nome === 'Original').id);
  await a.toque('#bDono'); await a.toque('[data-aba="estoque"]'); await a.toque('#eCompra'); await a.p.selectOption('#cP', id); await a.p.fill('#cQ', '24'); await a.p.fill('#cV', '1.200,00'); await a.toque('#cOk');
  A.equal(await a.ve(i => produtos.find(p => p.id === i).custo, id), 50); await a.toque('#dVolta');
  await a.abre('Téo'); await a.lanca('Original', 3); await a.toque('#bVolta'); A.equal(await a.ve(i => estoqueDe(i), id), 21);
  await a.toque('#bDono'); await a.toque('#eCont'); await a.p.fill(`[data-cp="${id}"]`, '20'); await a.toque('#kOk');
  A.equal(await a.ve(i => estoqueDe(i), id), 20); A.match(await a.p.textContent('.dif'), /Sumiram 1 Original/);
});
caso('estoque', 'custo digitado com ponto (120.50) não vira 12050', async ({ novo }) => {
  const a = await novo(); A.equal(await a.ve(() => numBr('120.50')), 120.5); A.equal(await a.ve(() => numBr('1.200,50')), 1200.5); A.equal(await a.ve(() => numBr('1.200')), 1200);
  await a.toque('#bDono'); await a.toque('[data-aba="estoque"]'); await a.toque('#eCompra'); await a.p.fill('#cQ', '10'); await a.p.fill('#cV', '120.50'); await a.toque('#cOk');
  A.equal(await a.ve(() => mov[0].custo), 120.5);
}, { desde: 23 });

caso('estoque', 'previsão de compra: conta certa, sem inventar o que não sabe', async () => {
  const { preve } = require('../ferramentas/previsao');
  const dias = ['2026-12-04', '2026-12-05', '2026-12-11', '2026-12-12', '2026-12-18', '2026-12-19'].map((dia, i) => ({ dia, qtd: { Original: i % 2 ? 40 : 20, Raro: i === 0 ? 1 : 0 } }));
  const r = preve({ hoje: '2026-12-20', dias, produtos: [{ nome: 'Original', tem: 30, min: 0, custo: 10 }, { nome: 'Raro', tem: null, min: 0, custo: null }, { nome: 'Parado', tem: 12, min: 0, custo: 5 }] }, { aberturas: ['2026-12-25', '2026-12-26'], fardos: { Original: 24 } });
  const o = r.comprar.find(x => x.nome === 'Original'); A.ok(o.previsto > 50 && o.previsto < 70, 'previsto ' + o.previsto); A.equal(o.comprar % 24, 0); A.ok(o.comprar >= o.previsto - 30); A.equal(o.valor, o.comprar * 10);
  A.equal(o.acaba_em, '2026-12-26'); // sexta sai menos que as 30, sábado não dá
  A.deepEqual(r.sem_contagem.map(x => x.nome), ['Raro']); A.ok(!r.comprar.some(x => x.nome === 'Raro')); A.deepEqual(r.parados.map(x => x.nome), ['Parado']);
  A.throws(() => preve({ hoje: '2026-12-20', dias: dias.slice(0, 2), produtos: [] }, {}), /poucos dias/);
});
caso('estoque', 'previsão de compra: dia de jogo, produto que acabou e movimento por data', async () => {
  const { preve } = require('../ferramentas/previsao'), ab = ['2026-12-25', '2026-12-26'], produtos = [{ nome: 'Original', tem: 0, min: 0, custo: 10 }];
  const dias = [4, 5, 11, 12, 18, 19].map(n => ({ dia: '2026-12-' + String(n).padStart(2, '0'), qtd: { Original: n % 7 === 5 ? 40 : 20, Outro: 30 } }));
  const f = (o, ds = dias) => preve({ hoje: '2026-12-20', dias: ds, produtos }, { aberturas: ab, ...o }).comprar[0], com = (dia, q) => dias.map(d => d.dia === dia ? { dia, qtd: { ...d.qtd, Original: q } } : d);
  const n = f({}); A.ok(f({ movimento: { '2026-12-26': 1.5 } }).previsto > n.previsto); A.ok(f({ movimento: { '2026-12-26': 1.5 } }).previsto < f({ movimento: 1.5 }).previsto);
  A.ok(f({ fora: ['2026-12-19'] }, com('2026-12-19', 120)).previsto < f({}, com('2026-12-19', 120)).previsto);
  const pouco = com('2026-12-19', 5); A.ok(f({ acabou: { Original: ['2026-12-19'] } }, pouco).previsto > f({}, pouco).previsto);
  A.throws(() => f({ fora: ['2026-12-01'] }), /não há venda/); A.throws(() => f({ acabou: { Orignal: ['2026-12-19'] } }), /não existe/); A.throws(() => f({ movimento: { '2026-12-27': 2 } }), /não abre/);
});
caso('estoque', 'previsão de compra: em bares inventados, erra menos que a média e falta pouco', async () => {
  const { mede } = require('./previsao');
  for (const nd of [8, 16, 24]) { const { nova, media, certo } = mede('comum', nd, 60); A.ok(nova.dia < media.dia - 3, `${nd} dias: ${nova.dia} x ${media.dia}`); A.ok(nova.dia < certo.dia + 9); A.ok(nova.falta < 13, 'faltou ' + nova.falta); A.ok(nova.sobra < 50, 'sobrou ' + nova.sobra); }
});

/* ===== painel do dono ===== */
caso('caixa', 'painel: mesmos números de Dias, Clientes e Estoque, e leva até eles', async ({ novo }) => {
  const a = await novo(); await a.precos(P);
  await a.abre('Fiado'); await a.lanca('Original', 2); await a.fechar(); await a.fiado();
  await a.abre('Esquecida'); await a.lanca('Coxinha'); await a.toque('#bVolta'); await dias(a, 1);
  await a.abre('Pagou'); await a.lanca('Original'); await a.lanca('Coca-Cola', 4); await a.fechar(); await a.paga('pix');
  await a.ve(() => { const p = produtos.find(p => p.nome === 'Coca-Cola'); p.min = 3; mov.push({ id: 'k', tipo: 'contagem', p: p.id, q: 6, t: Date.now() - 6e5 }); salvar(); });
  await a.toque('#bDono'); const t = async () => (await a.p.innerText('#dBody')).replace(/\s+/g, ' ');
  let x = await t(); for (const e of [/Vendido R\$ 101,50/, /Recebido R\$ 58,00/, /Contas 3/, /1 pessoa devendo R\$ 36,00/, /desde 05\/01 · 1 dia/, /1 conta\(s\) de outro dia ainda aberta\(s\): R\$ 7,50/, /Estoque baixo · 1 Coca-Cola tem 2/i]) A.match(x, e);
  A.deepEqual(await a.p.locator('.mvd span').allInnerTexts(), ['Coca-Cola', 'Original', 'Coxinha']);
  await a.toque('[data-pv="1"]'); A.deepEqual(await a.p.locator('.mvd span').allInnerTexts(), ['Original', 'Coca-Cola', 'Coxinha']);
  await a.toque('[data-per="hoje"]'); x = await t(); A.match(x, /Vendido R\$ 58,00/); A.match(x, /1 pessoa devendo R\$ 36,00/);
  await a.toque('[data-per="7"]'); await a.toque('[data-gi="5"]'); A.match(await a.p.innerText('.gsel'), /05\/01: R\$ 43,50 · 2 conta/);
  await a.toque('[data-gd]'); A.match(await t(), /Todos os dias.*05\/01/); await a.toque('[data-aba="painel"]');
  await a.toque('[data-pc]'); A.match(await t(), /Devendo R\$ 36,00/); await a.toque('[data-aba="painel"]'); await a.toque('[data-pa="estoque"]'); A.match(await t(), /Chegou mercadoria/);
}, { desde: 29 });
caso('caixa', 'painel: mês em andamento compara com o mesmo pedaço do mês anterior', async ({ novo }) => {
  for (const [hora, k, pa, pb] of [['2027-01-05T21:00:00-03:00', 'mes', '2026-12-01', '2026-12-05'], ['2027-03-30T21:00:00-03:00', 'mes', '2027-02-01', '2027-02-28'], ['2027-02-28T21:00:00-03:00', 'mes', '2027-01-01', '2027-01-31'], ['2027-01-05T21:00:00-03:00', 'ant', '2026-11-01', '2026-11-30']]) {
    const a = await novo({ hora: new Date(hora) }); const p = await a.ve(k => periodo(k), k); A.deepEqual([p.pa, p.pb], [pa, pb]); }
}, { desde: 29 });
caso('caixa', 'painel: só mostra ▲▼ quando o período anterior foi todo anotado no app', async ({ novo }) => {
  const a = await novo(); await a.precos(P); const vende = async (n, q) => { await a.abre(n); await a.lanca('Original', q); await a.fechar(); await a.paga('pix'); }, ve = async () => { await a.toque('#bDono'); const t = await a.p.innerText('#dBody'); await a.toque('#dVolta'); return t; };
  await vende('Um', 1); await dias(a, 7); await vende('Dois', 2); A.doesNotMatch(await ve(), /[▲▼]/);
  await dias(a, 6); A.match(await ve(), /▲ 100%/);
}, { desde: 29 });
caso('caixa', 'painel vazio abre sem erro em todos os períodos', async ({ novo }) => {
  const a = await novo(); await a.toque('#bDono'); for (const k of ['hoje', '7', '30', 'mes', 'ant']) { await a.toque(`[data-per="${k}"]`); A.doesNotMatch(await a.p.innerText('#dBody'), /NaN|undefined|Infinity|null/); }
  await a.toque('#pnRel'); await a.toque('#reVolta');
}, { desde: 29 });

/* ===== links (o que a IA "mercadoria" gera) ===== */
caso('links', 'link de nota só entra no estoque depois do Confirmar', async ({ novo }) => {
  const l = links('entrada', { total: 340, itens: [{ nome: 'Original', q: 24, custo: 240 }, { nome: 'Gelo em cubo', q: 10, custo: 100 }] });
  const a = await novo({ hash: l.slice(l.indexOf('#')) }); await a.passa(400); await a.p.waitForSelector('#iOk'); A.equal(await a.ve(() => mov.length), 0);
  await a.p.selectOption('[data-ei="1"]', 'novo'); await a.toque('#iOk');
  A.deepEqual(await a.ve(() => mov.map(m => [produtos.find(p => p.id === m.p).nome, m.q, m.custo])), [['Original', 24, 240], ['Gelo em cubo', 10, 100]]);
});
caso('links', 'link de preços muda preço, cria produto e pede confirmação', async ({ novo }) => {
  const l = links('precos', [{ nome: 'original', preco: 19.9 }, { nome: 'Caldo verde', preco: 15, cat: 'porcao' }]);
  const a = await novo({ hash: l.slice(l.indexOf('#')) }); await a.passa(400);
  A.deepEqual(await a.ve(() => ['Original', 'Caldo verde'].map(n => { const p = produtos.find(p => p.nome === n); return [p.preco, p.cat]; })), [[19.9, 'cerveja'], [15, 'porcao']]);
  A.match(a.avisos.join(), /Atualizar este celular/);
});
caso('links', 'nota que não soma certo é recusada', async () => {
  A.throws(() => links('entrada', { total: 500, itens: [{ nome: 'Original', q: 24, custo: 240 }] }), /não bate/);
  A.throws(() => links('precos', [{ nome: 'Original', preco: '19,9' }]), /preço/);
});

/* ===== banco (dois aparelhos) ===== */
caso('banco', 'dois aparelhos lançam na mesma conta ao mesmo tempo', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc(); await a.abre('Mesa 1'); await a.lanca('Original'); await a.sinc();
  const b = await novo(); await b.sinc(); await b.toque('#folha .linha'); await b.passa(500);
  await a.lanca('Coxinha'); await b.lanca('Coca-Cola'); for (const x of [a, b, a]) await x.sinc();
  const [x, y] = [await a.conta('Mesa 1'), await b.conta('Mesa 1')]; A.equal(x.itens.length, 3); A.equal(x.total, 35.5); A.equal(y.total, 35.5);
}, online);
caso('banco', 'internet cai no meio do envio: nada some nem duplica', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc(); await a.abre('Queda'); a.perdeResposta = true; await a.lanca('Original'); await a.ve(() => sincroniza()); await a.p.waitForFunction(() => !rodando && falhas > 0, null, { polling: 50 });
  a.perdeResposta = false; a.rede = false; await a.lanca('Coxinha'); a.rede = true; await a.sinc();
  const b = await novo(); await b.sinc(); const c = await b.conta('Queda'); A.deepEqual(c.itens.map(i => i.nome).sort(), ['Coxinha', 'Original']); A.equal((await a.conta('Queda')).itens.length, 2);
}, online);
caso('banco', 'conta apagada num aparelho volta se o outro lançou item', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc(); await a.abre('Volta'); await a.sinc(); const b = await novo(); await b.sinc();
  b.rede = false; await b.toque('#folha .linha'); await b.passa(500); await b.lanca('Original');
  await a.toque('#bVolta'); await a.sinc(); A.equal(await a.conta('Volta'), undefined);
  b.rede = true; await b.sinc(); await a.sinc(); A.equal((await a.conta('Volta')).total, 18);
}, online);
caso('banco', 'os dois cobram a mesma conta: o caixa fica igual nos dois', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc(); await a.abre('Dois'); await a.lanca('Original'); await a.toque('#bVolta'); await a.sinc(); const b = await novo(); await b.sinc();
  b.rede = false; await b.toque('#folha .linha'); await b.passa(500); await b.fechar(); await b.paga('dinheiro');
  await a.passa(500); await a.toque('#folha .linha'); await a.passa(500); await a.fechar(); await a.paga('pix'); await a.sinc();
  b.rede = true; for (const x of [b, a, b]) await x.sinc();
  const [x, y] = [await a.dia(), await b.dia()]; A.deepEqual(x, y); A.equal(x.rec, 18);
}, online);
caso('banco', 'app morre antes da resposta: o item não entra duas vezes', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc(); await a.abre('Bateria'); await a.sinc(); a.morre = true; await a.lanca('Original'); await a.ve(() => { sincroniza(); });
  await a.p.waitForFunction(() => !rodando && falhas > 0, null, { polling: 50 });
  const b = await novo({ memoria: a.morto }); await b.sinc(); A.deepEqual((await b.conta('Bateria')).itens.map(i => i.nome), ['Original']);
}, online);
caso('banco', 'memória estragada não apaga o banco', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc(); await a.abre('Fica'); await a.lanca('Original'); await a.toque('#bVolta'); await a.sinc();
  await a.ve(() => { const s = JSON.parse(localStorage.getItem('bar_v2')); s.contas = [null]; localStorage.setItem('bar_v2', JSON.stringify(s)); });
  await a.p.reload(); await a.passa(16000); await a.sinc();
  const b = await novo(); await b.sinc(); A.equal((await b.conta('Fica')).total, 18); A.equal((await a.conta('Fica')).total, 18);
}, { ...online, desde: 23 });
caso('banco', 'chave errada não lê nem grava nada', async ({ banco }) => {
  for (const c of ['chave-errada-com-mais-de-20', '', null]) A.deepEqual(await banco.rpc({ p_chave: c, p_desde: 0, p_ops: [{ k: 'c:x', v: { nome: 'x' } }] }), { erro: 'chave' });
  A.deepEqual((await banco.rpc({ p_chave: 'aberto-centro-da-coroa', p_desde: 0, p_ops: [] })).docs, []);
  if (banco.consulta) for (const t of ['bares', 'docs', 'antigos']) await A.rejects(banco.consulta(`set role anon; select * from bar.${t};`), /permission denied/);
}, online);

caso('banco', 'restaurar não apaga o que foi vendido depois do backup e traz de volta a conta que sumiu', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc();
  for (const n of ['Sumiu', 'Pagou']) { await a.abre(n); await a.lanca('Original'); await a.toque('#bVolta'); await a.passa(500); }
  await a.sinc(); const t = await copia(a), b = await novo(); await b.sinc();
  await a.ve(() => { contas = contas.filter(c => c.nome !== 'Sumiu'); salvar(); }); await a.precos({ Original: 20 });
  await a.toque('#folha .linha'); await a.passa(500); await a.fechar(); await a.paga('pix'); await a.abre('Depois'); await a.lanca('Coxinha'); await a.toque('#bVolta'); await a.sinc(); await b.sinc();
  A.equal(await b.conta('Sumiu'), undefined);
  a.avisos.length = 0; await restaura(a, t); A.match(a.avisos.join(), /1 conta\(s\): Sumiu/); A.doesNotMatch(a.avisos.join(), /Pagou|Depois/);
  await a.sinc(); await b.sinc();
  for (const x of [a, b]) { A.equal((await x.conta('Sumiu')).total, 18); A.equal((await x.conta('Pagou')).status, 'paga'); A.equal((await x.conta('Depois')).total, 7.5); A.equal(await x.ve(() => produtos.find(p => p.nome === 'Original').preco), 20); }
  A.deepEqual(await a.ve(foto), await b.ve(foto));
}, { ...online, desde: 27 });
caso('banco', 'banco perdido: tablet novo + backup recupera tudo e manda para os outros', async ({ novo }) => {
  const a = await novo({ solto: true }); await a.precos(P); await a.abre('Fiado'); await a.lanca('Original'); await a.fechar(); await a.fiado();
  await a.abre('Aberta'); await a.lanca('Coxinha', 2); await a.toque('#bVolta'); await a.ve(() => { produtos = produtos.filter(p => p.nome !== 'Praya'); clientes.push({ id: 'k1', nome: 'Fiado', tel: '21999990000', t: 1 }); produtos.push({ id: 'meu1', e: '', nome: 'Caldo', preco: 15, cat: 'porcao' }); salvar(); });
  const t = await copia(a), b = await novo(); await b.sinc(); await restaura(b, t); await b.sinc();
  const c = await novo(); await c.sinc(); A.deepEqual(await b.ve(foto), await a.ve(foto)); A.deepEqual(await c.ve(foto), await a.ve(foto));
}, { ...online, desde: 27 });
caso('banco', 'tablet quebrou: outro aparelho abre com tudo que já tinha subido', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc(); await a.abre('Mesa 7'); await a.lanca('Original', 2); await a.sinc(); a.rede = false;
  const b = await novo(); await b.sinc(); A.equal((await b.conta('Mesa 7')).total, 36); await b.toque('#folha .linha'); await b.passa(500); await b.lanca('Coxinha'); await b.sinc();
  await a.lanca('Coca-Cola'); a.rede = true; await a.sinc(); await b.sinc(); for (const x of [a, b]) A.equal((await x.conta('Mesa 7')).total, 53.5); // o quebrado voltou: junta sem repetir
}, online);
caso('banco', 'restaurar sem internet não muda nada; movimento que só o backup tem entra na conta certa', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc(); await a.abre('Queda'); await a.lanca('Original'); await a.sinc(); const b = await novo(); await b.sinc();
  a.rede = false; await a.lanca('Coxinha'); const t = await copia(a); // o tablet morreu sem mandar a coxinha
  b.rede = false; const antes = await b.ve(foto); await restaura(b, t); A.deepEqual(await b.ve(foto), antes); A.match(await b.p.textContent('#toast'), /nada mudou/);
  b.rede = true; await restaura(b, t); await b.sinc(); A.equal((await b.conta('Queda')).total, 25.5);
  a.rede = true; await a.sinc(); await b.sinc(); A.equal((await a.conta('Queda')).itens.length, 2); A.equal((await b.conta('Queda')).itens.length, 2);
}, { ...online, desde: 27 });
caso('banco', 'restaurar depois de arquivar: total do dia fica e o banco não perde conta', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Velha'); await a.lanca('Original'); await a.fechar(); await a.paga('pix'); await a.sinc();
  await dias(a, 1); await a.sinc(); const t1 = await copia(a); await dias(a, 41); await a.sinc(); await a.ve(() => { arquiva(true); }); await a.sinc(); const t2 = await copia(a);
  const pix = x => x.ve(() => [contas.length, totDe('2027-01-05').pix]); A.deepEqual(await pix(a), [0, 18]);
  for (const t of [t1, t2]) { await restaura(a, t); await a.sinc(); A.deepEqual(await pix(a), [0, 18]); }
  const b = await novo(); await b.sinc(); await restaura(b, t2); await b.sinc(); A.deepEqual(await pix(b), [1, 18]); // aqui a conta ainda está no aparelho: o backup sem ela não pode apagar do banco
  const c = await novo(); await c.sinc(); A.equal((await c.conta('Velha')).total, 18);
  const d = await novo({ solto: true }); await restaura(d, t2); A.deepEqual(await pix(d), [0, 18]);
}, { ...online, desde: 27 });

/* ===== o que o caça-erros de 23/12/2026 achou ===== */
const dupla = async novo => { const a = await novo(); await a.precos(P); await a.sinc(); const b = await novo(); await b.sinc(); return [a, b]; }; // o segundo entra com o bar já no ar
const mesa = async (a, b, nome) => { // conta aberta que os dois aparelhos já conhecem
  await a.precos(P); await a.sinc(); await a.abre(nome); await a.lanca('Original'); await a.toque('#bVolta'); await a.passa(500); await a.sinc(); await b.sinc();
};
const aoChegar = (a, seletor) => a.ve(seletor => { const real = rpc; rpc = async (...x) => { const j = await real(...x); if (aberta && j.docs.some(d => d.k[0] === 'i' && !d.d)) { rpc = real; $(seletor).onclick(); } return j; }; }, seletor); // toca no botão no instante em que chega um item do outro aparelho
const entra = async a => { await a.toque('#folha .linha'); await a.passa(500); await a.fechar(); };
const parte = async (a, v, forma) => { await a.toque('[data-x="parte"]'); await a.p.fill('#fV', v); await a.paga(forma); };
caso('banco', 'cada aparelho recebe uma parte da mesma conta: as duas ficam no caixa', async ({ novo }) => {
  const [a, b] = await dupla(novo); await mesa(a, b, 'Racha'); b.rede = false;
  await entra(a); await parte(a, '5', 'pix'); await a.sinc(); await entra(b); await parte(b, '8', 'dinheiro');
  b.rede = true; for (const x of [b, a, b]) await x.sinc();
  for (const x of [a, b]) { const t = await x.dia(); A.deepEqual([t.pix, t.din], [5, 8]); A.equal((await x.conta('Racha')).falta, 5); }
}, { ...online, desde: 30 });
caso('banco', 'conta paga num aparelho não volta para "devendo" nem "aberta" por causa do outro', async ({ novo }) => {
  const [a, b] = await dupla(novo);
  for (const [nome, faz, esp] of [['Fiado', x => x.fiado(), 18], ['Parte', x => parte(x, '5', 'dinheiro'), 23]]) {
    await mesa(a, b, nome); b.rede = false; await entra(a); await a.paga('pix'); await a.sinc(); await entra(b); await faz(b); await b.passa(800); if (nome === 'Parte') { await b.toque('#bVolta'); await b.toque('#bVolta'); }
    b.rede = true; for (const x of [b, a, b]) await x.sinc();
    for (const x of [a, b]) { const c = await x.conta(nome); A.equal(c.status, 'paga', nome); A.equal(c.pago, esp); }
    A.deepEqual(await a.dia(), await b.dia()); await a.passa(800); await b.passa(800);
  }
}, { ...online, desde: 30 });
caso('banco', 'os dois gravam no mesmo instante: o pagamento que o banco perdeu volta', async ({ novo, banco }) => {
  const [a, b] = await dupla(novo); await mesa(a, b, 'Junto'); const id = (await a.conta('Junto')).id, velha = (await a.ve(() => mapa()))['c:' + id];
  await entra(a); await a.paga('pix'); await a.sinc();
  await banco.rpc({ p_chave: 'aberto-centro-da-coroa', p_desde: 0, p_ops: [{ k: 'c:' + id, v: { ...velha, status: 'devendo', devendoEm: 1 } }] });
  for (const x of [a, a, b]) await x.sinc(); for (const x of [a, b]) { A.equal((await x.conta('Junto')).status, 'paga'); A.equal((await x.dia()).pix, 18); }
}, { ...online, desde: 30 });
caso('banco', 'conta que recebeu uma parte não some quando o outro tira os itens e sai', async ({ novo }) => {
  const [a, b] = await dupla(novo); await mesa(a, b, 'Some'); b.rede = false; await entra(b); await parte(b, '5', 'pix');
  await a.toque('#folha .linha'); await a.passa(500); await a.toque('#sBody [data-m]'); await a.toque('#bVolta'); await a.sinc(); A.equal(await a.conta('Some'), undefined);
  b.rede = true; for (const x of [b, a, b, a]) await x.sinc(); for (const x of [a, b]) A.equal((await x.dia()).pix, 5);
}, { ...online, desde: 30 });
for (const [quem, quando] of [['a', 'quem reabriu estava sem internet'], ['b', 'o outro aparelho estava desligado']])
  caso('banco', `conta reaberta e esvaziada some dos dois, sem deixar pagamento no caixa: ${quando}`, async ({ novo }) => {
    const [a, b] = await dupla(novo); await mesa(a, b, 'Engano'); await entra(a); await a.paga('pix'); await a.sinc(); await b.sinc(); A.equal((await b.dia()).pix, 18);
    const fora = quem === 'a' ? a : b; fora.rede = false;
    await a.toque('#folha .linha.pago'); await a.passa(500); await a.toque('#bFechar'); if (quem === 'b') await a.sinc(); await a.toque('#sBody [data-m]'); if (quem === 'b') await a.sinc(); await a.toque('#bVolta'); if (quem === 'b') await a.sinc();
    fora.rede = true; for (const x of [a, b, a, b]) await x.sinc(); const c = await novo(); await c.sinc();
    for (const x of [a, b, c]) { A.equal(await x.conta('Engano'), undefined); A.equal((await x.dia()).rec, 0); }
  }, { ...online, desde: 32 });
caso('banco', 'conta paga aqui não some quando o outro, sem saber, tira os itens e sai', async ({ novo }) => {
  const [a, b] = await dupla(novo); await mesa(a, b, 'Cruzou'); await a.toque('#folha .linha'); await a.passa(500); a.rede = false; await a.toque('#sBody [data-m]'); await a.toque('#bVolta');
  await entra(b); await b.paga('pix'); await b.sinc(); a.rede = true; for (const x of [a, b, a, b]) await x.sinc();
  for (const x of [a, b]) A.equal((await x.dia()).pix, 18);
}, { ...online, desde: 32 });
caso('banco', 'reabrir vale mais que o pagamento de antes', async ({ novo }) => {
  const [a, b] = await dupla(novo); await mesa(a, b, 'Reabre'); await entra(a); await a.paga('pix'); await a.sinc(); await b.sinc();
  await b.ve(() => { const real = Date.now; Date.now = () => real() - 120e3; }); // relógio do outro aparelho 2 minutos atrasado
  await b.toque('#folha .linha.pago'); await b.passa(500); await b.toque('#bFechar'); await b.sinc(); await a.sinc();
  for (const x of [a, b]) { A.equal((await x.conta('Reabre')).status, 'aberta'); A.equal((await x.dia()).rec, 0); }
}, online);
caso('banco', 'com o valor sendo digitado, "Ficou devendo" não apaga o pagamento que o outro fez', async ({ novo }) => {
  const [a, b] = await dupla(novo); await mesa(a, b, 'Digita'); await entra(b); await b.p.fill('#fDeu', '50');
  await entra(a); await a.paga('dinheiro'); await a.sinc(); await b.sinc(); A.equal(await b.p.isVisible('#fechar [data-f="dev"]'), true); // a tela não muda embaixo do dedo
  await b.fiado(); await b.sinc(); await a.sinc();
  for (const x of [a, b]) { A.equal((await x.conta('Digita')).status, 'paga'); A.equal((await x.dia()).din, 18); }
}, { ...online, desde: 30 });
caso('banco', 'item do outro aparelho não some se a conta foi apagada aqui no mesmo instante', async ({ novo }) => {
  const [a, b] = await dupla(novo); await a.abre('Instante'); await a.sinc(); await b.sinc(); await aoChegar(a, '#bVolta'); // "Pronto" na conta ainda vazia
  await b.toque('#folha .linha'); await b.passa(500); await b.lanca('Original'); await b.sinc();
  for (const x of [a, a, b]) await x.sinc(); A.equal((await a.conta('Instante')).total, 18); A.equal((await b.conta('Instante')).total, 18);
}, { ...online, desde: 30 });
caso('banco', 'item tirado enquanto chega novidade do outro aparelho some dos dois', async ({ novo }) => {
  const [a, b] = await dupla(novo); await mesa(a, b, 'Tira'); await a.toque('#folha .linha'); await a.passa(500); await aoChegar(a, '#sBody [data-m]');
  await b.toque('#folha .linha'); await b.passa(500); await b.lanca('Coxinha'); await b.sinc();
  for (const x of [a, a, b]) await x.sinc(); for (const x of [a, b]) A.deepEqual((await x.conta('Tira')).itens.map(i => i.nome), ['Coxinha']);
}, { ...online, desde: 30 });
caso('banco', 'fechamento da gaveta escrito pela metade não some quando o outro aparelho vende', async ({ novo }) => {
  const [a, b] = await dupla(novo); await mesa(a, b, 'Venda'); await a.toque('#bResumo'); await a.p.fill('#rBody [data-g="troco"]', '100'); await a.p.locator('#rBody [data-g="troco"]').blur();
  await entra(b); await b.paga('dinheiro'); await b.sinc(); await a.sinc();
  A.equal(await a.p.inputValue('#rBody [data-g="troco"]'), '100'); await a.toque('#rBody .gok'); A.equal(await a.ve(() => fechDe(hoje()).cx.esp), 118);
}, { ...online, desde: 30 });
caso('caixa', '"Aberto" no caixa do dia desconta a parte já paga', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Meio'); await a.lanca('Original'); await a.fechar(); await parte(a, '5', 'pix'); await a.toque('#bVolta'); await a.toque('#bVolta');
  await a.toque('#res'); A.match(await a.p.textContent('#res'), /Aberto R\$ 13,00 · Recebido R\$ 5,00/);
}, { desde: 30 });
caso('caixa', 'fiado antigo pago sai do "devendo" mesmo com o dia arquivado', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc();
  await a.abre('Pagou'); await a.lanca('Coxinha'); await a.fechar(); await a.paga('pix'); await a.abre('Deve'); await a.lanca('Original'); await a.fechar(); await a.fiado(); await a.sinc();
  await dias(a, 45); await a.sinc(); await a.ve(() => arquiva(true)); const v = () => a.ve(() => { const t = totDe('2027-01-05'); return [t.vend, t.pix, t.dev, !!fechDe('2027-01-05').arq]; });
  A.deepEqual(await v(), [25.5, 7.5, 18, true]); await a.ve(() => render()); await a.toque('#sepDev'); await a.toque('#folha .linha.dev'); await a.passa(500); await a.fechar(); await a.paga('dinheiro');
  A.deepEqual(await v(), [25.5, 7.5, 0, true]);
}, { ...online, desde: 30 });
caso('estoque', 'primeira mercadoria lançada não desconta o que foi vendido em dias anteriores', async ({ novo }) => {
  const a = await novo(); await a.precos(P); const id = await a.ve(() => produtos.find(p => p.nome === 'Original').id);
  await a.abre('Antes'); await a.lanca('Original', 3); await a.toque('#bVolta'); await dias(a, 1);
  await a.abre('Hoje'); await a.lanca('Original', 2); await a.toque('#bVolta'); // chegou de tarde, só lançaram depois das primeiras vendas
  await a.toque('#bDono'); await a.toque('[data-aba="estoque"]'); await a.toque('#eCompra'); await a.p.selectOption('#cP', id); await a.p.fill('#cQ', '24'); await a.toque('#cOk');
  A.equal(await a.ve(i => estoqueDe(i), id), 22);
}, { desde: 30 });
caso('estoque', 'quantidade 1.200 é mil e duzentos, e "2 fardos" não vira 2', async ({ novo }) => {
  const a = await novo(); const id = await a.ve(() => produtos.find(p => p.nome === 'Original').id);
  await a.toque('#bDono'); await a.toque('[data-aba="estoque"]'); await a.toque('#eCompra'); await a.p.selectOption('#cP', id);
  await a.p.fill('#cQ', '2 fardos'); await a.toque('#cOk'); A.equal(await a.ve(() => mov.length), 0);
  await a.p.fill('#cQ', '1.200'); await a.toque('#cOk'); A.equal(await a.ve(i => estoqueDe(i), id), 1200);
  await a.toque('#eCont'); await a.p.fill(`[data-cp="${id}"]`, '10 cx'); await a.toque('#kOk'); A.equal(await a.ve(() => mov.length), 1);
  await a.p.fill(`[data-cp="${id}"]`, '1.150'); await a.toque('#kOk'); A.equal(await a.ve(i => estoqueDe(i), id), 1150);
}, { desde: 30 });

/* noite sorteada: aparelhos mexem nas mesmas contas, com a internet caindo e a resposta se perdendo. No fim: nenhum item ou pagamento some,
 nada aparece duas vezes e todos mostram o mesmo. O número é o sorteio: se falhar, dá para repetir igual */
const noite = async (novo, semente, { aparelhos = 3, passos = 60 } = {}) => {
  let s = semente; const sorte = n => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) % n; };
  const ap = []; for (let i = 0; i < aparelhos; i++) { const a = await novo(); if (!i) await a.precos(P); await a.sinc(); ap.push(a); }
  const itens = new Set(), tirados = new Set(), partes = [], pagas = new Map(), reabertas = new Set(), rota = [];
  for (let i = 0; i < passos; i++) {
    const n = sorte(ap.length), a = ap[n], ato = ['nova', 'lanca', 'lanca', 'lanca', 'tira', 'parte', 'parte', 'paga', 'dev', 'reabre', 'rede', 'resposta', 'sinc', 'sinc', 'sinc'][sorte(15)], x = sorte(1000);
    if (ato === 'rede') a.rede = !a.rede; else if (ato === 'resposta') a.perdeResposta = !a.perdeResposta;
    else if (ato === 'sinc') await a.ve(async () => { await sincroniza(); });
    else {
      const r = await a.ve(({ ato, x, i }) => {
        abriuT = pagouT = tirouT = ultimoT = travaCat = 0; const fim = o => { if (aberta) { if (fecharAberto()) $('#bVolta').onclick(); $('#bVolta').onclick(); } return o; };
        const prod = produtos.filter(p => p.preco > 0), pega = f => { const l = contas.filter(f).sort((p, q) => p.id < q.id ? -1 : 1); return l[x % l.length]; }, paga = () => { abriuT = 0; $('#bFechar').onclick(); };
        const novo = c => { mapa(); return c.itens[c.itens.length - 1].u; };
        if (ato === 'nova') { novaConta('Mesa ' + i); abriuT = 0; const c = aberta; lancar(prod[x % prod.length].id); return fim({ item: novo(c) }); }
        const c = pega(ato === 'reabre' ? c => c.status === 'paga' : ato === 'lanca' || ato === 'dev' || ato === 'tira' ? c => c.status === 'aberta' && c.itens.length : c => c.status === 'aberta' && c.itens.length && aPagar(c) > 0); if (!c) return null;
        abrir(c.id); abriuT = 0;
        if (ato === 'lanca') { const antes = new Set(c.itens); lancar(prod[x % prod.length].id); mapa(); return fim({ item: c.itens.find(i => !antes.has(i)).u }); }
        if (ato === 'tira') { mapa(); const antes = c.itens.map(i => i.u); document.querySelector('#sBody [data-m]').click(); return fim({ tirou: antes.find(u => !c.itens.some(i => i.u === u)) }); }
        if (ato === 'reabre') { reabrirConta(c); return fim({ reabriu: c.id }); }
        paga(); if (ato === 'dev') { pagar(c, 'dev', 1); return { dev: c.id }; }
        if (ato === 'parte') { const v = 1 + x % 3; if (v >= aPagar(c)) return fim(null); fx = { v: String(v) }; pagar(c, x % 2 ? 'pix' : 'dinheiro'); return fim({ c: c.id, parte: v, t: c.extra[c.extra.length - 1].t }); }
        pagar(c, 'credito'); return { pagou: c.id };
      }, { ato, x, i });
      if (r) { rota.push(`${i}:${n} ${ato} ${JSON.stringify(r)}`); if (r.item) itens.add(r.item); if (r.tirou) tirados.add(r.tirou); if (r.parte) partes.push(r); if (r.pagou) pagas.set(r.pagou, n); if (r.reabriu) reabertas.add(r.reabriu); }
    }
    await a.passa(50 + sorte(400));
  }
  for (const a of ap) { a.rede = true; a.perdeResposta = false; }
  for (let v = 0; v < 3; v++) for (const a of ap) await a.sinc();
  const f = await ap[0].ve(foto), diz = m => `sorteio ${semente}: ${m}`;
  const extra = await novo(); await extra.sinc(); for (const a of [...ap.slice(1), extra]) A.deepEqual(await a.ve(foto), f, diz('aparelhos diferentes'));
  const tem = Object.keys(f).filter(k => k[0] === 'i').map(k => k.split(':')[2]).sort();
  A.deepEqual(tem, [...itens].filter(u => !tirados.has(u)).sort(), diz('itens'));
  const cs = await ap[0].ve(() => Object.fromEntries(contas.map(c => [c.id, { status: c.status, pts: (c.extra || []).filter(x => x.pt).map(x => [x.t, x.v].join()) }])));
  for (const p of partes) A.ok(cs[p.c].pts.includes([p.t, p.parte].join()), diz(`parte de ${p.parte} sumiu da conta ${p.c}\n${rota.filter(r => r.includes(p.c)).join('\n')}`));
  A.equal(Object.values(cs).reduce((n, c) => n + c.pts.length, 0), partes.length, diz('parte repetida'));
  for (const c of pagas.keys()) if (!reabertas.has(c)) A.equal(cs[c].status, 'paga', diz('conta paga voltou a ' + cs[c].status + '\n' + rota.filter(r => r.includes(c)).join('\n')));
};
for (const n of [11, 22, 33, 44]) caso('banco', `noite sorteada ${n}: nada some, nada repete, todos iguais`, ({ novo }) => noite(novo, n), { ...online, desde: 30 });

/* ===== v34: celular no fiado, lembrete do backup, "acabou" e combo ===== */
caso('caixa', 'ficou devendo sem celular: pede o número, dá para pular e dá para voltar', async ({ novo }) => {
  const a = await novo(); await a.precos(P); const dev = () => a.toque('#fechar [data-f="dev"]');
  await a.abre('Com'); await a.lanca('Original'); await a.fechar(); await dev(); A.equal((await a.conta('Com')).status, 'aberta');
  await a.toque('#fTelNao'); A.equal((await a.conta('Com')).status, 'aberta'); await a.passa(800); // toque duplo em "Ficou devendo" não pula a pergunta
  await a.p.fill('#fTel', '123'); await a.toque('#fTelOk'); A.equal((await a.conta('Com')).status, 'aberta');
  await a.toque('#fTelX'); await a.p.waitForSelector('#fechar [data-f="pix"]'); await a.passa(800); await dev(); await a.passa(800);
  await a.p.fill('#fTel', '(21) 98888-7777'); await a.toque('#fTelOk'); await a.passa(800);
  A.equal((await a.conta('Com')).status, 'devendo'); await a.toque('#sepDev'); A.match(await a.p.getAttribute('a.cobra', 'href'), /5521988887777/);
  await a.abre('Sem'); await a.lanca('Coxinha'); await a.fechar(); await a.fiado(); A.equal((await a.conta('Sem')).status, 'devendo');
  await a.p.fill('#nome', 'Com'); await a.toque('#novo'); await a.toque('#dMesmo'); await a.passa(500); await a.lanca('Coxinha'); await a.fechar(); await dev(); await a.passa(500); // já tem celular: não pergunta
  A.equal((await a.conta('Com')).status, 'devendo'); A.equal(await a.p.isVisible('#fTel'), false);
}, { desde: 34 });
caso('banco', 'pedindo o celular do fiado, outro aparelho recebe a conta: continua paga', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc(); await a.abre('Rui'); await a.lanca('Original'); await a.sinc(); const b = await novo(); await b.sinc();
  await a.fechar(); await a.toque('#fechar [data-f="dev"]'); await a.passa(800); await a.p.fill('#fTel', '21988887777');
  await b.toque('#folha .linha'); await b.passa(500); await b.fechar(); await b.paga('pix'); await b.sinc(); await a.sinc();
  await a.toque('#fTelOk'); await a.passa(800); await a.sinc(); await b.sinc(); for (const x of [a, b]) A.equal((await x.conta('Rui')).status, 'paga');
}, { ...online, desde: 34 });
caso('geral', 'Fechar dia lembra do backup até ele ser enviado, sem apagar a gaveta escrita', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.toque('#bResumo'); A.doesNotMatch(await a.p.innerText('#rBody'), /backup/); await a.toque('#rVolta');
  await a.abre('Téo'); await a.lanca('Original'); await a.toque('#bVolta'); await a.passa(500); await a.toque('#bResumo');
  A.match(await a.p.innerText('#rBkAv'), /Falta o backup de hoje.*nunca/); await a.p.fill('[data-g="troco"]', '50');
  await a.ve(() => { navigator.canShare = () => false; }); await a.toque('#rBk'); await a.passa(300); A.match(await a.p.innerText('#rBkAv'), /Falta o backup.*só neste aparelho/); // ficou em Downloads: ainda falta mandar
  await a.ve(() => { navigator.canShare = () => true; navigator.share = async () => {}; }); await a.toque('#rBk'); await a.p.waitForFunction(() => /enviado/.test(document.querySelector('#rBkAv').textContent), null, { polling: 50 });
  A.equal(await a.p.inputValue('[data-g="troco"]'), '50'); await a.toque('#rVolta');
  await dias(a, 1); await a.abre('Lia'); await a.lanca('Original'); await a.toque('#bVolta'); await a.passa(500); await a.toque('#bResumo'); A.match(await a.p.innerText('#rBkAv'), /Falta o backup de hoje/);
}, { desde: 34 });
const conta0 = (a, o) => a.ve(o => { const t = Date.now() - 1000; for (const n in o) mov.push({ id: uid(), tipo: 'contagem', p: produtos.find(p => p.nome === n).id, q: o[n], t }); salvar(); }, o);
const est = (a, ...l) => a.ve(l => l.map(n => estoqueDe(produtos.find(p => p.nome === n).id)), l);
const fazCombo = async (a, nome, preco, itens) => {
  await a.toque('#bPrecos'); await a.toque('#pNovo'); await a.p.fill('#nNome', nome); await a.p.fill('#nPreco', preco); await a.p.selectOption('#nCat', 'lanche'); await a.p.check('#nCombo');
  for (let i = 0; i < itens.length; i++) { const l = a.p.locator('#nCb .cbl').nth(i); await l.locator('select').selectOption({ label: itens[i][0] }); await l.locator('input').fill(String(itens[i][1])); }
  await a.toque('#nOk'); await a.toque('#pVolta');
};
caso('estoque', 'produto que acabou aparece marcado e continua lançando; sem contagem não marca', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await conta0(a, { Original: 2 }); await a.abre('Téo'); const fim = () => a.p.locator('#sBody .prods .fim').count();
  A.equal(await fim(), 0); await a.lanca('Original', 2); A.ok(await fim() >= 1); await a.lanca('Original'); A.equal((await a.conta('Téo')).itens.length, 3);
}, { desde: 34 });
caso('estoque', 'combo: baixa cada item, tirar devolve, mudar o combo não mexe no que já vendeu', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await conta0(a, { Original: 10, Coxinha: 5 }); await fazCombo(a, 'Combo do jogo', '40,00', [['Original', 2], ['Coxinha', 1]]);
  await a.abre('Téo'); await a.lanca('Combo do jogo', 3); let c = await a.conta('Téo'); A.equal(c.total, 120); A.deepEqual(await est(a, 'Original', 'Coxinha', 'Combo do jogo'), [4, 2, null]);
  await a.toque('#sBody [data-m]'); await a.passa(500); A.deepEqual(await est(a, 'Original', 'Coxinha'), [6, 3]); await a.fechar(); await a.paga('pix'); A.equal((await a.dia()).rec, 80);
  await a.toque('#bDono'); await a.toque('[data-aba="produtos"]'); await a.toque('[data-cbe]'); await a.p.locator('[data-cbx] .cbl input').first().fill('1'); await a.toque('.cbok');
  A.deepEqual(await est(a, 'Original', 'Coxinha'), [6, 3]); await a.toque('[data-aba="estoque"]'); A.doesNotMatch(await a.p.innerText('#dBody'), /Combo do jogo/); await a.toque('#eCont'); A.doesNotMatch(await a.p.innerText('#eForm'), /Combo do jogo/); await a.toque('#dVolta');
  await a.abre('Lia'); await a.lanca('Combo do jogo', 3); A.deepEqual(await est(a, 'Original', 'Coxinha'), [3, 0]); await a.p.fill('#pBusca', 'Combo do jogo'); A.equal(await a.p.locator('#pRes .fim').count(), 1);
}, { desde: 34 });
caso('estoque', 'combo: custo e lucro somam os itens; combo sem item é recusado', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.toque('#bPrecos'); await a.toque('#pNovo'); await a.p.fill('#nNome', 'Vazio'); await a.p.selectOption('#nCat', 'lanche'); await a.p.check('#nCombo'); await a.toque('#nOk');
  A.equal(await a.ve(() => produtos.some(p => p.nome === 'Vazio')), false); await a.toque('#nX'); await a.toque('#pVolta'); await fazCombo(a, 'Dupla', '30', [['Original', 1], ['Coxinha', 2]]);
  A.equal(await a.ve(() => custoDe(produtos.find(p => p.nome === 'Dupla'))), null); await a.ve(() => { produtos.find(p => p.nome === 'Original').custo = 9; produtos.find(p => p.nome === 'Coxinha').custo = 3; });
  A.equal(await a.ve(() => custoDe(produtos.find(p => p.nome === 'Dupla'))), 15);
}, { desde: 34 });
caso('banco', 'combo chega no outro aparelho, no backup e no dia arquivado com o estoque certo', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await conta0(a, { Original: 10, Coxinha: 5 }); await fazCombo(a, 'Dupla', '30', [['Original', 2], ['Coxinha', 1]]); await a.abre('Téo'); await a.lanca('Dupla', 2); await a.fechar(); await a.paga('pix'); await a.sinc();
  const b = await novo(); await b.sinc(); A.deepEqual(await est(b, 'Original', 'Coxinha'), [6, 3]); await b.abre('Lia'); await b.lanca('Dupla'); await b.sinc(); await a.sinc(); A.deepEqual(await est(a, 'Original', 'Coxinha'), [4, 2]); A.deepEqual(await a.ve(foto), await b.ve(foto));
  const c = await novo({ solto: true }); await restaura(c, await copia(a)); A.deepEqual(await est(c, 'Original', 'Coxinha'), [4, 2]);
  await b.ve(() => { const c = contas.find(c => c.nome === 'Lia'); abrir(c.id); abriuT = 0; pagar(c, 'pix'); }); await b.sinc(); await a.sinc();
  await dias(a, 45); await a.sinc(); await a.ve(() => arquiva(true)); A.equal(await a.ve(() => contas.length), 0); A.deepEqual(await est(a, 'Original', 'Coxinha'), [4, 2]);
}, { ...online, desde: 34 });
caso('estoque', 'dois combos abertos para mudar: cada Salvar grava só no seu', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await fazCombo(a, 'Um', '30', [['Original', 1], ['Coxinha', 1]]); await fazCombo(a, 'Dois', '30', [['Coca-Cola', 1], ['Coxinha', 1]]);
  const ve = () => a.ve(() => ['Um', 'Dois'].map(n => comboTxt(produtos.find(p => p.nome === n).combo)));
  await a.toque('#bDono'); await a.toque('[data-aba="produtos"]'); await a.toque('[data-cbe]'); await a.toque('[data-cbe]'); const cx = a.p.locator('[data-cbx]'); A.equal(await cx.count(), 2);
  await cx.nth(0).locator('input').first().fill('3'); await cx.nth(1).locator('input').first().fill('5'); await cx.nth(0).locator('.cbok').click(); A.deepEqual(await ve(), ['3 Original + 1 Coxinha', '1 Coca-Cola + 1 Coxinha']);
  await a.toque('.cbok'); A.deepEqual(await ve(), ['3 Original + 1 Coxinha', '5 Coca-Cola + 1 Coxinha']);
}, { desde: 34 });
caso('estoque', 'combo com 100 ou mais do mesmo produto avisa em vez de salvar vazio', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await fazCombo(a, 'Um', '30', [['Original', 1], ['Coxinha', 1]]); await a.toque('#bDono'); await a.toque('[data-aba="produtos"]'); await a.toque('[data-cbe]');
  const l = a.p.locator('[data-cbx] .cbl'); await l.nth(1).locator('select').selectOption({ label: 'Original' }); for (const i of [0, 1]) await l.nth(i).locator('input').fill('60'); await a.toque('.cbok');
  A.match(await a.p.textContent('#toast'), /no máximo 99/); A.equal(await a.ve(() => comboTxt(produtos.find(p => p.nome === 'Um').combo)), '1 Original + 1 Coxinha');
}, { desde: 34 });
caso('estoque', 'combo mudado: lucro e previsão de compra usam o que saiu em cada venda', async ({ novo, saida }) => {
  const a = await novo(); await a.precos(P); await a.ve(() => { produtos.find(p => p.nome === 'Original').custo = 9; produtos.find(p => p.nome === 'Coxinha').custo = 3; }); await fazCombo(a, 'Dupla', '40', [['Original', 2], ['Coxinha', 1]]);
  for (let i = 0; i < 5; i++) { await a.abre('C' + i); await a.lanca('Dupla'); await a.fechar(); await a.paga('pix'); if (i < 4) await dias(a, 1); }
  await a.ve(() => { const p = produtos.find(p => p.nome === 'Dupla'); p.combo = [[produtos.find(p => p.nome === 'Coxinha').id, 10]]; salvar(); });
  A.equal(await a.ve(() => custoVend('Dupla', 5, '2027-01-01', '2027-01-31')), 105); await a.toque('#bDono'); await a.toque('#pnRel'); A.match((await a.p.innerText('#dBody')).replace(/\s+/g, ' '), /Custo R\$ 105,00 Lucro R\$ 95,00/);
  const arq = path.join(saida, 'combo-inventado.txt'); require('fs').writeFileSync(arq, await copia(a)); const roda = f => JSON.parse(execFileSync(process.execPath, [path.join(__dirname, '../ferramentas', f), arq], { encoding: 'utf8' }));
  A.equal(roda('relatorio.js').produtos.find(p => p.nome === 'Dupla').lucro_estimado, 95);
  const s = roda('previsao.js').sem_contagem, q = n => s.find(x => x.nome === n).previsto; A.ok(q('Original') > q('Coxinha') * 1.5, JSON.stringify(s)); // saíram 2 Original para cada Coxinha
}, { desde: 34 });
caso('geral', 'backup enviado e depois teve venda: o lembrete volta', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.ve(() => { navigator.canShare = () => true; navigator.share = async () => {}; }); await a.abre('Téo'); await a.lanca('Original'); await a.toque('#bVolta'); await a.passa(500);
  const manda = async () => { await a.toque('#bResumo'); await a.toque('#rBk'); await a.p.waitForFunction(() => /enviado/.test(document.querySelector('#rBkAv').textContent), null, { polling: 50 }); }, ve = () => a.p.innerText('#rBkAv');
  await manda(); await a.passa(6e4); await a.toque('.gok'); await a.passa(500); A.match(await ve(), /Teve movimento depois do backup das 21:0/); // gaveta guardada também conta
  await a.toque('#rBk'); await a.p.waitForFunction(() => /enviado/.test(document.querySelector('#rBkAv').textContent), null, { polling: 50 }); await a.toque('#rVolta'); await a.passa(6e4);
  await a.toque('#folha .linha'); await a.passa(500); await a.lanca('Coxinha'); await a.toque('#bVolta'); await a.passa(500); await a.toque('#bResumo'); A.match(await ve(), /Teve movimento depois/);
}, { desde: 34 });
caso('banco', 'celular do fiado digitado não some quando chega item do outro aparelho', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc(); await a.abre('Rui'); await a.lanca('Original'); await a.sinc(); const b = await novo(); await b.sinc();
  await a.fechar(); await a.toque('#fechar [data-f="dev"]'); await a.passa(800); await a.p.fill('#fTel', '21988887777'); await a.ve(() => document.activeElement.blur());
  await b.toque('#folha .linha'); await b.passa(500); await b.lanca('Coxinha'); await b.sinc(); await a.sinc(); A.match(await a.p.innerText('#fechar'), /25,50/); A.equal(await a.p.inputValue('#fTel'), '21988887777');
}, { ...online, desde: 34 });
caso('links', '"Enviar preços" leva o combo com item sem preço ou com outro código', async ({ novo }) => {
  const a = await novo({ solto: true }); await a.precos({ Original: 18 }); await a.ve(() => { produtos.push({ id: 'caldo1', nome: 'Caldo', preco: 0, cat: 'lanche', e: '' }); salvar(); }); await fazCombo(a, 'Noite', '40', [['Original', 2], ['Caldo', 1]]);
  const l = await a.ve(() => linkPrecos()), h = l.slice(l.indexOf('#')), ve = x => x.ve(() => comboTxt(produtos.find(p => p.nome === 'Noite').combo));
  const b = await novo({ solto: true, hash: h }); await b.passa(400); A.equal(await ve(b), '2 Original + 1 Caldo'); A.equal(await b.ve(() => produtos.filter(p => p.nome === 'Caldo').length), 1);
  const c = await novo({ solto: true }); await c.ve(() => { produtos.push({ id: 'outro', nome: 'Caldo', preco: 0, cat: 'lanche', e: '' }); salvar(); }); await c.ve(h => { location.hash = h; }, h); await c.p.waitForFunction(() => produtos.some(p => p.nome === 'Noite'), null, { polling: 50 });
  A.equal(await ve(c), '2 Original + 1 Caldo'); A.equal(await c.ve(() => produtos.find(p => p.nome === 'Noite').combo[1][0]), 'outro');
}, { desde: 34 });
for (const [nome, tela] of [['deitado', { width: 1280, height: 800 }], ['deitado com barra', { width: 1280, height: 640 }], ['em pé', { width: 800, height: 1280 }], ['celular', { width: 390, height: 800 }]])
  caso('tablet', `${nome}: Salvar do produto novo sempre à vista e "acabou" sem encostar no contador do lado`, async ({ novo }) => {
    const a = await novo({ tela }); await a.precos(P); await a.toque('#bPrecos'); await a.toque('#pNovo');
    const vista = () => a.ve(() => { const b = document.querySelector('#nOk').getBoundingClientRect(), f = document.querySelector('#pForm').getBoundingClientRect(), e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return b.bottom <= f.bottom + 1 && b.top >= f.top && !!e && e.id === 'nOk'; });
    A.ok(await vista(), 'produto simples'); await a.p.check('#nCombo'); A.ok(await vista(), 'combo'); await a.toque('#nX'); await a.toque('#pVolta');
    await conta0(a, { Heineken: 0, Amstel: 0 }); await a.abre('Téo'); const top = await a.ve(() => topIds.map(i => produtos.find(p => p.id === i).nome)); for (const n of top.slice(0, 3)) await a.lanca(n, 2);
    const bate = await a.ve(() => { const r = q => [...document.querySelectorAll('#sBody .prods ' + q)].map(e => e.getBoundingClientRect()); return r('.fim').length && r('.fim').some(x => r('.q').some(y => x.left < y.right + 3 && y.left < x.right + 3 && x.top < y.bottom && y.top < x.bottom)); });
    A.equal(bate, false);
  }, { desde: 34 });

/* ===== tablet ===== */
for (const [nome, tela] of [['deitado', { width: 1280, height: 800 }], ['deitado com barra', { width: 1280, height: 640 }], ['em pé', { width: 800, height: 1280 }], ['celular', { width: 390, height: 800 }]])
  caso('tablet', `${nome} (${tela.width}x${tela.height}): cabe na tela e dá para acertar o dedo`, async ({ novo, saida }) => {
    const a = await novo({ tela }); await a.precos(P); const id = tela.width + 'x' + tela.height;
    const confere = async onde => {
      await a.passa(1500); await a.p.screenshot({ path: path.join(saida, `${id}-${onde}.png`) });
      const r = await a.ve(() => ({ larga: document.documentElement.scrollWidth - innerWidth,
        ruins: [...document.querySelectorAll('.novo,.prod,.cat,.linha,.fp,#bVolta,#bFechar,.menos')].filter(e => e.offsetParent).map(e => { const b = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 25), w: Math.round(b.width), h: Math.round(b.height), min: e.matches('.menos') ? 32 : 44, sai: b.left < -1 || b.right > innerWidth + 1 }; }).filter(b => b.sai || b.h < b.min || b.w < 44) })); // botão do dia a dia: 44 px; "tirar 1" é secundário: 32 px
      A.ok(r.larga <= 0, `${onde}: a tela rola ${r.larga}px para o lado`); A.deepEqual(r.ruins, [], `${onde}: botão pequeno ou fora da tela`);
    };
    for (const n of ['Seu Antônio', 'Maria da Conceição de Oliveira Santos']) { await a.abre(n); await a.lanca('Original', 2); await a.lanca('Coxinha'); await a.toque('#bVolta'); await a.passa(500); }
    await confere('inicio'); await a.toque('#folha .linha'); await a.passa(500); await confere('conta'); await a.fechar(); await confere('pagamento');
    // o botão de cada forma de pagamento tem de estar alcançável
    for (const f of ['debito', 'credito', 'pix', 'dinheiro']) { await a.p.locator(`#fechar [data-f="${f}"]`).scrollIntoViewIfNeeded(); await a.p.locator(`#fechar [data-f="${f}"]`).click({ trial: true }); }
    await a.toque('#bVolta'); await a.toque('#bVolta'); await a.toque('#bResumo'); await confere('fechar-dia');
  });

/* ===== revisão de 24/12/2026 (v33) ===== */
caso('banco', 'aparelho que trabalhou sem ligar no banco junta as contas sozinho, sem perguntar', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.sinc();
  await a.ve(() => { sync = { ligado: false, desde: 0, base: {} }; }); a.rede = false; // como um tablet novo que abriu com o banco fora do ar
  await a.abre('Ana'); await a.lanca('Original', 2); await a.toque('#bVolta'); await a.abre('Beto'); await a.lanca('Coxinha'); await a.toque('#bVolta');
  a.rede = true; a.responde = false; const antes = a.avisos.length; // se aparecesse pergunta, o Voltar do Android responderia "Cancelar"
  await a.ve(() => ligar(chave(), true)); await a.p.waitForFunction(() => sync.ligado && !rodando, null, { polling: 50 }); await a.sinc();
  A.equal(a.avisos.length, antes, 'apareceu pergunta: ' + a.avisos.slice(antes).join(' / '));
  A.deepEqual((await a.ve(() => contas.map(c => c.nome + ':' + c.itens.length))).sort(), ['Ana:2', 'Beto:1']);
  const b = await novo(); await b.sinc(); A.equal((await b.conta('Ana')).itens.length, 2); A.equal((await b.conta('Beto')).itens.length, 1);
}, { ...online, desde: 33 });
caso('caixa', 'gaveta fecha por Dias mesmo depois de o Fechar dia ter sido aberto', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Um'); await a.lanca('Coca-Cola', 5); await a.fechar(); await a.paga('dinheiro');
  await a.toque('#bResumo'); await a.toque('#rDias'); await a.toque('#dBody [data-dia]');
  await a.p.fill('#dBody [data-g="troco"]', '100'); await a.p.fill('#dBody [data-g="cont"]', '150');
  A.match(await a.p.innerText('#dBody .gres'), /Deveria ter R\$\s150,00/); await a.toque('#dBody .gok');
  const cx = await a.ve(() => (fechDe(hoje()) || {}).cx); A.equal(cx && cx.cont, 150); A.equal(cx.troco, 100);
}, { desde: 33 });
caso('caixa', 'gaveta guardada deixa de "bater" se entra mais dinheiro depois', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Um'); await a.lanca('Coca-Cola', 5); await a.fechar(); await a.paga('dinheiro');
  await a.toque('#bResumo'); await a.p.fill('#rBody [data-g="troco"]', '100'); await a.p.fill('#rBody [data-g="cont"]', '150'); await a.toque('#rBody .gok'); await a.toque('#rVolta');
  await a.abre('Dois'); await a.lanca('Coca-Cola', 2); await a.fechar(); await a.paga('dinheiro'); await a.toque('#bResumo');
  const zap = decodeURIComponent(await a.p.getAttribute('#rZap', 'href')).replace(/\s/g, ' ');
  A.match(zap, /Deveria ter: R\$ 170,00/); A.match(zap, /Contado: R\$ 150,00 \(faltou R\$ 20,00\)/);
  await a.toque('#rDias'); A.match((await a.p.innerText('#dBody .dd')).replace(/\s/g, ' '), /gaveta: faltou R\$ 20,00/);
}, { desde: 33 });
caso('caixa', 'aviso do Reabrir diz só o que sai do caixa quando uma parte foi paga antes', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Rita'); await a.lanca('Coca-Cola', 10); await a.fechar();
  await parte(a, '40', 'pix'); await a.toque('#fechar [data-x="volta"]'); await a.paga('dinheiro');
  await a.toque('#folha .linha.pago'); await a.passa(500); await a.toque('#bFechar');
  const t = a.avisos[a.avisos.length - 1].replace(/\s/g, ' '); A.match(t, /O pagamento de R\$ 60,00 sai do caixa/); A.match(t, /A parte de R\$ 40,00 paga antes continua/);
  const d = await a.dia(); A.equal(d.pix, 40); A.equal(d.din, 0);
}, { desde: 33 });
caso('caixa', 'funcionário que ficou devendo continua em "Quem me deve"', async ({ novo }) => {
  const a = await novo(); await a.precos(P);
  for (const [n, q] of [['Michel', 5], ['Zeca', 3]]) { await a.abre(n); await a.lanca('Coca-Cola', q); await a.fechar(); await a.fiado(); }
  await a.toque('#bDono'); await a.toque('[data-aba="func"]'); await a.p.fill('#fuN', 'Michel'); await a.toque('#fuOk');
  await a.toque('[data-aba="clientes"]'); A.match((await a.p.innerText('#dBody')).replace(/\s/g, ' '), /QUEM ME DEVE · R\$ 80,00/i);
}, { desde: 33 });
caso('geral', 'a versão do app aparece no Fechar dia', async ({ novo }) => {
  const a = await novo(); await a.toque('#bResumo'); const v = await a.ve(() => VERSAO); A.ok(v >= 33); A.equal(await a.p.innerText('#rVer'), 'App versão ' + v);
}, { desde: 33 });
caso('banco', 'relógio adiantado no outro aparelho: o pagamento depois da reabertura não some', async ({ novo }) => {
  const [a, b] = await dupla(novo); await mesa(a, b, 'Xis'); await entra(a); await a.paga('dinheiro'); await a.sinc(); await b.sinc();
  await b.ve(() => { const real = Date.now; Date.now = () => real() + 600e3; }); // tablet B 10 minutos adiantado
  await b.toque('#folha .linha.pago'); await b.passa(500); await b.toque('#bFechar'); await b.sinc(); await a.sinc(); A.equal((await a.conta('Xis')).status, 'aberta');
  await a.passa(120e3); await b.passa(120e3); b.rede = false;
  await a.toque('#folha .linha'); await a.passa(500); await a.fechar(); await a.paga('pix'); await a.sinc();
  await b.ve(() => { const c = contas.find(c => c.nome === 'Xis'), agora = Date.now(); c.extra = [...(c.extra || []), { v: 5, f: 'debito', dia: hoje(), t: agora, pt: 1 }]; evento(c, { t: agora, k: 'pagou', f: 'debito', v: 5, pt: 1 }); salvar(); });
  await b.passa(3000); b.rede = true; await b.sinc(); await a.sinc(); await b.sinc(); await a.sinc();
  for (const x of [a, b]) A.equal((await x.conta('Xis')).status, 'paga');
}, { ...online, desde: 33 });
caso('tablet', 'busca de produto mostra o resultado sem rolar, e Dividir por itens mantém os botões de pagar à vista', async ({ novo }) => {
  const a = await novo({ tela: { width: 1280, height: 800 } }); await a.precos(P); await a.abre('Busca'); await a.lanca('Original'); await a.p.fill('#pBusca', 'co');
  const vis = s => a.ve(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, s);
  A.equal(await vis('#pRes [data-p]'), true, 'resultado da busca fora da tela');
  await a.p.fill('#pBusca', ''); await a.lanca('Coca-Cola', 30); await a.fechar(); await a.toque('#fechar [data-x="parte"]'); await a.toque('#fechar [data-x="its"]');
  A.equal(await vis('#fechar [data-f="pix"]'), true, 'botão Pix fora da tela com 31 itens');
}, { desde: 33 });

module.exports = casos;
