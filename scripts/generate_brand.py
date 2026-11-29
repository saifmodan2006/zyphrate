"""Generate raster assets from the source mark's geometry."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/branding"
PUBLIC = ROOT / "apps/web/public/brand"


def mark(canvas, x, y, size):
    layer = ImageDraw.Draw(canvas)
    scale = size / 64

    def point(a, b):
        return (int(x + a * scale), int(y + b * scale))

    layer.rounded_rectangle(
        (*point(1, 1), *point(63, 63)),
        radius=14 * scale,
        fill="#111b30",
        outline="#32425f",
        width=max(1, int(scale)),
    )
    layer.polygon(
        [point(a, b) for a, b in [(14, 16), (50, 16), (39, 27), (28, 27), (20, 35), (9, 35), (28, 16)]],
        fill="#37dce8",
    )
    layer.polygon(
        [point(a, b) for a, b in [(50, 48), (14, 48), (25, 37), (36, 37), (44, 29), (55, 29), (36, 48)]],
        fill="#9e8bff",
    )


def icon(size, padding=0, opaque=False):
    image = Image.new("RGBA", (size * 3, size * 3), "#080d19" if opaque else (0, 0, 0, 0))
    mark(image, padding * 3, padding * 3, (size - 2 * padding) * 3)
    return image.resize((size, size), Image.Resampling.LANCZOS)


for target, size, padding, opaque in [
    ("apple-touch-icon.png", 180, 0, True),
    ("icon-192.png", 192, 0, False),
    ("icon-512.png", 512, 0, False),
    ("maskable-icon.png", 512, 78, True),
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

social = Image.new("RGB", (1200, 630), "#080d19")
draw = ImageDraw.Draw(social)
draw.rounded_rectangle((42, 42, 1157, 587), radius=26, fill="#101727", outline="#253047", width=2)
for x in range(750, 1130, 36):
    draw.line((x, 75, x, 550), fill="#1b2941")
for y in range(76, 550, 36):
    draw.line((746, y, 1120, y), fill="#1b2941")
for points, color in [
    ([(710, 215), (822, 215), (883, 154), (955, 154), (1020, 218), (1125, 218)], "#37dce8"),
    ([(700, 365), (784, 365), (855, 436), (969, 436), (1030, 375), (1125, 375)], "#9e8bff"),
]:
    draw.line(points, fill=color, width=4)
    for x, y in points[2:5]:
        draw.ellipse((x - 6, y - 6, x + 6, y + 6), fill=color)
mark(social, 92, 86, 70)
draw.text((179, 98), "Zyphrate", fill="#f5f7ff", font=ImageFont.load_default(42))
draw.text((87, 216), "Your Internet.", fill="#f5f7ff", font=ImageFont.load_default(83))
draw.text((87, 316), "Understood.", fill="#37dce8", font=ImageFont.load_default(83))
draw.text((93, 470), "Beyond Speed. Into Intelligence.", fill="#a0aec4", font=ImageFont.load_default(28))
social.save(SOURCE / "og-image.png")
social.save(SOURCE / "github-social-preview.png")
social.save(PUBLIC / "og-image.png")
