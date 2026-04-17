"""
Generate the Chrome Web Store "Small Promo Tile" for SafeBrowse AI.
Spec: 440x280, 24-bit PNG (no alpha).
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).parent
W, H = 440, 280

BRAND = (37, 99, 235)
BRAND_DK = (29, 78, 216)
BRAND_GLOW = (96, 165, 250)
INK = (15, 23, 42)
WHITE = (255, 255, 255)
SOFT = (203, 213, 225)


def load_font(size, bold=False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


F_TITLE = load_font(28, bold=True)
F_SUB = load_font(14)
F_TAG = load_font(11, bold=True)
F_FOOT = load_font(11, bold=True)


def shield(draw, cx, cy, size, fill=WHITE, outline=None):
    w = size
    h = int(size * 1.15)
    top = cy - h // 2
    left = cx - w // 2
    pts = [
        (left + w // 2, top),
        (left + w, top + h // 5),
        (left + w, top + h * 3 // 5),
        (left + w // 2, top + h),
        (left, top + h * 3 // 5),
        (left, top + h // 5),
    ]
    draw.polygon(pts, fill=fill, outline=outline)
    # checkmark in BRAND color so it reads on white shield
    cm = [
        (cx - w * 0.22, cy + w * 0.02),
        (cx - w * 0.04, cy + w * 0.20),
        (cx + w * 0.28, cy - w * 0.18),
    ]
    draw.line(cm, fill=BRAND, width=max(5, size // 10))


def main():
    img = Image.new("RGB", (W, H), INK)
    draw = ImageDraw.Draw(img)

    # vertical gradient background (deep navy -> royal blue)
    for y in range(H):
        t = y / H
        r = int(15 + (37 - 15) * t)
        g = int(23 + (99 - 23) * t)
        b = int(42 + (235 - 42) * t)
        draw.line([(0, y), (W, y)], fill=(r, g, b))

    # subtle glow behind shield
    glow_cx, glow_cy = 78, H // 2 - 14
    for radius, alpha in [(80, 26), (58, 54), (42, 100)]:
        tint = tuple(min(255, c + alpha) for c in (37, 99, 235))
        draw.ellipse(
            (glow_cx - radius, glow_cy - radius, glow_cx + radius, glow_cy + radius),
            fill=tint,
        )

    # shield
    shield(draw, glow_cx, glow_cy, 70, fill=WHITE)

    # title + subtitle in right column
    tx = 150
    draw.text((tx, 60), "SafeBrowse AI", fill=WHITE, font=F_TITLE)

    draw.text((tx, 104), "Real-time scam & phishing", fill=(219, 234, 254), font=F_SUB)
    draw.text((tx, 124), "detection — for everyone.", fill=(219, 234, 254), font=F_SUB)

    # tag pills (kept short, outlined, fit the width)
    pills = ["PHISHING", "SCAMS", "SENIOR MODE"]
    px = tx
    py = 158
    for label in pills:
        tw = draw.textlength(label, font=F_TAG)
        pad_x = 8
        w_pill = int(tw + pad_x * 2)
        h_pill = 20
        draw.rounded_rectangle(
            (px, py, px + w_pill, py + h_pill),
            radius=h_pill // 2,
            outline=(147, 197, 253),
            width=1,
        )
        draw.text((px + pad_x, py + 4), label, fill=(219, 234, 254), font=F_TAG)
        px += w_pill + 6

    # bottom strip across full width
    draw.text((glow_cx - 50, H - 24), "Local-first  ·  No tracking  ·  MV3",
              fill=(147, 197, 253), font=F_FOOT)

    # save, strip alpha just in case
    img = img.convert("RGB")
    out_path = OUT / "promo-tile-440x280.png"
    img.save(out_path, format="PNG", optimize=True)
    print(out_path.name, out_path.stat().st_size, img.size, img.mode)


if __name__ == "__main__":
    main()
