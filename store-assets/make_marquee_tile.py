"""
Generate the Chrome Web Store "Marquee Promo Tile" for SafeBrowse AI.
Spec: 1400x560, 24-bit PNG (no alpha).

Layout:
  - Left 60%: brand (shield + product name + headline + subtitle + trust chips)
  - Right 40%: stylised browser window showing a DANGEROUS warning popup
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).parent
W, H = 1400, 560

# --- palette ---
NAVY = (15, 23, 42)
NAVY_MID = (30, 41, 59)
BRAND = (37, 99, 235)
BRAND_DK = (29, 78, 216)
BRAND_LT = (96, 165, 250)
SKY = (219, 234, 254)
WHITE = (255, 255, 255)
INK = (15, 23, 42)
MUTED = (100, 116, 139)
BORDER = (226, 232, 240)
RED = (220, 38, 38)
RED_DK = (153, 27, 27)
RED_BG = (254, 242, 242)
RED_BORDER = (248, 113, 113)
GREEN = (22, 163, 74)


def load_font(size, bold=False):
    cands = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for p in cands:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


F_HERO = load_font(54, bold=True)
F_HEAD = load_font(40, bold=True)
F_SUB = load_font(22)
F_SUB_B = load_font(22, bold=True)
F_BODY = load_font(18)
F_BODY_B = load_font(18, bold=True)
F_SMALL = load_font(15)
F_SMALL_B = load_font(15, bold=True)
F_TAG = load_font(13, bold=True)


def shield(draw, cx, cy, size, fill=WHITE, outline=None, check=BRAND):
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
    cm = [
        (cx - w * 0.22, cy + w * 0.02),
        (cx - w * 0.04, cy + w * 0.20),
        (cx + w * 0.28, cy - w * 0.18),
    ]
    draw.line(cm, fill=check, width=max(6, size // 10))


def rounded(draw, xy, r, fill=None, outline=None, width=1):
    draw.rounded_rectangle(xy, radius=r, fill=fill, outline=outline, width=width)


def status_pill(draw, x, y, w, h, label, color, font=F_SMALL_B, text=WHITE):
    rounded(draw, (x, y, x + w, y + h), r=h // 2, fill=color)
    tw = draw.textlength(label, font=font)
    draw.text((x + (w - tw) / 2, y + (h - font.size) / 2 - 1), label, fill=text, font=font)


def main():
    img = Image.new("RGB", (W, H), NAVY)
    draw = ImageDraw.Draw(img)

    # gradient background: deep navy -> royal blue (diagonal feel via vertical)
    for y in range(H):
        t = y / H
        r = int(15 + (29 - 15) * t)
        g = int(23 + (78 - 23) * t)
        b = int(42 + (216 - 42) * t)
        draw.line([(0, y), (W, y)], fill=(r, g, b))

    # soft radial glow on the left
    glow_cx, glow_cy = 130, 230
    for radius, add in [(160, 18), (120, 32), (90, 52), (60, 80), (40, 118)]:
        tint = tuple(min(255, c + add) for c in BRAND)
        draw.ellipse(
            (glow_cx - radius, glow_cy - radius, glow_cx + radius, glow_cy + radius),
            fill=tint,
        )

    # shield
    shield(draw, glow_cx, glow_cy, 110, fill=WHITE, check=BRAND)

    # --- left column: text ---
    tx = 260
    draw.text((tx, 100), "SafeBrowse AI", fill=WHITE, font=F_HERO)
    draw.text((tx, 176), "See scams coming.", fill=SKY, font=F_HEAD)
    draw.text((tx, 224), "Before you click.", fill=BRAND_LT, font=F_HEAD)

    draw.text(
        (tx, 310),
        "Real-time phishing, scam, and fraud detection",
        fill=SKY, font=F_SUB,
    )
    draw.text(
        (tx, 340),
        "for everyday users, seniors, and employees.",
        fill=SKY, font=F_SUB,
    )

    # trust chips (trim to 3 short ones so they definitely fit)
    chips = ["100% LOCAL", "NO TRACKING", "SENIOR MODE"]
    cx_ = tx
    cy_ = 400
    for label in chips:
        tw = draw.textlength(label, font=F_TAG)
        pad_x = 12
        pill_w = int(tw + pad_x * 2)
        pill_h = 28
        rounded(draw, (cx_, cy_, cx_ + pill_w, cy_ + pill_h), r=pill_h // 2,
                outline=BRAND_LT, width=1)
        draw.text((cx_ + pad_x, cy_ + 6), label, fill=SKY, font=F_TAG)
        cx_ += pill_w + 10

    # --- right column: stylised browser with dangerous popup ---
    bx, by, bw, bh = 940, 80, 420, 400
    # drop shadow
    rounded(draw, (bx + 8, by + 14, bx + bw + 8, by + bh + 14), r=14, fill=(0, 0, 0))
    # browser body
    rounded(draw, (bx, by, bx + bw, by + bh), r=12, fill=WHITE)
    # chrome bar
    draw.rectangle((bx, by, bx + bw, by + 42), fill=(241, 243, 244))
    for i, c in enumerate(((237, 106, 94), (247, 193, 79), (96, 196, 109))):
        draw.ellipse((bx + 14 + i * 18, by + 14, bx + 26 + i * 18, by + 26), fill=c)
    rounded(draw, (bx + 80, by + 10, bx + bw - 16, by + 32), r=11,
            fill=WHITE, outline=(218, 220, 224))
    draw.text((bx + 94, by + 12), "paypa1-verify-account.top/login",
              fill=(60, 64, 67), font=F_SMALL)

    # darkened "fake phishing page" behind popup
    draw.rectangle((bx + 1, by + 43, bx + bw - 1, by + bh - 1), fill=NAVY_MID)
    for i, y in enumerate(range(by + 70, by + bh - 30, 48)):
        rounded(draw, (bx + 30, y, bx + bw - 30, y + 26), r=6, fill=(51, 65, 85))

    # SafeBrowse popup anchored top-right inside the browser
    px = bx + bw - 280
    py = by + 56
    pw, ph = 260, 320
    rounded(draw, (px - 3, py - 3, px + pw + 3, py + ph + 3), r=16, fill=(0, 0, 0))
    rounded(draw, (px, py, px + pw, py + ph), r=12, fill=WHITE)

    # popup header
    shield(draw, px + 24, py + 24, 22, fill=BRAND, check=WHITE, outline=BRAND_DK)
    draw.text((px + 44, py + 13), "SafeBrowse AI", fill=INK, font=F_BODY_B)

    # risk card
    rx = px + 16
    ry = py + 54
    rw = pw - 32
    rh = 100
    rounded(draw, (rx, ry, rx + rw, ry + rh), r=10, fill=RED_BG, outline=RED_BORDER)
    status_pill(draw, rx + 12, ry + 12, 112, 26, "DANGEROUS", RED)
    draw.text((rx + 12, ry + 48), "Risk: 86 / 100", fill=RED_DK, font=F_BODY_B)
    draw.text((rx + 12, ry + 74), "Fake PayPal login.", fill=INK, font=F_SMALL)

    # reasons list
    ly = ry + rh + 12
    draw.text((rx, ly), "Why this rating?", fill=INK, font=F_BODY_B)
    reasons = [
        "Typosquat of paypal.com",
        "High-abuse TLD (.top)",
        "Password field present",
    ]
    for i, label in enumerate(reasons):
        yy = ly + 28 + i * 22
        draw.ellipse((rx, yy + 7, rx + 8, yy + 15), fill=RED)
        draw.text((rx + 16, yy), label, fill=INK, font=F_SMALL)

    # button
    by_btn = py + ph - 48
    rounded(draw, (px + 16, by_btn, px + pw - 16, by_btn + 34), r=8, fill=RED)
    tw = draw.textlength("Go back", font=F_BODY_B)
    draw.text((px + (pw - tw) / 2, by_btn + 7), "Go back", fill=WHITE, font=F_BODY_B)

    # --- footer strip ---
    footer_y = H - 46
    draw.rectangle((0, footer_y, W, H), fill=(11, 18, 33))
    draw.text((tx, footer_y + 14),
              "Free Chrome extension  ·  Built for non-technical users",
              fill=BRAND_LT, font=F_BODY_B)

    img = img.convert("RGB")
    out = OUT / "promo-tile-marquee-1400x560.png"
    img.save(out, format="PNG", optimize=True)
    print(out.name, out.stat().st_size, img.size, img.mode)


if __name__ == "__main__":
    main()
