// Shows the processor of model.js at work: the memory, the two channels, the cells, and what each step does in words.
(() => {
  const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const examples = {
    'Add two numbers': [',>,[-<+>]<.', '5, 11'],
    'Square of 5': ['+++++ [ > +++++ < - ] > .', ''],
    'Count down': ['+++++[.-]', ''],
    'Go below zero': ['+.-.-.', ''],
    'Loop in a loop (gets stuck)': ['++[>++[>+<-]<-]>>.', ''],
  };
  const speeds = [1, 2.5, 5, 12, 30, 60, 240]; // steps in a second
  const enough = 100000;
  let machine, timer = null;

  const show = (text) => { $('doing').textContent = text; };
  const words = (n, answer) => {
    const at = machine.pointer, cell = machine.cells[at];
    return [`Moved right to cell ${at}.`, `Moved left to cell ${at}.`, `Added one. Cell ${at} is now ${cell}.`, `Took one away. Cell ${at} is now ${cell}.`,
      `Sent out ${cell}.`, `Read ${cell} into cell ${at}.`,
      answer ? 'The cell is 0, so the loop is skipped.' : `The cell is ${cell}, so the loop begins.`,
      answer ? `The cell is ${cell}, so the loop repeats.` : 'The cell is 0, so the loop is done.'][n];
  };

  function tokens() {
    $('tokens').replaceChildren(...machine.program.map((n) => Object.assign(document.createElement('span'), { textContent: Machine.commands[n] })));
    $('tokens').setAttribute('aria-label', `The program has ${machine.program.length} instructions`);
  }

  function draw() {
    const box = $('tokens'), now = box.children[machine.ip];
    box.querySelector('.at')?.classList.remove('at');
    if (now && machine.state !== 'done') {
      now.classList.add('at');
      if (now.offsetTop < box.scrollTop || now.offsetTop + 34 > box.scrollTop + box.clientHeight) box.scrollTop = now.offsetTop - 40;
    }
    const cells = [];
    for (let k = -10; k <= 10; k++) {
      const i = (machine.pointer + k + 2048) % 2048, cell = document.createElement('div');
      cell.className = `${machine.cells[i] ? '' : 'zero'}${k ? '' : ' here'}`;
      cell.textContent = machine.cells[i];
      cell.append(Object.assign(document.createElement('small'), { textContent: i }));
      cells.push(cell);
    }
    $('cells').replaceChildren(...cells);
    document.querySelector('.tape').setAttribute('aria-label', `The pointer is at cell ${machine.pointer}, which holds ${machine.cells[machine.pointer]}`);
    $('steps').textContent = machine.steps.toLocaleString('en');
    $('output').textContent = machine.output.length ? machine.output.slice(-400).join(' ') : 'Nothing yet';
    $('output').className = machine.output.length ? '' : 'none';
    const over = machine.state === 'done' || machine.state === 'lost';
    $('go').textContent = timer ? 'Pause' : 'Run';
    for (const id of ['go', 'step', 'finish']) $(id).disabled = over;
  }

  // The instruction travels to the processor, the answer travels back
  function travel(done, ms) {
    if (calm.matches || ms < 150) return;
    const move = (id, way, delay) => $(id).animate(
      [{ transform: `translateX(${-80 * way}px)`, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }],
      { duration: ms * 0.4, delay, easing: 'ease-out', fill: 'backwards' });
    move('sent', 1, 0); move('answer', -1, ms * 0.4);
    if (done.code < 2) $('cells').animate([{ transform: `translateX(${(done.code ? -1 : 1) * $('cells').firstChild.offsetWidth}px)` }, { transform: 'none' }], { duration: ms * 0.4, easing: 'ease-in-out' });
  }

  function after() {
    if (machine.state === 'done') show(`${$('doing').textContent} That was the last instruction.`);
    if (machine.state === 'lost') show('This bracket has no partner, so the memory keeps searching forever.');
    if (machine.state === 'waiting') show('Waiting for input. Type more numbers above and press Run.');
  }

  function step(ms = 700) {
    const done = machine.step();
    if (done) {
      $('sent').textContent = $('symbol').textContent = Machine.commands[done.code];
      $('answer').textContent = done.answer;
      show(words(done.code, done.answer));
    } else if (machine.state === 'waiting') $('sent').textContent = $('symbol').textContent = ',';
    after(); draw();
    if (done) travel(done, ms);
    return done && machine.state === 'ready';
  }

  function pause() { clearTimeout(timer); timer = null; }

  function run() {
    const rate = speeds[$('speed').value], ms = 1000 / rate;
    // The screen can't show more than about 60 a second, so do several at once
    let more = true;
    for (let n = Math.max(1, Math.round(rate / 60)); n > 0 && more; n--) more = step(ms);
    if (more) timer = setTimeout(run, Math.max(16, ms)); else { pause(); draw(); }
  }

  function finish() {
    pause();
    let done = null, last;
    const until = machine.steps + enough;
    while (machine.steps < until && (last = machine.step())) done = last;
    if (done) {
      $('sent').textContent = $('symbol').textContent = Machine.commands[done.code];
      $('answer').textContent = done.answer;
      show(words(done.code, done.answer));
    }
    after();
    if (machine.state === 'ready') show(`Still going after ${enough.toLocaleString('en')} more steps.${Machine.nested(machine.program) ? ' A loop inside a loop sent it to the wrong bracket.' : ''}`);
    draw();
  }

  // Null if something in the field is not a number from 0 to 255
  function numbers() {
    const parts = $('input').value.split(/[\s,;]+/).filter(Boolean);
    return parts.every((p) => /^\d+$/.test(p) && Number(p) < 256) ? parts.map(Number) : null;
  }

  function reset() {
    pause();
    const program = Machine.translate($('program').value), input = numbers();
    machine = new Machine(program.slice(0, Machine.most), input || []);
    tokens();
    for (const id of ['sent', 'answer', 'symbol']) $(id).textContent = '·';
    show(!input ? 'Input takes whole numbers from 0 to 255, with commas between them.'
      : program.length > Machine.most ? `Only the first ${Machine.most} instructions fit.`
        : !program.length ? 'Type a program with the eight commands.'
          : Machine.nested(program) ? 'This program has a loop inside a loop. The processor may get stuck.' : 'Ready. The first instruction is waiting in the memory.');
    draw();
  }

  function load(name) {
    $('example').value = name;
    [$('program').value, $('input').value] = examples[name];
    reset();
  }

  for (const name of Object.keys(examples)) $('example').add(new Option(name));
  $('example').add(new Option('Your own'));
  $('example').onchange = () => { if (examples[$('example').value]) load($('example').value); else { $('program').value = ''; $('input').value = ''; reset(); $('program').focus(); } };
  $('program').oninput = () => { $('example').value = 'Your own'; reset(); };
  $('input').oninput = () => {
    // More input for a program that is waiting must not start it again
    const all = numbers();
    if (machine.state !== 'waiting' || !all) return reset();
    machine.input = all.slice(machine.taken);
    if (machine.input.length) { machine.state = 'ready'; show('There is input again.'); draw(); }
  };
  $('go').onclick = () => { if (timer) { pause(); draw(); } else { run(); draw(); } };
  $('step').onclick = () => { pause(); step(); };
  $('finish').onclick = finish;
  $('reset').onclick = reset;
  $('show-limit').onclick = () => { load('Loop in a loop (gets stuck)'); $('speed').value = 3; document.querySelector('.demo').scrollIntoView(); $('go').click(); };
  load('Add two numbers');
})();
