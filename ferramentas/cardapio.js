#!/usr/bin/env node
// Monta a página do cardápio que o cliente abre pelo QR code da mesa.
//   node ferramentas/cardapio.js <link.txt ou -> --sai <pasta> [--promos promos.json] [--previa]
//        link   = o que o app manda em "Preços" → "Enviar preços" (só tem produto e preço, nada de cliente)
//        promos = [{"nome":"Coxinha + refrigerante","preco":15}]   só promoção aprovada pelo responsável
//        previa = aceita produto sem preço e põe um aviso no topo; não é para o cliente
// O app é só do balcão: o cardápio é publicado em outro lugar, nunca neste site, e a página pronta não pode citar o app, o repositório nem o banco.
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..');
const para = m => { console.error('Erro: ' + m); process.exit(1); };
const arg = process.argv.slice(2);
const opc = n => { const i = arg.indexOf(n); return i < 0 ? null : arg.splice(i, 2)[1] || para('falta o valor de ' + n); };
const tem = n => { const i = arg.indexOf(n); return i >= 0 && !!arg.splice(i, 1); };
const sai = opc('--sai'), arqPromos = opc('--promos'), previa = tem('--previa');
if (arg.length !== 1 || !sai) para('uso: cardapio.js <link.txt ou -> --sai <pasta> [--promos promos.json] [--previa]');
if (!path.relative(raiz, path.resolve(sai)).startsWith('..')) para('grave fora do repositório: o que entra aqui é publicado junto com o app');

const m = fs.readFileSync(arg[0] === '-' ? 0 : arg[0], 'utf8').match(/precos=([A-Za-z0-9_-]+)/);
if (!m) para('não achei o link de preços. No app: Preços → Enviar preços');
let d; try { d = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8')); } catch (e) { para('o link veio cortado: peça para enviar de novo'); }
if (!d || !Array.isArray(d.p)) para('o link não tem produtos');

const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const doApp = (nome, fim) => { const t = html.match(new RegExp(`const ${nome}=([\\s\\S]*?${fim});`)); return t ? new Function('return ' + t[1])() : para(`não achei ${nome} no index.html`); };
const normal = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const FOTOS = new Map(Object.entries(doApp('FOTOS', '\\}')).map(([n, f]) => [normal(n), f]));
const cats = [...doApp('CATS2', '\\]\\]'), ...(Array.isArray(d.c) ? d.c : [])].map(([id, , nome]) => ({ id, nome, itens: [] }));
const outros = { id: '', nome: 'Outros', itens: [] };

const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const brl = v => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u00a0/g, ' ');
const valor = v => typeof v === 'number' && isFinite(v) && v > 0;
const fora = [];
for (const [, preco, est, nome, cat] of d.p) {
  if (typeof nome !== 'string' || !nome.trim()) para('produto sem nome no link');
  if (!previa && (!valor(preco) || est)) { fora.push(nome + (est ? ' (preço a conferir)' : ' (sem preço)')); continue; }
  (cats.find(c => c.id === cat) || outros).itens.push({ nome: nome.trim(), preco, foto: FOTOS.get(normal(nome)) });
}
const cheias = [...cats, outros].filter(c => c.itens.length);
if (!cheias.length) para('nenhum produto com preço');
const promos = arqPromos ? JSON.parse(fs.readFileSync(arqPromos, 'utf8')) : [];
if (!Array.isArray(promos) || promos.some(p => !p.nome || !valor(p.preco))) para('toda promoção precisa de nome e preço');

const item = p => `<li>${p.foto ? `<img src="${esc(p.foto)}" width="300" height="300" loading="lazy" alt="">` : `<i aria-hidden="true">${esc(p.nome[0].toUpperCase())}</i>`}<span>${esc(p.nome)}</span><b>${valor(p.preco) ? brl(p.preco) : 'R$ –'}</b></li>`;
const secao = (id, nome, linhas, classe) => `<section id="${id}"${classe ? ` class="${classe}"` : ''}><h2>${esc(nome)}</h2><ul>\n${linhas.join('\n')}\n</ul></section>`;
const blocos = cheias.map((c, i) => ({ id: 'parte-' + (i + 1), nome: c.nome, linhas: c.itens.map(item) }));
if (promos.length) blocos.unshift({ id: 'promocoes', nome: 'Promoções', classe: 'promo', linhas: promos.map(p => `<li><span>${esc(p.nome)}</span><b>${brl(p.preco)}</b></li>`) });
const partes = {
  previa: previa ? '<p class="previa">Prévia: os preços ainda não foram preenchidos.</p>' : '',
  menu: blocos.map(b => `<a href="#${b.id}">${esc(b.nome)}</a>`).join(''),
  secoes: blocos.map(b => secao(b.id, b.nome, b.linhas, b.classe)).join('\n'),
  data: new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
};
const pagina = fs.readFileSync(path.join(__dirname, 'cardapio/modelo.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => partes[k]);
const vaza = pagina.match(/controle-bar|supabase|github|bar_sync|centro-da-coroa/i);
if (vaza) para(`a página cita "${vaza[0]}": o cliente não pode chegar ao app por ela`);

const fotos = [...new Set(cheias.flatMap(c => c.itens.map(p => p.foto)).filter(Boolean))];
fs.rmSync(path.join(sai, 'fotos'), { recursive: true, force: true });
fs.mkdirSync(path.join(sai, 'fotos'), { recursive: true });
for (const f of ['logo.png', ...fotos]) fs.copyFileSync(path.join(raiz, f), path.join(sai, f));
fs.writeFileSync(path.join(sai, 'index.html'), pagina);
console.log(`${cheias.reduce((s, c) => s + c.itens.length, 0)} produtos em ${cheias.length} categorias, ${promos.length} promoções, ${fotos.length} fotos → ${sai}`);
if (fora.length) console.log('Ficaram de fora:\n  ' + fora.join('\n  '));
