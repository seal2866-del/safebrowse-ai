from pathlib import Path

p = Path(__file__).with_name("make_marquee_tile.py")
txt = p.read_text()
idx = txt.find("    # verify left-column")
if idx < 0:
    raise SystemExit("marker not found")

new_tail = (
    '    img = img.convert("RGB")\n'
    '    out = OUT / "promo-tile-marquee-1400x560.png"\n'
    '    img.save(out, format="PNG", optimize=True)\n'
    '    print(out.name, out.stat().st_size, img.size, img.mode)\n'
    '\n\n'
    'if __name__ == "__main__":\n'
    '    main()\n'
)
p.write_text(txt[:idx] + new_tail)
print("rewrote tail")
