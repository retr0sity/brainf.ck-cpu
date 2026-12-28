// The rules of CPU.act and IM.act, in JavaScript. One step is one instruction: the memory sends it, the processor
// does it, and answers 0 (go on), 1 (skip the loop) or 2 (repeat the loop).
// tests/actsim.test.js runs the same programs in ActSim and compares the output.
class Machine {
  static commands = '><+-.,[]'; // the position is the 3-bit code
  static most = 511; // the length has to fit in 9 bits

  static translate(text) { return [...text].map((c) => Machine.commands.indexOf(c)).filter((n) => n >= 0); }

  constructor(program, input = []) {
    this.program = program;
    this.input = [...input];
    this.taken = 0; // how much input was read
    this.output = [];
    this.cells = new Uint8Array(2048);
    this.pointer = 0;
    this.ip = 0;
    this.steps = 0;
    this.state = program.length ? 'ready' : 'done'; // or 'waiting' for input, or 'lost' if a bracket has no partner
  }

  step() {
    if (this.state === 'done' || this.state === 'lost') return null;
    const { cells, program } = this, from = this.ip, code = program[from];
    let answer = 0;
    if (code === 0) this.pointer = (this.pointer + 1) % 2048;
    if (code === 1) this.pointer = (this.pointer + 2047) % 2048;
    if (code === 2) cells[this.pointer]++;
    if (code === 3) cells[this.pointer]--;
    if (code === 4) this.output.push(cells[this.pointer]);
    if (code === 5) {
      if (!this.input.length) { this.state = 'waiting'; return null; }
      cells[this.pointer] = this.input.shift();
      this.taken++;
    }
    if (code === 6 && cells[this.pointer] === 0) answer = 1;
    if (code === 7 && cells[this.pointer] !== 0) answer = 2;

    // The memory looks for the nearest bracket, not for the one that belongs to it
    if (answer) {
      const wanted = answer === 1 ? 7 : 6, way = answer === 1 ? 1 : 511;
      let tries = 0;
      while (program[this.ip] !== wanted && tries++ < 512) this.ip = (this.ip + way) % 512;
      if (tries > 512) { this.state = 'lost'; return { from, code, answer }; }
    }
    this.ip++;
    this.steps++;
    this.state = this.ip >= program.length ? 'done' : 'ready';
    return { from, code, answer };
  }

  // Loops inside loops: the nearest bracket is then sometimes the wrong one
  static nested(program) {
    let depth = 0;
    return program.some((code) => { depth += code === 6 ? 1 : code === 7 ? -1 : 0; return depth > 1; });
  }
}

if (typeof module !== 'undefined') module.exports = Machine;
