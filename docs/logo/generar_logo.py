"""Genera el logo de EcoPrint: botella plástica hecha de capas de impresión 3D con una hoja como tapa."""
import math, sys
from PIL import Image, ImageDraw, ImageFont

VERDE, LIMA, BLANCO, MENTA = (31, 122, 77), (198, 241, 53), (255, 255, 255), (241, 248, 243)
S = 4  # supermuestreo para bordes suaves

def simbolo(d, cx, top, h, color, hueco, hoja):
    """Dibuja la botella (alto h) con capas y hoja; hueco = color de las líneas entre capas."""
    k = h / 760
    X = lambda v: cx + v * k
    Y = lambda v: top + v * k
    # hoja (tapa)
    # hoja en forma de lente (dos arcos de círculo) con puntas afiladas
    R, c = 135, math.sqrt(135 ** 2 - 105 ** 2)
    xs = [105 * (i / 30 - 1) for i in range(61)]
    arco = lambda x: math.sqrt(R * R - x * x) - c
    pts = [(x, -arco(x)) for x in xs] + [(x, arco(x)) for x in reversed(xs)]
    a = math.radians(-35)
    d.polygon([(X(x * math.cos(a) - y * math.sin(a) + 25), Y(y * math.cos(a) + x * math.sin(a) + 60)) for x, y in pts], fill=hoja)
    d.line([(X(-30), Y(112)), (X(70), Y(20))], fill=hueco, width=max(1, int(7 * k)))
    # cuello, hombros y cuerpo
    d.rounded_rectangle([X(-62), Y(130), X(62), Y(215)], radius=12 * k, fill=color)
    d.polygon([(X(-62), Y(205)), (X(62), Y(205)), (X(165), Y(320)), (X(-165), Y(320))], fill=color)
    d.rectangle([X(-165), Y(319), X(165), Y(660)], fill=color)
    d.rounded_rectangle([X(-165), Y(560), X(165), Y(760)], radius=70 * k, fill=color)
    # capas de impresión 3D
    for yy in range(370, 740, 62):
        d.rectangle([X(-170), Y(yy), X(170), Y(yy + 13)], fill=hueco)

def icono(n=1024, fondo=VERDE, redondo=True):
    im = Image.new('RGBA', (n * S, n * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if fondo:
        if redondo:
            d.rounded_rectangle([0, 0, n * S, n * S], radius=230 * S, fill=fondo)
        else:
            d.rectangle([0, 0, n * S, n * S], fill=fondo)
    simbolo(d, n * S / 2, n * S * 0.13, n * S * 0.74, BLANCO, fondo or VERDE, LIMA)
    return im.resize((n, n), Image.LANCZOS)

def horizontal():
    W, H = 1600, 500
    im = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([40 * S, 40 * S, 460 * S, 460 * S], radius=100 * S, fill=VERDE)
    simbolo(d, 250 * S, 85 * S, 320 * S, BLANCO, VERDE, LIMA)
    try:
        f1 = ImageFont.truetype('segoeuil.ttf', 150 * S); f2 = ImageFont.truetype('segoeui.ttf', 54 * S)
    except OSError:
        f1 = f2 = ImageFont.load_default()
    x = 530 * S
    for ch in 'ECOPRINT':  # letras espaciadas
        d.text((x, 95 * S), ch, font=f1, fill=VERDE); x += d.textlength(ch, font=f1) + 22 * S
    try:
        f3 = ImageFont.truetype('segoeui.ttf', 36 * S)
    except OSError:
        f3 = f2
    d.text((540 * S, 285 * S), 'E  S  P  E', font=f3, fill=(91, 122, 104))
    d.text((538 * S, 345 * S), 'Recicla, suma, canjea.', font=f2, fill=(31, 122, 77))
    return im.resize((W, H), Image.LANCZOS)

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    icono().save(f'{out}/logo-icono.png')
    horizontal().save(f'{out}/logo-horizontal.png')
    print('ok')


def iconos_app(assets):
    """Íconos de la app Expo: iOS/web, Android adaptativo, splash y favicon."""
    icono(1024, redondo=False).convert('RGB').save(f'{assets}/icon.png')
    n = 512  # Android adaptativo: el símbolo va dentro de la zona segura (66 % central)
    fg = Image.new('RGBA', (n * S, n * S), (0, 0, 0, 0))
    simbolo(ImageDraw.Draw(fg), n * S / 2, n * S * 0.25, n * S * 0.5, BLANCO, VERDE, LIMA)
    fg.resize((n, n), Image.LANCZOS).save(f'{assets}/android-icon-foreground.png')
    Image.new('RGBA', (n, n), VERDE + (255,)).save(f'{assets}/android-icon-background.png')
    m = 432
    mono = Image.new('RGBA', (m * S, m * S), (0, 0, 0, 0))
    simbolo(ImageDraw.Draw(mono), m * S / 2, m * S * 0.25, m * S * 0.5, BLANCO, (0, 0, 0, 0), BLANCO)
    mono.resize((m, m), Image.LANCZOS).save(f'{assets}/android-icon-monochrome.png')
    icono(1024).save(f'{assets}/splash-icon.png')
    icono(1024).resize((48, 48), Image.LANCZOS).save(f'{assets}/favicon.png')


if __name__ == '__main__' and len(sys.argv) > 2 and sys.argv[2] == '--app':
    iconos_app(sys.argv[3])
