// Abre um backup dentro do próprio app (sem rede), para os números saírem iguais aos da Área do dono.
const fs = require('fs'), path = require('path'), { navegador, aparelho } = require('../testes/bar');
function data(d) { if (d && (!/^\d{4}-\d\d-\d\d$/.test(d) || isNaN(new Date(d)))) throw Error('data no formato AAAA-MM-DD: ' + d); return d; }
async function comBackup(arq, f) {
  if (!arq) throw Error('faltou o arquivo de backup');
  let s; try { s = JSON.parse(fs.readFileSync(arq, 'utf8')); } catch (e) { throw Error('não consegui ler o backup: ' + e.message); }
  if (s.app !== 'controle-bar' || !Array.isArray(s.contas) || isNaN(new Date(s.gerado))) throw Error('este arquivo não é um backup do Controle de Bar');
  const nav = await navegador();
  try {
    const { app, versao, gerado, ...estado } = s;
    const a = await aparelho(nav, path.join(__dirname, '..'), null, { solto: true, hora: new Date(gerado), memoria: { bar_v2: JSON.stringify(estado) } });
    if (a.erros.length || await a.ve(() => !!localStorage.getItem('bar_quebrado'))) throw Error('o app não conseguiu abrir este backup: ' + a.erros.join(' | '));
    return await f(a, gerado);
  } finally { await nav.close(); }
}
module.exports = { comBackup, data };
