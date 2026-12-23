// Cada caso é uma situação real do balcão. "desde" = versão (sw.js) a partir da qual o comportamento existe.
const A = require('assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const casos = []; const caso = (grupo, nome, f, o = {}) => casos.push({ grupo, nome, f, ...o });
const online = { banco: true };
const P = { Original: 18, 'Coca-Cola': 10, Coxinha: 7.5 };
const links = (tipo, dados, app) => execFileSync(process.execPath, [path.join(__dirname, '../ferramentas/links.js'), tipo, '-'], { input: JSON.stringify(dados), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();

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
  await a.abre(mau); await a.lanca('Coxinha'); await a.fechar(); await a.toque('#fechar [data-f="dev"]'); await a.passa(500);
  await a.toque('#sepDev'); await a.toque('#bResumo'); await a.toque('#rDias'); await a.toque('#dBody [data-dia]'); await a.toque('[data-aba="clientes"]'); await a.toque('#dBody [data-ck]');
  A.equal(await a.ve(() => window.furou), undefined);
});
caso('geral', 'backup restaurado em outro aparelho fica igual', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Bia'); await a.lanca('Original', 2); await a.fechar(); await a.paga('pix');
  const [d] = await Promise.all([a.p.waitForEvent('download'), a.ve(() => { delete Navigator.prototype.canShare; enviarBackup(); })]);
  const arq = await d.path(), b = await novo(); await b.toque('#bDono'); await b.toque('[data-aba="produtos"]');
  await b.p.setInputFiles('#dArq', arq); await b.p.waitForFunction(() => contas.length === 1, null, { polling: 50 });
  A.deepEqual(await b.dia(), await a.dia()); A.equal((await b.dia()).pix, 36);
});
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
  const a = await novo(); await a.precos(P); await a.abre('Caio'); await a.lanca('Original'); await a.fechar(); await a.toque('#fechar [data-f="dev"]');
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
  await a.toque('[data-x="volta"]'); await a.toque('#fechar [data-f="dev"]'); await a.passa(500); await a.toque('#bResumo');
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
caso('links', 'cardápio do cliente sai do link de preços, sem levar ao app', async ({ novo }) => {
  const a = await novo(); await a.precos(P); await a.abre('Cliente Teste'); await a.lanca('Original'); await a.toque('#bVolta'); await a.passa(500);
  const link = await a.ve(() => { cats.push({ id: 'caldos', e: '🍲', nome: 'Caldos' }); produtos.push({ id: 'x1', e: '', nome: '<b>Caldo verde</b>', preco: 12, cat: 'caldos' }, { id: 'x2', e: '', nome: 'Estimado', preco: 9, est: true, cat: 'caldos' }); return linkPrecos(); });
  const sai = fs.mkdtempSync(path.join(os.tmpdir(), 'cardapio-'));
  try {
    const diz = execFileSync(process.execPath, [path.join(__dirname, '../ferramentas/cardapio.js'), '-', '--sai', sai], { input: link, encoding: 'utf8' });
    const h = fs.readFileSync(path.join(sai, 'index.html'), 'utf8');
    for (const t of ['Original', 'R$ 18,00', 'R$ 7,50', 'Caldos', '&#60;b&#62;Caldo verde']) A.ok(h.includes(t), 'falta ' + t);
    A.equal(h.match(/<li>/g).length, 4); A.match(diz, /Estimado \(preço a conferir\)/);
    A.doesNotMatch(h, /Cliente Teste|Estimado|<b>Caldo|controle-bar|supabase|github|\{\{/i);
    for (const [, f] of h.matchAll(/<img src="([^"]+)"/g)) A.ok(fs.existsSync(path.join(sai, f)), 'sem ' + f);
  } finally { fs.rmSync(sai, { recursive: true, force: true }); }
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

module.exports = casos;
