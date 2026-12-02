from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape
import json

from PIL import Image
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph


HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'output' / 'pdf' / 'DevOrbit-Native-Mobile-Design.pdf'
INDEX = json.loads((HERE / 'screens.json').read_text(encoding='utf-8'))
WIDTH, HEIGHT = 1130, 830
PAPER, INK, DEEP = '#F7F8F1', '#192820', '#203B2E'
WHITE, SUB, RULE = '#FFFFFF', '#4E6355', '#D8DED1'
LIME, SAGE, SOFT = '#DEEEA1', '#E1EBDB', '#ECF0DD'
LAV, PEACH = '#ECE7FA', '#F6E4D9'
ACCENT = '#365E42'
FONT_DIR = Path('C:/Windows/Fonts')
for alias, name in {'Body': 'segoeui.ttf', 'Medium': 'seguisb.ttf', 'Display': 'segoeuib.ttf', 'Mono': 'consola.ttf', 'MonoB': 'consolab.ttf'}.items():
    pdfmetrics.registerFont(TTFont(alias, str(FONT_DIR / name)))


def rgb(hex_):
    return HexColor(hex_)


def block(doc, x, y, width, height, fill, stroke=None, round_=0):
    doc.setFillColor(rgb(fill))
    if stroke:
        doc.setStrokeColor(rgb(stroke))
    args = (x, y, width, height)
    if round_:
        doc.roundRect(*args, round_, fill=1, stroke=int(bool(stroke)))
    else:
        doc.rect(*args, fill=1, stroke=int(bool(stroke)))


def label(doc, content, x, y, size=13, font='Body', fill=INK, align='left'):
    doc.setFont(font, size)
    doc.setFillColor(rgb(fill))
    {'left': doc.drawString, 'right': doc.drawRightString, 'center': doc.drawCentredString}[align](x, y, content)


def copy(doc, content, x, top, width, size=13, leading=17, fill=SUB, font='Body', rows=None):
    style = ParagraphStyle('copy', fontName=font, fontSize=size, leading=leading, textColor=rgb(fill))
    para = Paragraph(escape(content), style)
    _, height = para.wrap(width, HEIGHT)
    if rows is not None and height > rows * leading:
        raise ValueError(f'Text overflows {rows} lines: {content}')
    para.drawOn(doc, x, top - height)


def line(doc, x, y, right, fill=RULE):
    doc.setStrokeColor(rgb(fill))
    doc.setLineWidth(.8)
    doc.line(x, y, right, y)


def image(doc, screen_id, x, y, height, rim=DEEP):
    with Image.open(HERE / 'screens' / f'{screen_id}.png') as source:
        photo = source.convert('RGB')
        pixels_width, pixels_height = photo.size
        data = BytesIO()
        photo.save(data, format='JPEG', quality=93, subsampling=0, optimize=True)
    width = height * pixels_width / pixels_height
    block(doc, x - 3, y - 3, width + 6, height + 6, rim, round_=20)
    doc.saveState()
    shape = doc.beginPath()
    shape.roundRect(x, y, width, height, 17)
    doc.clipPath(shape, stroke=0, fill=0)
    doc.drawImage(ImageReader(data), x, y, width, height)
    doc.restoreState()
    return width


def chrome(doc, subtitle, page, total):
    block(doc, 0, 0, WIDTH, HEIGHT, PAPER)
    label(doc, 'DEVORBIT', 44, HEIGHT - 39, 11, 'MonoB', ACCENT)
    label(doc, subtitle.upper(), WIDTH - 44, HEIGHT - 39, 10, 'MonoB', ACCENT, 'right')
    line(doc, 44, HEIGHT - 53, WIDTH - 44)
    line(doc, 44, 37, WIDTH - 44)
    label(doc, 'MOBILE DESIGN CONCEPT', 44, 19, 9.5, 'MonoB', SUB)
    label(doc, f'{page:02} / {total:02}', WIDTH - 44, 19, 9.5, 'MonoB', SUB, 'right')
    if page > 2:
        label(doc, 'Contents', 231, 19, 10, 'Medium', ACCENT)
        doc.linkRect('', 'contents', (225, 13, 282, 32), thickness=0)


def draw_cover(doc):
    block(doc, 0, 0, WIDTH, HEIGHT, DEEP)
    block(doc, 0, 0, 8, HEIGHT, LIME)
    doc.setLineWidth(.75)
    doc.setStrokeColor(rgb('#52704F'))
    doc.saveState()
    doc.translate(1049, 710)
    doc.rotate(-14)
    for i in range(5):
        w, h = 109 + i*31, 41 + i*19
        doc.ellipse(-w, -h, w, h, stroke=1, fill=0)
    doc.restoreState()
    label(doc, 'DEVORBIT', 48, 771, 16, 'MonoB', LIME)
    label(doc, 'Mobile app design', 48, 699, 61, 'Display', WHITE)
    copy(doc, 'A phone-first workspace for making a plan, practicing, and remembering what you learn.',
         51, 670, 766, 19, 25, '#DEE9DA', rows=2)
    label(doc, f'{INDEX["count"]} SCREEN DESIGNS', WIDTH - 48, 772, 11, 'MonoB', '#DFEFBA', 'right')
    for index, (id_, name) in enumerate((('today', 'Today'), ('attempt', 'Quick attempt'), ('flashcard-answer', 'Recall & rate'), ('reels', 'Tech Reels'))):
        x = 48 + index * 273
        image(doc, id_, x, 101, 481, '#ABC19A')
        label(doc, name, x, 74, 13, 'Medium', '#EAF1DC')
    line(doc, 48, 49, WIDTH - 44, '#65836B')
    label(doc, 'CLIENT REVIEW + DEVELOPER HANDOFF', 48, 28, 10, 'MonoB', '#DAE5D6')
    label(doc, 'Interactive concept with sample data', WIDTH - 44, 28, 11, 'Body', '#DAE5D6', 'right')


def draw_index(doc, starts, total):
    chrome(doc, 'Contents', 2, total)
    label(doc, 'A mobile-first learning workflow', 44, 730, 40, 'Display')
    copy(doc, 'Five permanent destinations organize the main work. Search and notifications open from the top bar, and short actions open in focused sheets.',
         46, 711, 1029, 15, 20, SUB, rows=2)
    nav = [('Today','Resume your plan'),('Learn','Plans and reading'),('Practice','Problems and sync'),('Review','Recall and notes'),('Profile','Activity and settings')]
    for i, (name, desc) in enumerate(nav):
        x = 45 + i * 210
        block(doc, x, 600, 200, 70, (SAGE, LAV, SAGE, LIME, PEACH)[i], round_=12)
        label(doc, name, x + 14, 641, 18, 'Display')
        label(doc, desc, x + 14, 620, 11.5, 'Body', SUB)
    label(doc, 'Screen groups', 44, 552, 24, 'Display')
    items = [(g['name'], g['description'], starts[g['name']]) for g in INDEX['groups']]
    items.append(('Implementation notes', 'Design decisions, platform checks, and a suggested walkthrough.', total))
    for i, (name, desc, number) in enumerate(items):
        x = 44 + (i % 2) * 528
        y = 470 - (i // 2) * 99
        block(doc, x, y, 515, 75, WHITE, RULE, 12)
        label(doc, name, x + 15, y + 47, 16, 'Display')
        copy(doc, desc, x + 15, y + 36, 439, 11.8, 15, SUB, rows=2)
        label(doc, str(number).zfill(2), x + 493, y + 46, 12, 'MonoB', ACCENT, 'right')
        doc.linkRect('', 'section-'+str(number), (x,y,x+515,y+75), thickness=0)


def draw_spread(doc, group, screens, page, total):
    chrome(doc, group['name'], page, total)
    heading = ' / '.join(s['name'] for s in screens)
    if pdfmetrics.stringWidth(heading, 'Display', 29) > WIDTH - 90:
        heading = group['name']
    label(doc, heading, 44, 728, 29, 'Display')
    height = 586
    full_width = 318
    gap = 39
    step = full_width + gap
    first = (WIDTH - (len(screens)*full_width+(len(screens)-1)*gap))/2
    for i, screen in enumerate(screens):
        x = first + step*i
        screen_width = height * 392 / 844
        image(doc, screen['id'], x+(full_width-screen_width)/2, 97, height)
        label(doc, screen['name'], x, 73, 13.3, 'Medium')
        copy(doc, screen['note'], x, 66, full_width, 10.3, 13, SUB, rows=2)


def url_label(doc, name, url, x, y):
    label(doc, name, x, y, 11, 'Medium', ACCENT)
    width = pdfmetrics.stringWidth(name, 'Medium', 11)
    doc.linkURL(url, (x, y-3, x+width, y+12), relative=0, thickness=0)


def notes(doc, total):
    chrome(doc, 'Implementation notes', total, total)
    label(doc, 'From screen design to a native app', 44, 731, 40, 'Display')
    copy(doc, 'These screens describe the intended app experience. The companion prototype runs on sample data so teams can evaluate the navigation and decisions before implementation.',
         46, 711, 1025, 15, 20, SUB, rows=2)
    cards = [
        ('Navigation & state', 'Keep separate back stacks for Today, Learn, Practice, Review, and Profile. Restore scroll and filters when switching tabs. Close a sheet back into its original context.', SAGE),
        ('Reach & accessibility', 'Use platform safe areas, scalable text, and screen reader labels. Aim for 44 × 44 pt controls on iOS and 48 × 48 dp on Android. Pair color with labels for completion and status.', LAV),
        ('Account & privacy', 'Offer guest workspace access early. Initialize new account timezones from the device, preserve saved preferences, and preview copyable records before transfer.', PEACH),
        ('Provider workflows', 'Keep full-history LeetCode setup in a desktop browser and show sync results on mobile. Use the platform file picker for approved capture imports. Surface the sender and scope before passing text to AI.', SOFT),
    ]
    for i, (name, desc, tone) in enumerate(cards):
        x, y = 44 + (i % 2) * 528, 528 - (i//2)*128
        block(doc, x, y, 515, 112, tone, round_=13)
        label(doc, name, x+15, y+79, 18, 'Display')
        copy(doc, desc, x+15, y+66, 473, 12.2, 16, SUB, rows=3)
    label(doc, 'Suggested client walkthrough', 44, 357, 23, 'Display')
    milestones = [
        ('Plan a session','Today → Daily plan → Mark complete'),
        ('Log and reflect','Practice → Problem → Log attempt'),
        ('Remember it','Review → Reveal → Review saved'),
        ('Show breadth','Learn → Tech Reels, or Community → Battle Arena'),
    ]
    for i, (heading, detail) in enumerate(milestones):
        x = 44 + (i % 2) * 528
        y = 284 - (i // 2) * 61
        block(doc, x, y, 515, 51, WHITE, RULE, 9)
        label(doc, heading, x+12, y+30, 12.5, 'Display')
        label(doc, detail, x+12, y+13, 11.2, 'Body', SUB)
    line(doc, 44, 184, WIDTH-44)
    label(doc, 'Platform references', 44, 157, 13, 'Display')
    url_label(doc, 'Apple tab bars', 'https://developer.apple.com/design/human-interface-guidelines/tab-bars', 44, 132)
    url_label(doc, 'Apple accessibility', 'https://developer.apple.com/design/human-interface-guidelines/accessibility', 170, 132)
    url_label(doc, 'Android touch targets', 'https://developer.android.com/guide/topics/ui/accessibility/apps', 326, 132)
    url_label(doc, 'WCAG contrast guidance', 'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html', 493, 132)
    copy(doc, 'Implementation review should cover large text, contrast, focus order, restricted network states, and recovery from an interrupted sync.',
         44, 103, 1035, 11.5, 16, SUB, rows=2)


def chunks(screens):
    if len(screens) % 3 == 1 and len(screens) > 3:
        end = len(screens)-4
        return [screens[i:i+3] for i in range(0,end,3)] + [screens[end:end+2], screens[end+2:]]
    return [screens[i:i+3] for i in range(0,len(screens),3)]


def main():
    grouped = [(group, chunks(group['screens'])) for group in INDEX['groups']]
    document = [(group, screens) for group, spreads in grouped for screens in spreads]
    starts = {}
    for i, (group, _) in enumerate(document,3):
        starts.setdefault(group['name'], i)
    total = len(document)+3
    doc = canvas.Canvas(str(OUT),pagesize=(WIDTH,HEIGHT),pageCompression=1)
    doc.setTitle('DevOrbit Native Mobile Design')
    doc.setSubject('Mobile app concept screens and product design handoff')
    doc.setAuthor('DevOrbit')
    doc.setCreator('DevOrbit Mobile Design Review')
    doc.bookmarkPage('cover')
    doc.addOutlineEntry('Cover','cover')
    draw_cover(doc)
    doc.showPage()
    doc.bookmarkPage('contents')
    doc.addOutlineEntry('Contents','contents')
    draw_index(doc, starts, total)
    doc.showPage()
    for i, (group, screens) in enumerate(document,3):
        if starts[group['name']] == i:
            doc.bookmarkPage('section-'+str(i))
            doc.addOutlineEntry(group['name'],'section-'+str(i))
        doc.bookmarkPage('spread-'+str(i))
        doc.addOutlineEntry(' / '.join(s['name'] for s in screens),'spread-'+str(i),level=1)
        draw_spread(doc, group, screens, i, total)
        doc.showPage()
    doc.bookmarkPage('section-'+str(total))
    doc.addOutlineEntry('Implementation notes','section-'+str(total))
    notes(doc,total)
    doc.showPage()
    doc.save()
    print(f'{INDEX["count"]} screen designs across {total} pages. {OUT.stat().st_size:,} bytes.')


if __name__ == '__main__':
    main()
