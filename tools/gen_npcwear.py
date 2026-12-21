# Save Garage - Copyright (C) 2026 NotHGM - GNU GPL v3 with the additional terms in NOTICE; see LICENSE.
"""Write engine/npcweardata.py: the full set of NPC/other-character wardrobe pieces that fit a player body (Jason mr1,
Lucia fr1), have a game f795e8ba wardrobe record and no 3b7601de runtime field, so their 0xcabbe057 render-cache entry
CAN be built by tools/gen_charlookscache.py and npcwear.py can wear them on a player. These are the "wear anything the
game has that can draw" pieces, on top of the curated, reported-and-included set in charlooks.NPC_WEAR_KITS.

    python3 -I tools/gen_npcwear.py [--in <candidates.json>]

Input (dev_scratch/npcwear_expansion/candidates.json) was derived from the game's own records (the local
records.pkl, 52,655 f795e8ba records) joined to engine/npcpiecedata.py, with body fit read from the model-name token
and the runtime-field / record predicates exactly as tools/gen_charlookscache.py uses them. Every entry here therefore
has a buildable render-cache entry; whether it actually draws on a retail console is UNPROVEN (one console A/B per
piece is the remaining gate, same as the curated set), so every piece here is Experimental.

WHAT THIS WRITES
  WEAR_PIECES: {hash: {'who': 'jason'|'lucia', 'label': readable name, 'cat': category}}, sorted by hash. The labels are
  the best available: a curated name from the hash database or npc-names.json where one exists, otherwise the model code
  with who wears it (e.g. 'wrapbandana_mr1_000 (worn by RunThaGauntlet)'); a later names pass (gta-main-56) can improve
  the fallbacks. charlooks.py folds WEAR_PIECES' keys into NPC_WEAR_KITS (so gen_charlookscache builds their entries) and
  npcwear.py folds them into PIECES (so they can be worn), keeping the curated set's own hand-written labels.
"""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_IN = ROOT / 'dev_scratch/npcwear_expansion/candidates.json'
OUT = ROOT / 'engine/npcweardata.py'
import re as _re
HEX8 = _re.compile(r'[0-9a-f]{8}')
WHO = ('jason', 'lucia')

# A readable noun per garment category, used when the game gives no human name (most NPC-worn pieces).
CAT_NOUN = {
    'shoes/feet': 'Shoes', 'bottoms': 'Bottoms', 'chains/necklaces': 'Necklace', 'bracelets': 'Bracelet',
    'glasses': 'Glasses', 'hats/headwear': 'Hat', 'neckwear': 'Neckwear', 'piercings': 'Piercing',
    'rings': 'Ring', 'tops': 'Top', 'underwear': 'Underwear', 'watches': 'Watch', 'full-body': 'Outfit',
    'accessories-other': 'Accessory', 'other': 'Item',
}
# A more specific noun for the common component prefixes (model name minus the body and variant suffix).
STEM_NOUN = {
    'shoessneakers': 'Sneakers', 'shoescourts': 'Court shoes', 'shoesflipflops': 'Flip-flops',
    'shoesloafers': 'Loafers', 'shoescanvas': 'Canvas shoes', 'shoessandals': 'Sandals', 'bootswork': 'Work boots',
    'pantsjeans': 'Jeans', 'pantsdress': 'Dress pants', 'pantscargo': 'Cargo pants', 'pantstrack': 'Track pants',
    'pantsleggings': 'Leggings', 'pantschinos': 'Chinos', 'pantscropped': 'Cropped pants',
    'hatcapcasual': 'Casual cap', 'hatbucket': 'Bucket hat', 'bandanaheadband': 'Bandana headband',
    'necklacependant': 'Pendant necklace', 'necklacechain': 'Chain necklace', 'necklacemulti': 'Layered necklace',
    'necklacefestoon': 'Festoon necklace', 'braceletchain': 'Chain bracelet', 'braceletbangle': 'Bangle',
    'braceletbeaded': 'Beaded bracelet', 'shadeswrap': 'Wrap shades', 'shadessquare': 'Square shades',
    'shadesaviators': 'Aviators', 'specssquare': 'Square glasses', 'specsrectangle': 'Rectangle glasses',
    'piercingshoop': 'Hoop piercing', 'piercingsmulti': 'Multi piercing', 'bodypiercingsmulti': 'Body piercing',
    'ringsassort': 'Ring', 'ringssignet': 'Signet ring', 'ringsice': 'Iced ring',
    'watchcrowex': 'Watch', 'watchsmart': 'Smartwatch', 'watchsports': 'Sports watch', 'watchdress': 'Dress watch',
    'undiesswimming': 'Swim trunks', 'undiesgstring': 'G-string', 'brabikini': 'Bikini top',
    'fingernailsbeauty': 'Nails', 'tanktopcropped': 'Cropped tank', 'tanktopcasual': 'Tank top',
    'jacketsuit': 'Suit jacket', 'neckweartie': 'Tie', 'badgepoliceofficer': 'Police badge',
}
_BODY = _re.compile(r'_(mr1|fr1|mo1|mb1|fo1|mi1|fb1)(_.*)?$')


def _label(e, cat, h):
    """A readable label. Keep the game/community name when there is one; otherwise build '<noun> (worn by <NPC>)'
    from the garment category and the first character who wears it, which is accurate and readable without inventing
    a wrong name (the NPC-worn ped-component pieces have no store name in any catalogue)."""
    src = (e.get('name_src') or '')
    name = (e.get('name') or '').strip()
    if name and src.startswith(('npc-names.json', 'items.tsv')):
        return name                                  # a real curated name: keep it
    model = (e.get('model') or '').lower()
    stem = _BODY.sub('', model)
    noun = STEM_NOUN.get(stem) or CAT_NOUN.get(cat) or 'Item'
    who = next((c for c in (e.get('characters') or []) if c), None)
    return '%s (worn by %s)' % (noun, who) if who else noun

HEADER = '''# Save Garage - Copyright (C) 2026 NotHGM - GNU GPL v3 with the additional terms in NOTICE; see LICENSE.
"""Generated by tools/gen_npcwear.py. Do not edit by hand.

The NPC/other-character wardrobe pieces that fit a player body (Jason mr1, Lucia fr1), have a game wardrobe record and no
runtime field, so their render-cache entry can be built (tools/gen_charlookscache.py) and npcwear.py can wear them on a
player. Each is EXPERIMENTAL and not console proven. charlooks.NPC_WEAR_KITS and npcwear.PIECES fold these in; the
curated, reported set keeps its own hand-written labels in those modules.

WEAR_PIECES: {hash: {'who', 'label', 'cat'}}. %d pieces (jason %d, lucia %d).
"""

'''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--in', dest='src', default=str(DEFAULT_IN))
    args = ap.parse_args()
    data = json.loads(Path(args.src).read_text())
    pieces = {}
    for e in data:
        h = str(e['hash']).lower()
        who = e['who']
        if not HEX8.fullmatch(h):
            raise SystemExit('bad hash: %r' % e.get('hash'))
        if who not in WHO:
            raise SystemExit('bad who: %r' % who)
        if h in pieces:
            raise SystemExit('duplicate hash: %s' % h)
        cat = (e.get('category') or 'misc').strip()
        label = _label(e, cat, h)
        pieces[h] = {'who': who, 'label': label, 'cat': cat}
    jn = sum(1 for p in pieces.values() if p['who'] == 'jason')
    ln = sum(1 for p in pieces.values() if p['who'] == 'lucia')
    lines = [HEADER % (len(pieces), jn, ln), 'WEAR_PIECES = {']
    for h in sorted(pieces):
        p = pieces[h]
        lines.append('    %r: {%r: %r, %r: %r, %r: %r},' % (h, 'who', p['who'], 'label', p['label'], 'cat', p['cat']))
    lines.append('}')
    lines.append('')
    OUT.write_text('\n'.join(lines))
    print('wrote %s: %d pieces (jason %d, lucia %d)' % (OUT, len(pieces), jn, ln))


if __name__ == '__main__':
    main()
