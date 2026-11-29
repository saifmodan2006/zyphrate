"""Generate raster assets from the source mark's geometry."""

from pathlib import Path
from shutil import copyfile
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/branding"
PUBLIC = ROOT / "apps/web/public/brand"
MOBILE = ROOT / "apps/mobile/assets"
MARK_SIZE = 56
STROKES = (
    ("#635bff", ((14, 7), (53, 7), (19, 46), (13, 46), (36, 18), (4, 18))),
    ("#00d9e8", ((20, 21), (29, 19), (14, 40), (32, 35), (53, 35), (43, 49), (2, 49))),
)


def svg(width, wordmark=None):
    paths = []
    for color, points in STROKES:
        coordinates = " ".join(f"{x},{y}" for x, y in points)
        paths.append(f'  <polygon points="{coordinates}" fill="{color}"/>')
    if wordmark:
        paths.append(
            f'  <text x="70" y="41" fill="{wordmark}" font-family="Geist,Arial,sans-serif" '
            'font-size="38" font-weight="700" letter-spacing="-2">Zyphrate</text>'
        )
    body = "\n".join(paths)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {MARK_SIZE}" '
        f'role="img" aria-label="Zyphrate">\n{body}\n</svg>\n'
    )


def mark(canvas, x, y, size):
    layer = ImageDraw.Draw(canvas)
    scale = size / MARK_SIZE
    for color, points in STROKES:
        layer.polygon(
            [(round(x + a * scale), round(y + b * scale)) for a, b in points],
            fill=color,
        )


def icon(size, padding=0, opaque=False):
    image = Image.new("RGBA", (size * 3, size * 3), "#080d19" if opaque else (0, 0, 0, 0))
    mark(image, padding * 3, padding * 3, (size - 2 * padding) * 3)
    return image.resize((size, size), Image.Resampling.LANCZOS)


for name in ("favicon.svg", "logo-symbol.svg", "logo-dark.svg"):
    (SOURCE / name).write_text(svg(MARK_SIZE), encoding="utf-8")
for name in ("favicon.svg", "logo-symbol.svg"):
    copyfile(SOURCE / name, PUBLIC / name)
for name, color in [
    ("logo.svg", "#f5f7ff"),
    ("logo-horizontal.svg", "#f5f7ff"),
    ("logo-light.svg", "#141e35"),
]:
    (SOURCE / name).write_text(svg(232, color), encoding="utf-8")

for target, size, padding, opaque in [
    ("apple-touch-icon.png", 180, 0, True),
    ("icon-192.png", 192, 0, False),
    ("icon-512.png", 512, 0, False),
    ("maskable-icon.png", 512, 92, True),
    ("android-icon.png", 1024, 100, True),
    ("ios-icon.png", 1024, 100, True),
]:
    image = icon(size, padding, opaque)
    if opaque:
        image = image.convert("RGB")
    image.save(SOURCE / target)
    if target not in ("android-icon.png", "ios-icon.png"):
        image.save(PUBLIC / target)
for root in (SOURCE, PUBLIC):
    icon(64).save(root / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
copyfile(SOURCE / "ios-icon.png", MOBILE / "icon.png")
icon(512, 100).save(MOBILE / "adaptive.png")

social = Image.new("RGB", (1200, 630), "#080808")
draw = ImageDraw.Draw(social)
draw.rounded_rectangle((42, 42, 1157, 587), radius=26, fill="#121212", outline="#333330", width=2)
for x in range(750, 1130, 36):
    draw.line((x, 75, x, 550), fill="#252523")
for y in range(76, 550, 36):
    draw.line((746, y, 1120, y), fill="#252523")
for points, color in [
    ([(710, 215), (822, 215), (883, 154), (955, 154), (1020, 218), (1125, 218)], "#d6e682"),
    ([(700, 365), (784, 365), (855, 436), (969, 436), (1030, 375), (1125, 375)], "#a9bde1"),
]:
    draw.line(points, fill=color, width=4)
    for x, y in points[2:5]:
        draw.ellipse((x - 6, y - 6, x + 6, y + 6), fill=color)
mark(social, 92, 86, 70)
draw.text((179, 98), "Zyphrate", fill="#f2f2ee", font=ImageFont.load_default(42))
draw.text((87, 216), "Know your", fill="#f2f2ee", font=ImageFont.load_default(83))
draw.text((87, 316), "connection.", fill="#f2f2ee", font=ImageFont.load_default(83))
draw.text((93, 470), "Speed tests and network diagnostics", fill="#aaaaa7", font=ImageFont.load_default(28))
social.save(SOURCE / "og-image.png")
social.save(PUBLIC / "og-image.png")

preview = Image.new("RGB", (1280, 640), "#080808")
draw = ImageDraw.Draw(preview)
mark(preview, 61, 87, 63)
draw.text((142, 100), "Zyphrate", fill="#f2f2ee", font=ImageFont.load_default(33))

headline = ImageFont.load_default(72)
draw.text((60, 213), "Know your", fill="#f2f2ee", font=headline)
draw.text((60, 290), "connection.", fill="#d6e682", font=headline)
draw.text((64, 421), "Speed tests and network diagnostics", fill="#aaaaa7", font=ImageFont.load_default(25))

with Image.open(ROOT / "docs/screenshots/speed-test.png") as screenshot:
    # Frame the measured result and test configuration at social-card scale.
    screen = screenshot.convert("RGB").crop((250, 92, 1419, 846))
screen.thumbnail((668, 456), Image.Resampling.LANCZOS)
x, y = 548, (preview.height - screen.height) // 2
shape = (x - 5, y - 5, x + screen.width + 4, y + screen.height + 4)
draw.rounded_rectangle(shape, radius=15, fill="#151515", outline="#383833", width=2)
mask = Image.new("L", screen.size)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, screen.width - 1, screen.height - 1), radius=11, fill=255)
preview.paste(screen, (x, y), mask)
preview.save(SOURCE / "github-social-preview.png", optimize=True)
