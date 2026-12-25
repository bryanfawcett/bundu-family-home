"""Paints the scenes behind the widgets into tv/assets/widgets, from the theme
pictures in public/themes (their ORIGINS.md says who made those). Each scene is
painted in the four lights of lib/signage/daylight.ts, with shade where the
words go. Needs Pillow. Usage: python3 tv/scripts/paint-widgets.py"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
THEMES = ROOT / "public/themes"
OUT = ROOT / "tv/assets/widgets"
SAVANNA, FALLS = "african-christmas", "new-year"
# Each theme's own folder is its first light.
FIRST = {SAVANNA: "dusk", FALLS: "night"}
# `--night` in each theme.css, the shade behind words.
NIGHT = {
    "dawn": (0x0D, 0x14, 0x42),
    "day": (0x00, 0x29, 0x66),
    "dusk": (0x1A, 0x00, 0x33),
    "night": (0x1A, 0x00, 0x33),
}


class Scene:
    """A painting of 1920 x 1080, like the themes' own, in one light."""

    def __init__(self, theme, light):
        self.theme, self.light = theme, light
        self.canvas = Image.new("RGBA", (1920, 1080))

    def add(self, name, box=(0, 0, 1920, 1080), frame=None, count=1, alpha=1):
        painted = THEMES / self.theme / self.light / f"{name}.webp"
        if self.light == FIRST[self.theme] or not painted.exists():
            painted = THEMES / self.theme / f"{name}.webp"
        picture = Image.open(painted).convert("RGBA")
        if frame is not None:
            width = picture.width // count
            picture = picture.crop((frame * width, 0, (frame + 1) * width, picture.height))
        x, y, width, height = map(round, box)
        picture = picture.resize((width, height), Image.Resampling.LANCZOS)
        if alpha < 1:
            picture.putalpha(picture.getchannel("A").point(lambda a: round(a * alpha)))
        layer = Image.new("RGBA", self.canvas.size)
        layer.paste(picture, (x, y))
        self.canvas.alpha_composite(layer)

    def save(self, name, window, size, shade):
        """`shade` gives how dark it is behind the words, by the height."""
        x, y, width = window
        height = width * size[1] / size[0]
        picture = self.canvas.resize(
            size, Image.Resampling.LANCZOS, (x, y, x + width, y + height)
        )
        column = Image.new("L", (1, size[1]))
        for row in range(size[1]):
            column.putpixel((0, row), round(255 * between(shade, row / size[1])))
        dark = Image.new("RGBA", size, NIGHT[self.light])
        dark.putalpha(column.resize(size))
        picture.alpha_composite(dark)
        picture.convert("RGB").save(OUT / f"{name}_{self.light}.webp", quality=84, method=6)


def between(stops, at):
    for (a, low), (b, high) in zip(stops, stops[1:]):
        if at <= b:
            return low + (high - low) * (at - a) / (b - a)
    return stops[-1][1]


def is_dark(light):
    return light in ("dusk", "night")


def savanna(light):
    scene = Scene(SAVANNA, light)
    scene.add("sky")
    if is_dark(light):
        scene.add("twinkle", (0, 0, 1896, 362))
    if light in ("dawn", "dusk"):
        scene.add("rays", (650, -104, 1100, 720), alpha=0.7)
    scene.add("cloud-left", (0, 339, 542, 285))
    scene.add("cloud-right", (1310, 147, 610, 462))
    scene.add("glint-a", (0, 663, 1920, 124))
    scene.add("land", (0, 542, 1920, 538))
    return scene


def board(light):
    """The village by the river, and the elephants going past."""
    scene = savanna(light)
    scene.add("acacia-right", (1487, 502, 368, 271))
    scene.add("village", (1390, 680, 441, 211))
    scene.add("elephant", (944, 668, 264, 172), frame=3, count=16)
    scene.add("elephant", (1196, 758, 124, 80), frame=9, count=16)
    scene.add("front", (0, 789, 1920, 236))
    shade = [(0, 0.74), (0.55, 0.62), (0.74, 0.12), (0.85, 0), (1, 0)]
    scene.save("board_wide", (930, 470, 960), (1092, 510), shade)
    scene.save("board_small", (1330, 430, 510), (510, 510), shade)
    scene.save("board", (980, 300, 830), (900, 750), shade)


def weather(light):
    """A baobab under the open sky."""
    scene = savanna(light)
    scene.add("acacia-middle", (453, 590, 255, 190))
    scene.add("baobab", (720, 400, 620, 465))
    scene.add("giraffe", (640, 690, 172, 184), frame=2, count=16)
    scene.add("front", (0, 789, 1920, 236))
    shade = [(0, 0.66), (0.55, 0.52), (0.74, 0.12), (0.85, 0), (1, 0)]
    scene.save("weather_small", (620, 300, 640), (510, 510), shade)
    scene.save("weather", (655, 180, 600), (560, 700), shade)


def countdown(light):
    """The family around the fire, above the falls."""
    scene = Scene(FALLS, light)
    scene.add("sky")
    if is_dark(light):
        scene.add("twinkle", (0, 0, 1896, 362))
    scene.add("falling", (0, 456, 1920, 290))
    scene.add("lip", (0, 424, 1920, 51))
    if light in ("day", "night"):
        scene.add("moonbow", (430, 300, 1100, 560), alpha=0.6)
    scene.add("fog", (0, 548, 1920, 330))
    scene.add("ledge", (0, 656, 1920, 424))
    if light != "day":
        scene.add("glow", (610, 600, 700, 420))
    for name, box in {
        "person-1": (684, 709, 142, 121),
        "person-2": (1109, 706, 124, 122),
        "person-3": (766, 684, 112, 109),
        "person-4": (1043, 687, 116, 104),
        "person-5": (852, 697, 82, 80),
        "person-6": (994, 701, 80, 76),
        "hearth": (910, 807, 101, 42),
    }.items():
        scene.add(name, box)
    scene.add("flame", (905, 686, 110, 150), frame=4, count=12)
    for name, box in {
        "person-7": (713, 757, 130, 117),
        "person-8": (810, 803, 88, 87),
        "person-9": (1023, 802, 92, 88),
        "person-10": (1087, 752, 124, 122),
    }.items():
        scene.add(name, box)
    scene.add("grass", (0, 871, 1920, 125))
    shade = [(0, 0.6), (0.45, 0.5), (0.62, 0.1), (0.75, 0), (1, 0)]
    scene.save("countdown_small", (670, 360, 580), (510, 510), shade)
    scene.save("countdown", (670, 230, 580), (560, 700), shade)


def write(draw, words, at, size, font="noto-sans/600SemiBold/NotoSans_600SemiBold", anchor="la"):
    file = ROOT / f"tv/node_modules/@expo-google-fonts/{font}.ttf"
    draw.multiline_text(at, words, "white", ImageFont.truetype(file, size), anchor)


def preview(name, light, height, title=None):
    """What Android's list of widgets shows, with made-up words, laid out as in
    src/mobile/widgets/layouts.tsx at three pixels to a point."""
    picture = Image.open(OUT / f"{name}_{light}.webp").convert("RGBA")
    top = (picture.height - height) // 2
    picture = picture.crop((0, top, picture.width, top + height))
    draw = ImageDraw.Draw(picture)
    if title:
        mark = Image.open(ROOT / "tv/assets/android/notification.png").convert("RGBA")
        mark = mark.resize((66, 66), Image.Resampling.LANCZOS)
        picture.alpha_composite(mark, (48, 48))
        write(draw, title, (132, 50), 45)
    corners = Image.new("L", picture.size)
    ImageDraw.Draw(corners).rounded_rectangle((0, 0, *picture.size), 72, fill=255)
    picture.putalpha(corners)
    return picture, draw


def keep(picture, name):
    picture.save(OUT / f"{name}_preview.webp", quality=84, method=6)


OUT.mkdir(parents=True, exist_ok=True)
for light in NIGHT:
    board(light)
    weather(light)
    countdown(light)

serif = "noto-serif/700Bold/NotoSerif_700Bold"
picture, draw = preview("board", "dusk", 640, "Gogo")
write(draw, "Lunch at our house on Sunday.\nBring your swimming things!", (48, 134), 54)
keep(picture, "board")
picture, draw = preview("weather", "day", 620, "Harare")
write(draw, "27°", (48, 100), 138, "noto-sans/400Regular/NotoSans_400Regular")
write(draw, "Sunny", (48, 278), 48)
write(draw, "29° / 16°", (48, 340), 42)
keep(picture, "weather")
picture, draw = preview("countdown", "night", 620)
write(draw, "7", (280, 24), 162, serif, "ma")
write(draw, "sleeps to New Year", (280, 230), 48, anchor="ma")
keep(picture, "countdown")
