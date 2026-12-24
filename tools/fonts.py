# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools[woff]==4.69.1", "brotli==1.2.1"]
# ///
"""Run uv run tools/fonts.py after changing the game character set."""
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / "assets/fonts"
DEST.mkdir(exist_ok=True)

# Keep all printable ASCII for values and shortcuts, plus every character
# used in the interface, translations and procedural texture labels.
characters = set(range(32, 127)) | {0xA0}
for path in (ROOT / "src").rglob("*"):
    if path.suffix in {".html", ".css", ".js"}:
        characters.update(map(ord, path.read_text(encoding="utf8")))


def make_font(package, source, family, output):
    folder = ROOT / "node_modules" / package
    # Preserve the original bounds and glyph names. Recomputing the bounds
    # after subsetting can change small text rasterization on macOS.
    font = TTFont(folder / "files" / source, recalcTimestamp=False, recalcBBoxes=False)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.layout_features = ["*"]
    options.glyph_names = True
    options.notdef_outline = options.recommended_glyphs = True
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=characters)
    subsetter.subset(font)

    # Rename the modified font and carry its copyright and OFL terms inside
    # the WOFF2, including in the self-contained offline game.
    names = font["name"]
    for item in names.names:
        if item.nameID in {1, 3, 4, 6, 16, 25}:
            name = item.toUnicode().replace("Bowlby One", family).replace("BowlbyOne", family).replace("Rubik", family)
            item.string = name.encode(item.getEncoding())
    names.setName((folder / "LICENSE").read_text(encoding="utf8"), 13, 3, 1, 0x409)
    font.save(DEST / output)


make_font("@fontsource/bowlby-one", "bowlby-one-latin-400-normal.woff2", "RollyDisplay", "display.woff2")
make_font("@fontsource-variable/rubik", "rubik-latin-wght-normal.woff2", "RollyText", "text.woff2")
