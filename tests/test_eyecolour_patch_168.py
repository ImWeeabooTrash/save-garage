"""Regression (1.68.0, GitHub #694): the eye-colour save path was dropped server-side.

engine/savedit.apply consumes an 'eyeColour' edit (eyecolour.apply), and engine/app.py reads the save's eye colours into
the open bundle, but patch_edits never copied body['eyeColour'] into the edits it hands savedit. So saving an eye-colour
change on its own reached savedit with no eyeColour key and came back as no_change. This checks patch_edits now routes it
(plain, no xbox flag, since eyecolour._norm rejects any key but experimental and the characters), and still validates the
shape. npcWear is checked the same way, it shares the plain-passthrough pattern."""
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import synth  # noqa: F401

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / 'engine'), str(ROOT / 'vendor')]
import app  # noqa: E402


class PatchEdits(unittest.TestCase):
    def test_eyecolour_routed(self):
        body = {'eyeColour': {'experimental': True, 'lucia': {'kit': 'deadbeef'}}}
        edits = app.patch_edits(body)
        self.assertEqual(edits.get('eyeColour'), body['eyeColour'])   # passed through verbatim, no xbox flag added

    def test_eyecolour_absent_when_not_sent(self):
        self.assertNotIn('eyeColour', app.patch_edits({'money': []}))

    def test_eyecolour_shape_validated(self):
        with self.assertRaises(ValueError):
            app.patch_edits({'eyeColour': ['lucia']})

    def test_npcwear_routed(self):
        body = {'npcWear': {'experimental': True, 'lucia': {'kits': [['10591fb9', '44e21c90']]}}}
        edits = app.patch_edits(body)
        self.assertEqual(edits.get('npcWear'), body['npcWear'])       # plain, no xbox flag
        self.assertNotIn('xbox', edits['npcWear'])


if __name__ == '__main__':
    unittest.main()
