"""
Generate 5 marketing screenshots for SafeBrowse AI Chrome Web Store listing.
Each image is 1280x800, 24-bit PNG (no alpha), saved next to this script.

Run:
    python make_screenshots.py
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).parent
W, H = 1280, 800

# ---- palette ---------------------------------------------------------------
BG = (245, 247, 251)
CARD = (255, 255, 255)
INK = (30, 41, 59)            # slate-800
MUTED = (100, 116, 139)       # slate-500
BORDER = (226, 232, 240)      # slate-200
BRAND = (37, 99, 235)         # blue-600
BRAND_DK = (29, 78, 216)
GREEN = (22, 163, 74)
AMBER = (217, 119, 6)
ORANGE = (234, 88, 12)
RED = (220, 38, 38)
RED_DK = (153, 27, 27)
SLATE_BG = (248, 250, 252)

# ---- fonts ----------------------------------------------------------------
def load_font(size, bold=False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

F_HERO = load_font(56, bold=True)
F_H1 = load_font(40, bold=True)
F_H2 = load_font(30, bold=True)
F_H3 = load_font(24, bold=True)
F_BODY = load_font(20)
F_BODY_B = load_font(20, bold=True)
F_SMALL = load_font(16)
F_SMALL_B = load_font(16, bold=True)
F_TINY = load_font(13)
F_MONO = load_font(18)

# ---------------------------------------------------------------------------
def new_canvas(bg=BG):
    img = Image.new("RGB", (W, H), bg)
    return img, ImageDraw.Draw(img)

def rounded_rect(draw, xy, r, fill, outline=None, width=1):
    draw.rounded_rectangle(xy, radius=r, fill=fill, outline=outline, width=width)

def shield(draw, cx, cy, size, fill=BRAND, outline=BRAND_DK):
    """Draw a simple shield with a checkmark."""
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
    # checkmark
    cm = [
        (cx - w * 0.22, cy),
        (cx - w * 0.05, cy + w * 0.18),
        (cx + w * 0.28, cy - w * 0.18),
    ]
    draw.line(cm, fill=(255, 255, 255), width=max(4, size // 12))

def status_badge(draw, x, y, w, h, label, color):
    rounded_rect(draw, (x, y, x + w, y + h), r=h // 2, fill=color)
    tw = draw.textlength(label, font=F_SMALL_B)
    draw.text((x + (w - tw) / 2, y + (h - 18) / 2 - 1), label, fill=(255, 255, 255), font=F_SMALL_B)

def pill(draw, x, y, label, font=F_SMALL, fill=(226, 232, 240), text=INK, pad_x=12, pad_y=6):
    tw = draw.textlength(label, font=font)
    th = 18
    rounded_rect(draw, (x, y, x + tw + pad_x * 2, y + th + pad_y * 2), r=(th + pad_y * 2) // 2, fill=fill)
    draw.text((x + pad_x, y + pad_y - 1), label, fill=text, font=font)
    return tw + pad_x * 2

def draw_browser_chrome(draw, url, status_color=(120, 144, 156)):
    # browser bar
    draw.rectangle((0, 0, W, 56), fill=(241, 243, 244))
    for i, c in enumerate(((237, 106, 94), (247, 193, 79), (96, 196, 109))):
        draw.ellipse((22 + i * 22, 20, 38 + i * 22, 36), fill=c)
    # url bar
    rounded_rect(draw, (110, 14, W - 120, 42), r=14, fill=(255, 255, 255), outline=(218, 220, 224))
    draw.ellipse((124, 22, 138, 36), outline=status_color, width=2)
    draw.text((148, 18), url, fill=(60, 64, 67), font=F_SMALL)
    # puzzle icon (extensions) + our extension icon in toolbar
    draw.text((W - 108, 18), "Extensions", fill=(60, 64, 67), font=F_SMALL)
    shield(draw, W - 30, 28, 22)

# ---------------------------------------------------------------------------
def banner(img, draw, title, subtitle):
    """Top title bar used by all screenshots (the marketing caption)."""
    draw.rectangle((0, 0, W, 120), fill=(15, 23, 42))
    shield(draw, 60, 60, 52, fill=(59, 130, 246), outline=(37, 99, 235))
    draw.text((110, 30), title, fill=(255, 255, 255), font=F_H1)
    draw.text((112, 80), subtitle, fill=(148, 163, 184), font=F_BODY)

# ===========================================================================
# Screenshot 1: Popup showing DANGEROUS rating with reasons
# ===========================================================================
def screenshot_1():
    img, draw = new_canvas()
    banner(img, draw, "Real-time scam & phishing detection",
           "Open the popup on any page to see exactly why it was flagged.")

    # Faux browser window
    bx, by, bw, bh = 60, 160, W - 120, H - 220
    rounded_rect(draw, (bx, by, bx + bw, by + bh), r=12, fill=(255, 255, 255), outline=BORDER)
    # browser chrome
    draw.rectangle((bx, by, bx + bw, by + 56), fill=(241, 243, 244))
    for i, c in enumerate(((237, 106, 94), (247, 193, 79), (96, 196, 109))):
        draw.ellipse((bx + 16 + i * 20, by + 20, bx + 30 + i * 20, by + 34), fill=c)
    rounded_rect(draw, (bx + 90, by + 14, bx + bw - 80, by + 42), r=12, fill=(255, 255, 255), outline=(218, 220, 224))
    draw.text((bx + 110, by + 18), "paypa1-verify-account.top/login", fill=(60, 64, 67), font=F_SMALL)

    # dim the page behind the popup
    draw.rectangle((bx + 1, by + 56, bx + bw - 1, by + bh - 1), fill=(30, 41, 59))
    # "fake phishing page" shapes behind
    for i, y in enumerate(range(by + 110, by + bh - 60, 70)):
        rounded_rect(draw, (bx + 80, y, bx + bw - 80, y + 40), r=8,
                     fill=(51, 65, 85), outline=None)

    # --- popup card (top-right) ---
    px, py, pw, ph = bx + bw - 380, by + 70, 360, 500
    rounded_rect(draw, (px - 4, py - 4, px + pw + 4, py + ph + 4), r=18, fill=(0, 0, 0))  # shadow
    rounded_rect(draw, (px, py, px + pw, py + ph), r=14, fill=(255, 255, 255))

    # header
    draw.rectangle((px, py, px + pw, py + 50), fill=(255, 255, 255))
    shield(draw, px + 30, py + 25, 28)
    draw.text((px + 56, py + 13), "SafeBrowse AI", fill=INK, font=F_H3)

    # tabs
    tab_y = py + 60
    draw.text((px + 20, tab_y), "Current page", fill=BRAND, font=F_SMALL_B)
    draw.rectangle((px + 20, tab_y + 22, px + 140, tab_y + 24), fill=BRAND)
    draw.text((px + 160, tab_y), "History", fill=MUTED, font=F_SMALL)

    # risk card
    cx, cy = px + 20, tab_y + 48
    rounded_rect(draw, (cx, cy, px + pw - 20, cy + 130), r=12, fill=(254, 242, 242), outline=(254, 202, 202))
    status_badge(draw, cx + 16, cy + 16, 120, 30, "DANGEROUS", RED)
    draw.text((cx + 16, cy + 58), "Risk score: 86 / 100", fill=RED_DK, font=F_BODY_B)
    draw.text((cx + 16, cy + 88),
              "Looks like a fake PayPal login.\nDo not enter your password.",
              fill=INK, font=F_SMALL)

    # reasons
    ry = cy + 150
    draw.text((cx, ry), "Why this rating?", fill=INK, font=F_BODY_B)
    reasons = [
        "Possible typosquat of paypal.com",
        "High-abuse TLD (.top)",
        "Page contains a password input",
        "Page text imitates PayPal",
    ]
    for i, label in enumerate(reasons):
        yy = ry + 32 + i * 38
        draw.ellipse((cx, yy + 6, cx + 10, yy + 16), fill=RED)
        draw.text((cx + 20, yy), label, fill=INK, font=F_SMALL)

    # actions
    ay = py + ph - 68
    rounded_rect(draw, (px + 20, ay, px + pw // 2 - 6, ay + 44), r=10, fill=RED)
    tw = draw.textlength("Go back", font=F_BODY_B)
    draw.text((px + 20 + (pw // 2 - 26 - tw) / 2, ay + 11), "Go back", fill=(255, 255, 255), font=F_BODY_B)
    rounded_rect(draw, (px + pw // 2 + 6, ay, px + pw - 20, ay + 44), r=10, fill=(255, 255, 255), outline=BORDER)
    tw = draw.textlength("Trust site", font=F_BODY_B)
    draw.text((px + pw // 2 + 6 + (pw // 2 - 26 - tw) / 2, ay + 11), "Trust site", fill=INK, font=F_BODY_B)

    img.save(OUT / "screenshot-1-popup-dangerous.png", format="PNG", optimize=True)

# ===========================================================================
# Screenshot 2: In-page warning banner overlay
# ===========================================================================
def screenshot_2():
    img, draw = new_canvas()
    banner(img, draw, "In-page warning — before you click",
           "A clear banner explains the risk without blocking the page.")

    # browser chrome
    draw.rectangle((0, 120, W, 176), fill=(241, 243, 244))
    for i, c in enumerate(((237, 106, 94), (247, 193, 79), (96, 196, 109))):
        draw.ellipse((22 + i * 22, 140, 38 + i * 22, 156), fill=c)
    rounded_rect(draw, (110, 134, W - 60, 162), r=14, fill=(255, 255, 255), outline=(218, 220, 224))
    draw.text((148, 138), "secure-apple-support.help/verify", fill=(60, 64, 67), font=F_SMALL)

    # fake web page content behind
    draw.text((80, 210), "Apple ID Verification Required", fill=INK, font=F_H1)
    draw.text((80, 270),
              "Your account has been locked due to suspicious sign-in activity.",
              fill=MUTED, font=F_BODY)
    draw.text((80, 300),
              "Please re-enter your Apple ID and password to continue.",
              fill=MUTED, font=F_BODY)
    # fake login form
    rounded_rect(draw, (80, 360, 560, 410), r=8, fill=(255, 255, 255), outline=BORDER)
    draw.text((96, 375), "Apple ID", fill=MUTED, font=F_SMALL)
    rounded_rect(draw, (80, 430, 560, 480), r=8, fill=(255, 255, 255), outline=BORDER)
    draw.text((96, 445), "Password", fill=MUTED, font=F_SMALL)
    rounded_rect(draw, (80, 500, 260, 550), r=8, fill=(59, 130, 246))
    draw.text((128, 515), "Sign in", fill=(255, 255, 255), font=F_BODY_B)

    # warning banner (top)
    banner_y = 190
    rounded_rect(draw, (40, banner_y, W - 40, banner_y + 180), r=14,
                 fill=(254, 242, 242), outline=(248, 113, 113), width=2)
    shield(draw, 90, banner_y + 80, 56, fill=RED, outline=RED_DK)
    status_badge(draw, 150, banner_y + 20, 130, 26, "DANGEROUS", RED)
    draw.text((150, banner_y + 52), "This page looks like a fake Apple login.",
              fill=RED_DK, font=F_H3)
    draw.text((150, banner_y + 92),
              "Possible typosquat.  Password field on a look-alike domain.  "
              "Urgency phrases in body text.",
              fill=INK, font=F_SMALL)

    # buttons on banner — own row
    btns = [("Go back", RED, (255, 255, 255)),
            ("Ignore once", (255, 255, 255), INK),
            ("Trust site", (255, 255, 255), INK),
            ("Learn more", (255, 255, 255), INK)]
    bx_ = 150
    for label, fill, text in btns:
        tw = draw.textlength(label, font=F_SMALL_B)
        ww = int(tw + 32)
        rounded_rect(draw, (bx_, banner_y + 128, bx_ + ww, banner_y + 160), r=8,
                     fill=fill, outline=(203, 213, 225) if fill == (255, 255, 255) else None)
        draw.text((bx_ + 16, banner_y + 136), label, fill=text, font=F_SMALL_B)
        bx_ += ww + 10

    # caption / tip at bottom
    rounded_rect(draw, (40, H - 100, W - 40, H - 40), r=10, fill=(255, 255, 255), outline=BORDER)
    draw.text((60, H - 86), "Press Esc to dismiss.  Senior Mode makes the banner larger and plainer.",
              fill=MUTED, font=F_BODY)

    img.save(OUT / "screenshot-2-warning-banner.png", format="PNG", optimize=True)

# ===========================================================================
# Screenshot 3: Full-page interstitial with countdown
# ===========================================================================
def screenshot_3():
    img, draw = new_canvas(bg=(153, 27, 27))
    # red gradient-ish background
    for y in range(0, H):
        shade = 153 - int(40 * (y / H))
        draw.line([(0, y), (W, y)], fill=(shade, 27 - min(27, int(10 * y / H)), 27))

    banner(img, draw, "Stop-and-think full-page block",
           "A forced delay + typed confirmation before you can continue.")

    # central card
    cx0, cy0, cw, ch = 140, 170, W - 280, H - 230
    rounded_rect(draw, (cx0, cy0, cx0 + cw, cy0 + ch), r=24, fill=(255, 255, 255))

    # big warning icon
    shield(draw, cx0 + 110, cy0 + 120, 110, fill=RED, outline=RED_DK)

    draw.text((cx0 + 200, cy0 + 80), "Dangerous site blocked", fill=RED_DK, font=F_HERO)
    draw.text((cx0 + 200, cy0 + 150),
              "paypa1-verify-account.top",
              fill=INK, font=F_H2)

    # explanation
    draw.text((cx0 + 40, cy0 + 220),
              "SafeBrowse AI is highly confident this page is trying to steal your password.",
              fill=INK, font=F_H3)
    bullets = [
        "Domain looks like a typo of paypal.com",
        "Page imitates PayPal's sign-in screen",
        "Uses a high-abuse top-level domain (.top)",
        "Urgency language in the body text",
    ]
    for i, b in enumerate(bullets):
        yy = cy0 + 270 + i * 32
        draw.ellipse((cx0 + 48, yy + 10, cx0 + 58, yy + 20), fill=RED)
        draw.text((cx0 + 70, yy), b, fill=INK, font=F_BODY)

    # countdown pill
    pill_y = cy0 + ch - 180
    rounded_rect(draw, (cx0 + 40, pill_y, cx0 + 360, pill_y + 50), r=25,
                 fill=(254, 242, 242), outline=(248, 113, 113))
    draw.text((cx0 + 60, pill_y + 13), "Bypass unlocks in  3s", fill=RED_DK, font=F_BODY_B)

    # confirm input
    draw.text((cx0 + 40, pill_y + 66), "To continue anyway, type CONTINUE:",
              fill=INK, font=F_BODY)
    rounded_rect(draw, (cx0 + 40, pill_y + 100, cx0 + 360, pill_y + 142), r=10,
                 fill=(255, 255, 255), outline=BORDER)
    draw.text((cx0 + 56, pill_y + 110), "CONTIN", fill=INK, font=F_MONO)
    draw.line((cx0 + 120, pill_y + 110, cx0 + 120, pill_y + 134), fill=INK, width=2)

    # Go back button (big, primary)
    gbx, gby = cx0 + cw - 360, pill_y + 20
    rounded_rect(draw, (gbx, gby, gbx + 320, gby + 70), r=14, fill=RED)
    draw.text((gbx + 90, gby + 20), "Take me back", fill=(255, 255, 255), font=F_H3)

    # Continue anyway button (disabled / small)
    rounded_rect(draw, (gbx, gby + 90, gbx + 320, gby + 134), r=10,
                 fill=(255, 255, 255), outline=BORDER)
    draw.text((gbx + 76, gby + 104), "Continue anyway", fill=MUTED, font=F_BODY_B)

    img.save(OUT / "screenshot-3-interstitial.png", format="PNG", optimize=True)

# ===========================================================================
# Screenshot 4: Senior Mode — standard vs senior side-by-side
# ===========================================================================
def screenshot_4():
    img, draw = new_canvas()
    banner(img, draw, "Senior Mode — bigger, calmer, plainer",
           "One toggle changes tone, size, and focus for older users.")

    # Two popup cards side by side
    def draw_popup(x, y, w, h, big=False):
        rounded_rect(draw, (x - 4, y - 4, x + w + 4, y + h + 4), r=18, fill=(0, 0, 0))
        rounded_rect(draw, (x, y, x + w, y + h), r=14, fill=(255, 255, 255))
        # header
        shield(draw, x + 30, y + 28, 28)
        draw.text((x + 56, y + 15), "SafeBrowse AI", fill=INK, font=F_H3)

        # risk block
        f_status = F_H2 if big else F_H3
        f_body = F_H3 if big else F_BODY
        f_small = F_BODY if big else F_SMALL

        bx_, by_ = x + 20, y + 70
        bw_, bh_ = w - 40, (240 if big else 180)
        rounded_rect(draw, (bx_, by_, bx_ + bw_, by_ + bh_), r=12,
                     fill=(255, 251, 235), outline=(251, 191, 36))

        label = "SUSPICIOUS"
        lw = int(draw.textlength(label, font=F_H3 if big else F_SMALL_B)) + 30
        lh = 40 if big else 30
        rounded_rect(draw, (bx_ + 16, by_ + 16, bx_ + 16 + lw, by_ + 16 + lh),
                     r=lh // 2, fill=AMBER)
        fnt = F_H3 if big else F_SMALL_B
        draw.text((bx_ + 30, by_ + 16 + (lh - (fnt.size if hasattr(fnt, "size") else 16)) // 2 - 2),
                  label, fill=(255, 255, 255), font=fnt)

        if big:
            draw.text((bx_ + 16, by_ + 80),
                      "This page may not be safe.",
                      fill=INK, font=F_H2)
            draw.text((bx_ + 16, by_ + 130),
                      "It is asking for your password, and\nthe web address looks wrong.",
                      fill=INK, font=F_BODY_B)
            draw.text((bx_ + 16, by_ + 200),
                      "When in doubt, click \"Go back\".",
                      fill=ORANGE, font=F_BODY_B)
        else:
            draw.text((bx_ + 16, by_ + 62), "Risk score: 58 / 100", fill=INK, font=F_BODY_B)
            draw.text((bx_ + 16, by_ + 92),
                      "Caution — suspicious signals detected.",
                      fill=INK, font=F_SMALL)
            draw.text((bx_ + 16, by_ + 116),
                      "Consider going back.",
                      fill=MUTED, font=F_SMALL)

        # button
        btn_y = y + h - (80 if big else 60)
        btn_h = 64 if big else 42
        btn_label = "Take me back" if big else "Go back"
        bfont = F_H3 if big else F_BODY_B
        rounded_rect(draw, (x + 20, btn_y, x + w - 20, btn_y + btn_h), r=12, fill=RED)
        tw = draw.textlength(btn_label, font=bfont)
        draw.text((x + (w - tw) / 2, btn_y + (btn_h - (bfont.size if hasattr(bfont, "size") else 18)) / 2 - 2),
                  btn_label, fill=(255, 255, 255), font=bfont)

    # labels
    draw.text((180, 160), "Standard", fill=INK, font=F_H2)
    draw.text((180, 200), "Default tone + size.", fill=MUTED, font=F_BODY)

    draw.text((780, 160), "Senior Mode", fill=BRAND, font=F_H2)
    draw.text((780, 200), "Bigger buttons, plain language.", fill=MUTED, font=F_BODY)

    draw_popup(180, 260, 380, 480, big=False)
    draw_popup(720, 260, 440, 480, big=True)

    img.save(OUT / "screenshot-4-senior-mode.png", format="PNG", optimize=True)

# ===========================================================================
# Screenshot 5: Options / Settings page
# ===========================================================================
def screenshot_5():
    img, draw = new_canvas()
    banner(img, draw, "Simple, honest settings",
           "100% local detection. No data leaves your browser.")

    # card
    cx0, cy0, cw, ch = 80, 160, W - 160, H - 220
    rounded_rect(draw, (cx0, cy0, cx0 + cw, cy0 + ch), r=16, fill=(255, 255, 255), outline=BORDER)

    # header
    draw.text((cx0 + 32, cy0 + 28), "SafeBrowse AI — Settings", fill=INK, font=F_H1)
    draw.text((cx0 + 32, cy0 + 80),
              "Turn features on or off.  Mark sites you know and trust.",
              fill=MUTED, font=F_BODY)

    # left column: toggles
    lx, ly = cx0 + 32, cy0 + 140
    draw.text((lx, ly), "Protection", fill=INK, font=F_H3)
    toggles = [
        ("Automatically scan pages as you browse", True),
        ("Show in-page warning banner", True),
        ("Block dangerous pages with full-page warning", True),
        ("Senior Mode (bigger text, plainer language)", False),
        ("Aggressive mode (more false positives)", False),
    ]
    for i, (label, on) in enumerate(toggles):
        yy = ly + 48 + i * 52
        # toggle track
        track_col = (59, 130, 246) if on else (203, 213, 225)
        rounded_rect(draw, (lx, yy, lx + 50, yy + 26), r=13, fill=track_col)
        knob_x = lx + 26 if on else lx + 2
        draw.ellipse((knob_x, yy + 2, knob_x + 22, yy + 24), fill=(255, 255, 255))
        draw.text((lx + 70, yy + 3), label, fill=INK, font=F_BODY)

    # right column: trusted domains
    rx, ry_ = cx0 + cw // 2 + 20, cy0 + 140
    draw.text((rx, ry_), "Trusted domains", fill=INK, font=F_H3)
    draw.text((rx, ry_ + 36),
              "These sites are always treated as safe.",
              fill=MUTED, font=F_SMALL)

    # input
    rounded_rect(draw, (rx, ry_ + 78, rx + 340, ry_ + 122), r=8,
                 fill=(255, 255, 255), outline=BORDER)
    draw.text((rx + 14, ry_ + 92), "example.com", fill=MUTED, font=F_BODY)
    rounded_rect(draw, (rx + 352, ry_ + 78, rx + 452, ry_ + 122), r=8, fill=BRAND)
    tw = draw.textlength("Add", font=F_BODY_B)
    draw.text((rx + 352 + (100 - tw) / 2, ry_ + 90), "Add", fill=(255, 255, 255), font=F_BODY_B)

    # list
    domains = ["paypal.com", "chase.com", "microsoft.com", "apple.com"]
    for i, d in enumerate(domains):
        yy = ry_ + 140 + i * 48
        rounded_rect(draw, (rx, yy, rx + 452, yy + 40), r=8, fill=SLATE_BG, outline=BORDER)
        draw.ellipse((rx + 14, yy + 14, rx + 26, yy + 26), fill=GREEN)
        draw.text((rx + 40, yy + 10), d, fill=INK, font=F_BODY)
        draw.text((rx + 400, yy + 10), "Remove", fill=RED, font=F_SMALL_B)

    # footer strip
    fx, fy = cx0 + 32, cy0 + ch - 70
    rounded_rect(draw, (fx, fy, cx0 + cw - 32, fy + 50), r=10,
                 fill=(240, 253, 244), outline=(134, 239, 172))
    draw.text((fx + 16, fy + 14),
              "Privacy: all scanning runs locally. No telemetry, no account, no tracking.",
              fill=(21, 128, 61), font=F_BODY_B)

    img.save(OUT / "screenshot-5-settings.png", format="PNG", optimize=True)

# ---------------------------------------------------------------------------
if __name__ == "__main__":
    screenshot_1()
    screenshot_2()
    screenshot_3()
    screenshot_4()
    screenshot_5()
    for p in sorted(OUT.glob("screenshot-*.png")):
        print(p.name, p.stat().st_size)
