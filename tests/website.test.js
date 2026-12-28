// The code on the website must be the code of the processor. Run with: node --test tests/website.test.js
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const Machine = require('../docs/model.js');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), tidy = (s) => s.replace(/\s+/g, ' ').trim();

test('the code on the website is the code of the processor', () => {
  const [, code] = read('docs/index.html').match(/<code data-from="CPU.act">([\s\S]*?)<\/code>/), source = tidy(read('CPU.act'));
  for (const part of code.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&').split('…')) assert.ok(source.includes(tidy(part)), part);
});

test('the simulation knows when it has to stop', () => {
  const run = (text, input) => { const m = new Machine(Machine.translate(text), input); while (m.steps < 1000 && m.step()); return m; };
  assert.equal(run('').state, 'done');
  assert.equal(run(',+.').state, 'waiting');
  assert.deepEqual(run('comments are fine: ++.').output, [2]);
  assert.equal(run('[+').state, 'lost');
  assert.equal(run('<.').pointer, 2047);
  assert.deepEqual(run('+++[>++++[>+<-]<-]>>.').output, [12]);
  assert.equal(run('+[]').state, 'ready', 'a program that never ends');
});
