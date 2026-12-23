#!/usr/bin/env node
// Gera o link que o app já sabe abrir. Nada muda no bar até a pessoa abrir o link e confirmar na tela.
//   node ferramentas/links.js entrada nota.json     {"total":340,"itens":[{"nome":"Original","q":24,"custo":240}]}
//        q = unidades (2 fardos de 24 = 48) · custo = valor total da linha, não o unitário · total = total da nota
//   node ferramentas/links.js precos precos.json    [{"nome":"Original","preco":18,"cat":"cerveja"}]
//        cat só para produto novo: id de categoria (veja CATS2 no index.html)
//   Use "-" no lugar do arquivo para ler da entrada padrão.
const fs = require('fs'), path = require('path');
const SITE = 'https://centrodacoroa.github.io/controle-bar/';
const para = m => { console.error('Erro: ' + m); process.exit(1); };
const [tipo, arq] = process.argv.slice(2);
if (!['entrada', 'precos'].includes(tipo) || !arq) para('uso: links.js entrada|precos <arquivo.json ou ->');
let d; try { d = JSON.parse(fs.readFileSync(arq === '-' ? 0 : arq, 'utf8')); } catch (e) { para('não é um JSON válido: ' + e.message); }
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const num = v => typeof v === 'number' && isFinite(v) && v > 0, nomeOk = n => typeof n === 'string' && n.trim() && n.trim().length <= 60;
const normal = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const repetido = l => { const v = new Set(); for (const x of l) { const n = normal(x.nome); if (v.has(n)) return x.nome; v.add(n); } };

if (tipo === 'entrada') {
  if (!d || !Array.isArray(d.itens) || !d.itens.length) para('faltam os itens');
  d.itens.forEach((x, i) => {
    if (!nomeOk(x.nome)) para(`item ${i + 1}: nome vazio ou com mais de 60 letras`);
    if (!Number.isInteger(x.q) || x.q <= 0) para(`${x.nome}: q tem de ser um número inteiro de unidades`);
    if (x.custo !== undefined && !num(x.custo)) para(`${x.nome}: custo inválido`);
  });
  if (d.total !== undefined) {
    if (d.itens.some(x => x.custo === undefined)) para('com total, todo item precisa de custo');
    const s = Math.round(d.itens.reduce((s, x) => s + x.custo, 0) * 100) / 100;
    if (Math.abs(s - d.total) > 0.01) para(`a soma dos itens (${s}) não bate com o total da nota (${d.total}). Releia a foto; frete ou desconto precisa ser dividido nos itens.`);
  }
  console.log(SITE + '#entrada=' + b64({ itens: d.itens.map(({ nome, q, custo }) => ({ nome: nome.trim(), q, ...(custo ? { custo: Math.round(custo * 100) / 100 } : {}) })) }));
} else {
  if (!Array.isArray(d) || !d.length) para('esperava uma lista de preços');
  const r = d.every(x => x && nomeOk(x.nome)) ? repetido(d) : null; if (r) para('produto repetido: ' + r);
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const cats = new Set([...(html.match(/const CATS2=\[([\s\S]*?)\]\];/) || para('não achei as categorias (CATS2) no index.html'))[1].matchAll(/\['([a-z]+)'/g)].map(m => m[1]));
  const p = d.map((x, i) => {
    if (!x || !nomeOk(x.nome)) para(`linha ${i + 1}: nome vazio ou com mais de 60 letras`);
    if (!num(x.preco) || x.preco >= 100000 || Math.abs(x.preco * 100 - Math.round(x.preco * 100)) > 1e-6) para(`${x.nome}: preço inválido (use número, ex.: 19.9)`);
    if (x.cat && !cats.has(x.cat)) para(`${x.nome}: categoria "${x.cat}" não existe. Existem: ${[...cats].join(', ')}`);
    // id próprio: o app acha o produto pelo nome; se não achar, cria com este id
    return ['ia' + Buffer.from(normal(x.nome)).toString('hex').slice(0, 58), x.preco, 0, x.nome.trim(), x.cat || ''];
  });
  if (new Set(p.map(x => x[0])).size !== p.length) para('dois produtos com nomes parecidos demais: abrevie um deles');
  console.log(SITE + '#precos=' + b64({ v: 2, p, c: [] }));
}
