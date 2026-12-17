"""运行方式：python -m unittest discover -s tests -p test_minitool_pack.py"""
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from tools import pack_minitool as builder


class PackageTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "tool.zip"

    def test_release(self):
        builder.pack(out=self.path)
        with zipfile.ZipFile(self.path) as package:
            entries = package.namelist()
            self.assertLessEqual(len(entries), 200)
            self.assertLessEqual(self.path.stat().st_size, 10 * 1024 * 1024)
            self.assertEqual(len(entries), len(set(entries)))
            self.assertFalse(any(item.is_dir() for item in package.infolist()))
            html = package.read("index.html").decode()
            self.assertEqual(html.count('<script src="./assets/bundle.js"'), 1)
            self.assertEqual(html.count('href="./assets/bundle.css"'), 1)
            for script in ("data.js", "recommend.js"):
                self.assertIn(f'<script src="./assets/{script}"></script>', html)
                self.assertEqual(package.read(f"assets/{script}"), (builder.SRC / "assets" / script).read_bytes())
            self.assertNotIn("card_test.html", entries)
            for board in (builder.SRC / "assets/boards").glob("*.webp"):
                self.assertIn(f"assets/boards/{board.name}", entries)
                if not board.name.endswith("-package.webp"):
                    self.assertIn(f"assets/tops/{board.name}", entries)
                    self.assertIn(f"assets/xray/{board.name}", entries)

    def test_reject_overflow_without_replacing_previous_release(self):
        files = {"index.html": b"old", **{f"{i}.js": b"x" for i in range(199)}}
        with patch.object(builder, "collect", return_value=files):
            builder.pack(out=self.path)
            original = self.path.read_bytes()
            files["extra.js"] = b"x"
            with self.assertRaisesRegex(ValueError, "201"):
                builder.pack(out=self.path)
            self.assertEqual(self.path.read_bytes(), original)
            del files["extra.js"]
            with patch.object(builder, "MAX_BYTES", len(original) - 1):
                with self.assertRaisesRegex(ValueError, "MiB"):
                    builder.pack(out=self.path)
            self.assertEqual(self.path.read_bytes(), original)
