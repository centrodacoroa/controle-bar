// Banco de mentira para os testes. Dois jeitos, com a mesma função rpc():
//  - postgres: liga um Postgres temporário nesta máquina e roda o banco/banco.sql de verdade
//  - memoria:  imita o bar_sync em JavaScript (quando não há Postgres)
// Nenhum dos dois encosta no banco do bar.
const fs = require('fs'), os = require('os'), path = require('path');
const { execFile, execFileSync } = require('child_process');
const CHAVE = 'aberto-centro-da-coroa';

function memoria() {
  const docs = new Map(); let rev = 0;
  const poe = (k, v, del) => docs.set(k, { k, v, del, rev: ++rev });
  const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
  const igual = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
  return {
    tipo: 'memoria',
    async rpc({ p_chave, p_desde, p_ops }) {
      if (p_chave !== CHAVE) return { erro: 'chave' };
      if (!Array.isArray(p_ops) || p_ops.length > 300) return { erro: 'tamanho' };
      for (const o of p_ops) {
        if (!/^[pkcihm]:[A-Za-z0-9:_-]{1,120}$/.test(o.k || '')) continue;
        const t = docs.get(o.k);
        if (o.d) {
          const viva = o.k.startsWith('c:') && [...docs.values()].some(d => !d.del && d.k.startsWith('i:' + o.k.slice(2) + ':'));
          if (viva) { if (t) poe(o.k, t.v, t.del); } else if (t && !t.del) poe(o.k, t.v, true);
        } else if (o.v && typeof o.v === 'object' && !Array.isArray(o.v)) {
          if (!t || t.del || !igual(t.v, o.v)) poe(o.k, o.v, false);
          if (o.k.startsWith('i:')) { const c = docs.get('c:' + o.k.split(':')[1]); if (c && c.del) poe(c.k, c.v, false); }
        }
      }
      const l = [...docs.values()].filter(d => d.rev > (p_desde || 0)).sort((a, b) => a.rev - b.rev).slice(0, 1000);
      return { docs: l.map(d => ({ k: d.k, v: d.del ? null : d.v, d: d.del, r: d.rev })), mais: l.length === 1000 };
    },
    async fecha() {},
  };
}

function pastaPostgres() {
  const base = '/usr/lib/postgresql';
  if (!fs.existsSync(base)) return null;
  const v = fs.readdirSync(base).sort((a, b) => b - a).find(x => fs.existsSync(`${base}/${x}/bin/initdb`));
  return v ? `${base}/${v}/bin` : null;
}

async function postgres(sqlFile) {
  const bin = pastaPostgres(); if (!bin) return null;
  const raiz = process.getuid && process.getuid() === 0; // o Postgres não roda como root
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bar-pg-'));
  if (raiz) execFileSync('chown', ['postgres', dir]);
  const roda = (cmd, args, opt = {}) => raiz ? ['runuser', ['-u', 'postgres', '--', cmd, ...args], opt] : [cmd, args, opt];
  const ja = (cmd, args, opt = {}) => execFileSync(...roda(cmd, args, { cwd: dir, stdio: ['pipe', 'pipe', 'pipe'], ...opt }));
  const dados = path.join(dir, 'dados');
  const psql = ['-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-h', dir, '-U', 'postgres', '-d', 'postgres'];
  const fecha = async () => {
    try { ja(`${bin}/pg_ctl`, ['-D', dados, '-m', 'immediate', '-w', 'stop'], { stdio: 'ignore' }); } catch (e) {}
    fs.rmSync(dir, { recursive: true, force: true });
  };
  try {
    ja(`${bin}/initdb`, ['-D', dados, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8']);
    ja(`${bin}/pg_ctl`, ['-D', dados, '-w', '-l', path.join(dir, 'log'), '-o', `-k ${dir} -c listen_addresses='' -c fsync=off`, 'start'], { stdio: 'ignore' });
    ja(`${bin}/psql`, psql, { input: 'create role anon; create role authenticated;\n' + fs.readFileSync(sqlFile, 'utf8')
      + `\ninsert into bar.bares(nome,hash,aberto) values ('centro-da-coroa', sha256('so-teste'::bytea), true);` });
  } catch (e) { await fecha(); throw Error('Postgres de teste não subiu: ' + (e.stderr || e.message)); }
  const consulta = sql => new Promise((ok, erro) => {
    const p = execFile(...roda(`${bin}/psql`, psql, { cwd: dir, maxBuffer: 64e6 }), (e, out, err) => e ? erro(Error(err || e.message)) : ok(out.trim()));
    p.stdin.end(sql);
  });
  const txt = s => "'" + String(s).replace(/'/g, "''") + "'";
  return {
    tipo: 'postgres', consulta, fecha,
    // entra como "anon", igual ao app: se a permissão estiver errada no banco.sql, o teste quebra
    async rpc({ p_chave, p_desde, p_ops }) {
      return JSON.parse(await consulta(`set standard_conforming_strings=on; set role anon; select public.bar_sync(${txt(p_chave)}, ${Math.trunc(p_desde)}, ${txt(JSON.stringify(p_ops))}::jsonb);`));
    },
  };
}

module.exports = { memoria, postgres, pastaPostgres, CHAVE };
