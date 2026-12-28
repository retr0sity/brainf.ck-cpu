// Runs programs in the real simulator, and in the copy of the processor that the website uses. Both must give the same output.
// Needs ActSim. Run with: node --test tests/actsim.test.js
const { test, after } = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const Machine = require('../docs/model.js');
const root = path.join(__dirname, '..'), folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-cpu-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
for (const file of ['CPU.act', 'IM.act']) fs.copyFileSync(path.join(root, file), path.join(folder, file));

function simulate(name, bench, commands) {
  fs.writeFileSync(path.join(folder, `${name}.act`), bench);
  const run = spawnSync('actsim', ['-Wlang_subst:off', `${name}.act`, 'test'], { cwd: folder, input: commands, encoding: 'utf8', timeout: 60000 });
  assert.equal(run.error, undefined);
  const text = run.stdout + run.stderr;
  return { text, output: [...text.matchAll(/output:\s*(\d+)/g)].map((m) => Number(m[1])) };
}

// The test bench of testCPU.act with another program and other input
function bench(program, input) {
  const send = [...program, 8].map((n) => `insIn!${n};`).join(' ');
  const feed = input.length ? input.map((n) => `outch!${n}`).join('; ') : 'skip';
  return fs.readFileSync(path.join(root, 'testCPU.act'), 'utf8').replace(/\/\/.*/g, '')
    .replace(/(insIn!\d+;\s*)+/, `${send}\n`).replace(/outch!5;\s*outch!11/, feed);
}

function model(program, input, most = 100000) {
  const machine = new Machine(program, input);
  while (machine.steps < most && machine.step());
  return machine;
}

const programs = {
  adding: [',>,[-<+>]<.', [5, 11]],
  square: ['+++++ [ > +++++ < - ] > .', []],
  countdown: ['+++++[.-]', []],
  below_zero: ['-.', []],
  over_255: ['-+++.', []],
  skipped_loop: ['[+++.]++.', []],
  echo: [',.,.,.', [7, 0, 255]],
  two_loops: ['+++[>++<-]>[>++<-]>.', []],
};
for (const [name, [text, input]] of Object.entries(programs)) test(name, () => {
  const program = Machine.translate(text), machine = model(program, input);
  assert.equal(machine.state, 'done');
  assert.ok(machine.output.length);
  const real = simulate(name, bench(program, input), 'cycle\nexit\n');
  assert.deepEqual(real.output, machine.output, real.text);
});

test('multiplying, from testmul.act', () => {
  const source = fs.readFileSync(path.join(root, 'testmul.act'), 'utf8');
  const program = [...source.replace(/\/\/.*/g, '').matchAll(/insIn!(\d+)/g)].map((m) => Number(m[1])).slice(0, -1);
  const real = simulate('testmul', source, 'cycle\nexit\n');
  assert.deepEqual(real.output, [10], real.text);
  assert.deepEqual(model(program, []).output, real.output);
});

test('a loop in a loop never ends, as the website says', () => {
  const program = Machine.translate('++[>++[>+<-]<-]>>.'), machine = model(program, []);
  assert.deepEqual([machine.output, machine.state], [[], 'ready']);
  const real = simulate('nested', bench(program, []), 'advance 200000\nexit\n');
  assert.deepEqual(real.output, [], real.text);
  assert.doesNotMatch(real.text, /out of (the )?program/);
});
