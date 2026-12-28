"""Tests for main.c and for the programs in the test benches. Run with: python3 -m unittest discover tests

ActSim itself is not needed: whether the processor works is still tested by hand, with testCPU.sh and testmul.sh.
"""
import pathlib
import re
import subprocess
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
CODES = "><+-.,[]"  # the position is the instruction number


def instructions(bench):
    """The numbers that a test bench sends to the instruction memory."""
    source = re.sub(r"//.*", "", (ROOT / bench).read_text(encoding="utf-8"))
    return [int(n) for n in re.findall(r"insIn!(\d+)", source)]


def as_text(numbers):
    return "".join(CODES[n] for n in numbers)


class Translator(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory()
        cls.program = pathlib.Path(cls.folder.name, "translate")
        subprocess.run(["cc", "-Wall", "-Wextra", "-Werror", ROOT / "main.c", "-o", cls.program], check=True)

    @classmethod
    def tearDownClass(cls):
        cls.folder.cleanup()

    def translate(self, *arguments):
        run = subprocess.run([self.program, *arguments], cwd=self.folder.name, capture_output=True, text=True)
        return run.returncode, pathlib.Path(self.folder.name, "_infile_.0")

    def test_every_command(self):
        code, result = self.translate(CODES)
        self.assertEqual((code, result.read_text().split()), (0, list("01234567")))

    def test_comments_are_left_out(self):
        self.assertEqual(self.translate("add: + and + .")[1].read_text().split(), ["2", "2", "4"])

    def test_needs_exactly_one_program(self):
        self.assertEqual(self.translate()[0], 1)
        self.assertEqual(self.translate("+", "+")[0], 1)


class TestBenches(unittest.TestCase):
    def test_adding(self):
        numbers = instructions("testCPU.act")
        self.assertEqual(numbers.pop(), 8, "a program ends with 8")
        self.assertEqual(as_text(numbers), ",>,[-<+>]<.")

    def test_multiplying(self):
        numbers = instructions("testmul.act")
        self.assertEqual(numbers.pop(), 8, "a program ends with 8")
        self.assertLessEqual(len(numbers), 512, "the instruction memory has 512 places")
        depth = 0
        for command in as_text(numbers):
            depth += {"[": 1, "]": -1}.get(command, 0)
            self.assertGreaterEqual(depth, 0)
        self.assertEqual(depth, 0, "every [ needs its ]")


if __name__ == "__main__":
    unittest.main()
