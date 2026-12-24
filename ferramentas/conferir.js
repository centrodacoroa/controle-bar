#!/usr/bin/env node
// Confere o que costuma dar errado na publicação, sem abrir o navegador.   node ferramentas/conferir.js
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const raiz = path.join(__dirname, '..'), le = f => fs.readFileSync(path.join(raiz, f), 'utf8');
const git = (...a) => { try { return execFileSync('git', ['-C', raiz, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64e6 }); } catch (e) { return null; } };
let ruim = 0; const diz = (ok, t, d) => { if (!ok) ruim++; console.log((ok ? '✓ ' : '✗ ') + t + (!ok && d ? '\n    ' + d : '')); };
const html = le('index.html'), sw = le('sw.js'), arqs = new Set([...sw.matchAll(/'([^']+\.(?:jpg|png|html|webmanifest))'/g)].map(m => m[1]));

const blocos = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]); let erro = blocos.length ? '' : 'nenhum <script>';
for (const s of [...blocos, sw]) try { new Function(s); } catch (e) { erro = e.message; }
diz(!erro, 'o JavaScript não tem erro de escrita', erro);
let man = null; try { man = JSON.parse(le('manifest.webmanifest')); } catch (e) {} diz(!!man, 'manifest.webmanifest é válido');

const usadas = [...new Set([...html.matchAll(/fotos\/[a-z0-9-]+\.jpg/g)].map(m => m[0]))];
let l = usadas.filter(f => !fs.existsSync(path.join(raiz, f))); diz(!l.length, 'toda foto usada existe na pasta', l.join(', '));
l = usadas.filter(f => !arqs.has(f)); diz(!l.length, 'toda foto usada abre sem internet (está no sw.js)', l.join(', '));
l = [...arqs].filter(f => !fs.existsSync(path.join(raiz, f))); diz(!l.length, 'todo arquivo do sw.js existe (um só faltando impede o app de atualizar)', l.join(', '));

diz(/const PIN_ATIVO=false;/.test(html) && /'aberto-centro-da-coroa'/.test(html), 'acesso continua aberto, como foi decidido', 'PIN ou ligação automática mudou: só com pedido do responsável');
diz(!/service_role|sb_secret_/.test(html + sw + le('banco/banco.sql')), 'nenhuma chave secreta do banco no código');
const lista = git('ls-files', '-co', '--exclude-standard');
if (lista === null) diz(false, 'git disponível para conferir os arquivos');
else { l = lista.split('\n').filter(f => (/\.(json|csv|xlsx?)$/i.test(f) || /backup[^/]*\.txt$/i.test(f)) && !/^(package(-lock)?|\.claude\/settings)\.json$/.test(f)); diz(!l.length, 'nenhum arquivo de dados do bar no repositório (ele é público)', l.join(', ')); }

const base = git('merge-base', 'HEAD', 'origin/main');
if (!base) diz(false, 'comparação com a versão publicada', 'não achei origin/main: rode "git fetch origin main"');
else {
  const app = (git('diff', '--name-only', base.trim(), '--', 'index.html', 'sw.js', 'manifest.webmanifest', 'fotos', 'logo.png', 'icon-192.png', 'icon-512.png') || '').trim();
  const novas = (git('ls-files', '-o', '--exclude-standard', '--', 'fotos') || '').trim();
  const n = s => +((s || '').match(/controle-bar-v(\d+)/) || [])[1] || 0, pub = n(git('show', 'origin/main:sw.js')), aqui = n(sw);
  if (!app && !novas) diz(true, 'nada do app mudou em relação ao publicado (v' + pub + ')');
  else diz(aqui > pub, `número da versão subiu (publicada v${pub}, aqui v${aqui})`, 'suba o CACHE no sw.js, senão o tablet fica na versão velha');
}
{ const v = +((html.match(/const VERSAO=(\d+);/) || [])[1]) || 0, c = +((sw.match(/controle-bar-v(\d+)/) || [])[1]) || 0; diz(v === c, `versão mostrada na tela é a mesma do sw.js (v${c})`, `index.html diz ${v}: acerte o VERSAO`); }
console.log(ruim ? `\n${ruim} problema(s).` : '\nTudo certo.'); process.exit(ruim ? 1 : 0);
