DARK, LIGHT = "#111111", "#ffffff"
READABLE = 3.0
LINEAR_BELOW = 0.04045


def luminance(colour: str) -> float:
    parts = [int(colour[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    red, green, blue = (
        c / 12.92 if c <= LINEAR_BELOW else ((c + 0.055) / 1.055) ** 2.4 for c in parts
    )
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue


def ink_on(colour: str) -> str:
    return LIGHT if 1.05 / (luminance(colour) + 0.05) >= READABLE else DARK
