const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');
const Rateio = require('../rateio.js');

const html = fs.readFileSync('index.html', 'utf8');
const memory = fs.readFileSync('RateioViagemPraiaGrandeNov_26.md', 'utf8');
const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const context = vm.createContext({ Rateio, window: { addEventListener() {} } });
vm.runInContext(`${script}\nglobalThis.data = { groups, expenses, categoriesSummary };`, context);
const { groups, expenses, categoriesSummary } = context.data;
const cents = value => Math.round(value * 100);
const parseNumber = text => Number(text.replace(/\*\*/g, '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));

test('lançamentos, pagadores e cotas correspondem à memória', () => {
  const rows = memory.split('\n').filter(line => /^\|\s*\d{2}\s*\|/.test(line));
  assert.equal(rows.length, 30);
  assert.equal(expenses.length, rows.length);
  rows.forEach((line, index) => {
    const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
    const expense = expenses[index];
    assert.deepEqual(
      [expense.n, expense.date, expense.category, expense.desc, expense.payer, cents(expense.value), expense.quotas],
      [Number(cells[0]), cells[1], cells[2], cells[3], cells[4], cents(parseNumber(cells[5])), parseNumber(cells[6])]
    );
    assert.deepEqual(Array.from(groups, group => expense.q[group.id]),
      cells.slice(7, 14).map(value => value === '—' ? 0 : parseNumber(value)));
  });
});

test('regras de exceção e categorias aplicam as cotas corretas', () => {
  for (const expense of expenses) {
    const half = ['Mercado', 'Combustível', 'Alimentação', 'Pedágio'].includes(expense.category);
    for (const group of groups) {
      let expected = ['lucGio', 'julEdu', 'monHel'].includes(group.id) ? 2 : 1;
      if (group.id === 'ananda' && (half || expense.n === 1)) expected = 0.5;
      if (expense.n === 1 && group.id === 'monHel') expected = 0;
      if (expense.n === 20 && ['ananda', 'ant'].includes(group.id)) expected = 0;
      assert.equal(expense.q[group.id], expected, `item ${expense.n}, ${group.id}`);
    }
    assert.equal(Object.values(expense.shares).reduce((sum, value) => sum + value, 0), cents(expense.value));
    for (const group of groups) if (!expense.q[group.id]) assert.equal(expense.shares[group.id], 0);
  }
});

test('totais, pagamentos, categorias e fechamentos batem com a memória', () => {
  assert.equal(expenses.reduce((sum, expense) => sum + cents(expense.value), 0), 333490);
  for (const category of categoriesSummary) {
    const row = memory.split('\n').find(line => line.startsWith(`| ${category.name}`));
    assert.ok(row, category.name);
    const cells = row.split('|').slice(1, -1).map(cell => cell.trim());
    assert.equal(cents(category.value), cents(parseNumber(cells[1])));
    assert.equal(Math.round(category.pct * 100), Math.round(parseNumber(cells[2].replace('%', '')) * 100));
  }
  const closing = memory.split('## ⚖️ Fechamento')[1].split('## 📅')[0];
  const future = memory.split('## 📅')[1];
  for (const group of groups) {
    const row = closing.split('\n').find(line => line.startsWith(`| **${group.name}**`));
    const columns = row.split('|').slice(1, -1).map(cell => cell.trim());
    assert.deepEqual([cents(group.dueM1), cents(group.paidM1), cents(group.balM1)],
      columns.slice(1, 4).map(value => cents(parseNumber(value))));
    const futureRow = future.split('\n').find(line => line.startsWith(`| **${group.name}**`));
    const futureColumns = futureRow.split('|').slice(1, -1).map(cell => cell.trim());
    assert.deepEqual([group.balM1, group.balM2, group.balM3, group.total3M].map(cents),
      futureColumns.slice(1, 5).map(value => cents(parseNumber(value))));
  }
  for (const field of ['balM1', 'balM2', 'balM3', 'total3M']) {
    assert.equal(groups.reduce((sum, group) => sum + cents(group[field]), 0), 0, field);
  }
});

test('maiores restos preservam centavos e não atribuem valores a isentos', () => {
  const sampleGroups = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const expense = { n: 1, value: 0.05, quotas: 2, q: { a: 1, b: 1, c: 0 } };
  assert.deepEqual(Rateio.allocateExpense(expense, sampleGroups), { a: 2, b: 3, c: 0 });
  assert.throws(() => Rateio.allocateExpense({ ...expense, quotas: 3 }, sampleGroups), /inválidos/);
  assert.throws(() => Rateio.calculateRateio(sampleGroups, [{ ...expense, payer: 'Desconhecido' }]), /Pagador desconhecido/);
});

test('total previsto inclui as duas parcelas restantes apenas dos itens parcelados', () => {
  assert.equal(Rateio.calculateTripTotalCents(expenses), 401198);
  assert.equal(Rateio.calculateTripTotalCents([
    { n: 1, value: 10.01 }, { n: 22, value: 2.03 }, { n: 20, value: 7.15 }
  ]), 4327);
});

test('avatares fornecidos estão disponíveis para todos os grupos', () => {
  assert.equal(groups.find(group => group.id === 'ant').avatar, 'antonieta.jpg');
  for (const group of groups) {
    assert.ok(fs.existsSync(`assets/avatars/${group.avatar}`), group.name);
  }
});

test('página e arquivos solicitam que mecanismos de busca não indexem o conteúdo', () => {
  assert.match(html, /<meta name="robots" content="noindex">/);
  const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const rule = config.headers.find(header => header.source === '/:path*');
  assert.ok(rule.headers.some(header => header.key === 'X-Robots-Tag' && header.value === 'noindex'));
});

test('build publica imagem Open Graph com URL absoluta e dimensões corretas', () => {
  const image = fs.readFileSync('assets/og-preview.png');
  assert.equal(image.readUInt32BE(16), 1200);
  assert.equal(image.readUInt32BE(20), 630);
  const env = {
    ...process.env,
    VERCEL: '1',
    VERCEL_URL: 'preview.example.com',
    VERCEL_PROJECT_PRODUCTION_URL: 'production.example.com'
  };
  for (const [vercelEnv, host] of [['production', 'production.example.com'], ['preview', 'preview.example.com']]) {
    const result = spawnSync(process.execPath, ['scripts/build.mjs'], {
      env: { ...env, VERCEL_ENV: vercelEnv }, encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr);
    const builtHtml = fs.readFileSync('dist/index.html', 'utf8');
    assert.ok(builtHtml.includes(`<meta property="og:image" content="https://${host}/assets/og-preview.png">`));
    assert.deepEqual(fs.readFileSync('dist/assets/og-preview.png'), image);
  }
  const result = spawnSync(process.execPath, ['scripts/build.mjs'], {
    env: { ...env, VERCEL_URL: '', VERCEL_PROJECT_PRODUCTION_URL: '' }, encoding: 'utf8'
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /VERCEL_URL/);
});
