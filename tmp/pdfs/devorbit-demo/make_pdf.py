from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import Image
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph


ROOT = Path(__file__).resolve().parent
SCREENS = ROOT / 'screens'
OUTPUT = ROOT.parents[2] / 'output' / 'pdf' / 'DevOrbit-Product-Demo.pdf'
WIDTH, HEIGHT = 1080, 760
MARGIN = 42
INK = '#202139'
BODY = '#41435E'
MUTED = '#575B79'
ACCENT = '#5A34AF'
ACCENT_LIGHT = '#EFE8FF'
PAPER = '#F9F9FD'
RULE = '#DCDDEB'
DARK = '#141326'

for font_name, file in {'Regular': 'segoeui.ttf', 'Semibold': 'seguisb.ttf', 'Bold': 'segoeuib.ttf', 'Light': 'segoeuil.ttf'}.items():
    pdfmetrics.registerFont(TTFont(font_name, str(Path('C:/Windows/Fonts') / file)))

sections = {
    'The workspace': 'Today, guest mode, search, notifications, and account shortcuts',
    'Learning plans': 'Discover, start, author, import, and publish a schedule',
    'Tech Feed & Reels': 'Read, browse, save stories, and find community events',
    'Coding & roadmaps': 'Practice tracking, provider sync, solution versions, and learning paths',
    'Personal learning': 'Notes, spaced review, analytics, and guided AI help',
    'Explore & build': 'GitHub discovery, learning resources, and the project board',
    'Developer community': 'Profiles, friendships, timed battles, and XP rankings',
    'Account & settings': 'Registration, recovery, preferences, and guest progress transfer',
    'Mobile walkthrough': 'Navigation, plans, practice, revision, and Reel controls',
    'Live demo setup': 'Local launch, service configuration, and the development stack',
}


def item(section, title, summary, images, cue='', *, layout='single'):
    if isinstance(images, str):
        images = [(images, '')]
    return {'section': section, 'title': title, 'summary': summary, 'images': images, 'cue': cue, 'layout': layout}


pages = [
    item('The workspace', 'Today brings your learning together',
         'Start with a daily focus list, your pinned plan, due reviews, and recent learning activity.', 'today',
         'Show the next unchecked task, then use Open plan workspace or View analytics to follow the same activity into another screen.'),
    item('The workspace', 'Guest mode and light appearance',
         'Guests can explore and start a learning routine with browser-local progress. Appearance is available from the workspace header and account menu.', 'guest-light',
         'Open the workspace as a guest and switch appearance. The first sign-in screen explains where guest progress is stored.'),
    item('The workspace', 'Search across the workspace',
         'Search workspace pages by name to jump between tools without finding the matching item in the navigation.', 'search',
         'Use the search button or Ctrl+K and enter “plan”. Pick a result or press Escape to close the dialog.'),
    item('The workspace', 'Notifications and account shortcuts',
         'The top bar opens friend and battle updates, account settings, appearance controls, and sign-out.',
         [('notifications', 'Notifications'), ('account-menu', 'Account menu')],
         'Use a notification to open its related screen. Mark all read clears the unread indicator.', layout='menus'),

    item('Learning plans', 'My plans and the curated catalog',
         'Keep track of enrolled plans or use topic, duration, difficulty, and daily effort filters to choose a new one.',
         [('plans-mine', 'My plans'), ('plans-discover', 'Discover plans')],
         'The catalog ships with 8 starter plans and 519 tasks. Resume returns to the plan pinned to Today.', layout='duo'),
    item('Learning plans', 'Preview a plan before enrolling',
         'Inspect the day-by-day schedule, estimated effort, task types, and linked resources before starting.', 'plan-preview',
         'Use the day calendar to preview a later topic, then choose Start this plan.'),
    item('Learning plans', 'Work through an active plan',
         'The plan workspace shows the current day, scheduled work, checklist progress, and access to other days.', 'plan-active',
         'Check a task and return to Today. Flexible plans allow editing earlier days. In Drip plans, earlier days are read-only.'),
    item('Learning plans', 'Pin, export, or clone a plan',
         'Plan options contain the learning goal, mode, resources, pinning, schedule export, and cloning.', 'plan-options',
         'Export the schedule as JSON, or clone it to start a private draft with the same learning structure.'),
    item('Learning plans', 'Build and edit a learning plan',
         'Set the category, level, learning goal, and mode. Build the schedule one day at a time with individual activities and estimates.', 'plan-builder',
         'Choose Flexible or Drip and add a new topic day to the schedule.'),
    item('Learning plans', 'Edit daily tasks and resources',
         'Reorder or duplicate days, add tasks and source links, and check the total time planned for the day.', 'plan-builder-schedule',
         'Add a Study or Practice task and attach a relevant workspace screen or resource URL.'),
    item('Learning plans', 'Private drafts and publication management',
         'The Created by me view contains private drafts, a JSON import entry point, and published plans you can manage.', 'plan-drafts',
         'Download the import template, or open a private draft to continue editing.'),
    item('Learning plans', 'Review a JSON plan import',
         'A DevOrbit plan file opens in a preview editor where you can inspect its schedule before saving it as a private draft.', 'plan-import',
         'Choose a DevOrbit JSON export and select Preview import. Save only when the schedule looks right.'),
    item('Learning plans', 'Browse and open community plans',
         'Discover schedules shared by other developers and open a public plan to inspect its schedule and the creator’s reflection.',
         [('plan-community', 'Community gallery'), ('plan-public', 'Public plan and creator reflection')],
         'Open Plan options on a public plan to see its source, author notes, and cloning options.', layout='duo'),
    item('Learning plans', 'Publish a completed plan',
         'After completing a plan, a signed-in user can publish its schedule with a reflection about what worked.', 'plan-publish',
         'The confirmation previews the public scope. Personal notes and learning records stay in the workspace.'),
    item('Learning plans', 'Report a public plan',
         'A signed-in viewer can submit a reason through the Report plan form on a public schedule.', 'plan-report',
         'Use a demo-only reason if you’re demonstrating the form against a test environment.'),

    item('Tech Feed & Reels', 'Tech Feed and article previews',
         'Discover stories by topic and publisher, open an in-app preview, and keep the original source at hand.', 'feed',
         'Expand a headline and show mark read, bookmark, like, copy link, and hide actions.'),
    item('Tech Feed & Reels', 'Filter by source and find events',
         'Filter the feed to Heap Heap Hurray to surface its upcoming events alongside articles, with links to the event hub.', 'feed-events',
         'Open the events section and point out the Live or Cached badges near the source filters.'),
    item('Tech Feed & Reels', 'Latest and Trending discovery views',
         'Latest is the chronological view. Trending surfaces popular stories. Both keep the same search and source controls.',
         [('feed-latest', 'Latest'), ('feed-trending', 'Trending')],
         'Switch the view without losing track of the source and reading actions.', layout='duo'),
    item('Tech Feed & Reels', 'Saved and read lists',
         'Use Saved to return to bookmarked stories and Read to see completed reading. Discovery also has For you, Latest, and Trending views.',
         [('feed-saved', 'Saved articles'), ('feed-read', 'Reading history')],
         'Bookmark a story or mark it read, then open the corresponding list.', layout='duo'),
    item('Tech Feed & Reels', 'Tech Reels reading view',
         'Browse a sequence of short story previews. Like, save, share, or open the original source from the reading rail.', 'reels',
         'Move to the next story with the arrow control or from the focused article viewer. Mobile gestures and sheets are shown later.'),

    item('Coding & roadmaps', 'LeetCode practice tracker',
         'Review linked LeetCode totals by difficulty and keep a personal journal of practice across providers.', 'coding',
         'Filter the tracker by topic, difficulty, or status and open a problem to log an attempt.'),
    item('Coding & roadmaps', 'NeetCode collections and saved problems',
         'Switch between Blind 75, NeetCode 150, NeetCode 250, NeetCode All, and Core Skills. Starred problems are collected under Saved.',
         [('coding-neetcode', 'NeetCode tracker'), ('coding-saved', 'Saved problems')],
         'Switch collections and compare the problem list. Matching LeetCode and NeetCode records share status where their problem IDs match.', layout='duo'),
    item('Coding & roadmaps', 'Sync provider progress and submissions',
         'Connect an account, sync linked LeetCode progress, or use the browser extension for submission history and available accepted code. Sanitized HAR imports are also available.', 'coding-sync',
         'Open Platform links and sync, then expand the extension and capture options to show the available import paths.'),
    item('Coding & roadmaps', 'Review full history sync results',
         'The status view reports submissions processed and the number of problems with accepted source code available.', 'coding-sync-complete',
         'Use the counts to explain the sync result, then open an individual problem to review its history. The figures shown are illustrative.'),
    item('Coding & roadmaps', 'Log an attempt and compare techniques',
         'The problem screen includes provider links, a bookmark, difficulty and progress, personal attempts, and a versioned solution panel.', 'coding-problem',
         'Enter time spent, confidence, and a short lesson. Keep each attempt distinct from saved solution versions.'),
    item('Coding & roadmaps', 'Edit a syntax-highlighted solution',
         'The editor stores code, language, complexity, explanation, and edge cases as a new personal version.', 'coding-editor',
         'Open Edit from a saved version and show how the complexity and reasoning fields sit alongside the code.'),
    item('Coding & roadmaps', 'Open accepted code and attempt history',
         'View available accepted LeetCode code next to personal versions. The history distinguishes personal logs from synced outcomes.',
         [('coding-accepted', 'Accepted solution version'), ('coding-history', 'Attempt and submission history')],
         'Choose Accepted on LeetCode in the version menu, then show the accepted, wrong-answer, and time-limit outcomes in the history.', layout='coding-duo'),
    item('Coding & roadmaps', 'NeetCode roadmaps by collection',
         'Explore topic prerequisites and problem groups with progress from the practice tracker shown inside the roadmap.', 'roadmap-neetcode',
         'Open a topic and use its linked problem or Sync practice shortcut.'),
    item('Coding & roadmaps', 'Core Skills beyond algorithms',
         'The Core Skills collection brings SQL, machine learning, and design patterns into the same learning roadmap.', 'roadmap-core',
         'Switch to Core Skills and open a topic to inspect the relevant problem group.'),
    item('Coding & roadmaps', 'DSA patterns and engineering paths',
         'Use the DSA topic map to see suggested prerequisites, or browse engineering tracks for broader skills beyond coding interviews.',
         [('roadmap-dsa', 'DSA pattern map'), ('roadmap-engineering', 'Engineering paths')],
         'Open a pattern to show its description and connected problems. Switch to Engineering paths to discuss the wider learning catalog.', layout='duo'),

    item('Personal learning', 'Knowledge Vault and note editor',
         'Search private notes and keep an explanation, example, source, and trade-offs together. Turn a saved note into a flashcard.',
         [('vault', 'Knowledge Vault'), ('vault-editor', 'Edit a private note')],
         'Open a note and point out Make flashcard and Export notes.', layout='full-duo'),
    item('Personal learning', 'Daily Revision and spaced review',
         'Recall the answer before revealing it, then rate how well you remembered it to schedule the next review.',
         [('revision-due', 'Recall prompt'), ('revision-rating', 'Answer and confidence ratings')],
         'Reveal the answer and show Again, Hard, Good, and Easy.', layout='duo'),
    item('Personal learning', 'Flashcard library, history, and editor',
         'Browse all cards, see past ratings and due dates, or create a card with its own question, answer, and topic.',
         [('revision-all', 'All flashcards'), ('revision-history', 'Review history'), ('revision-editor', 'New flashcard')],
         'Use Review history to explain how a rating changes the next due date.', layout='trio'),
    item('Personal learning', 'Growth Analytics',
         'See activity, logged time, streaks, and completed plan tasks over 7, 30, or 90 days.', 'analytics',
         'Choose a date range, show the activity grid and event list, then point out Export activity.'),
    item('Personal learning', 'AI Mentor with teaching modes',
         'Ask for technical explanations, article help, coding hints, code feedback, or revision assistance. The form shows where submitted text is sent.', 'mentor',
         'Show a structured hint with a small code example. The pictured reply is sample data. Live replies require Cloudflare Workers AI.'),

    item('Explore & build', 'Find repositories on GitHub',
         'Search public repositories by topic and language. Results show language, license, recency, and saved status.', 'github',
         'Search for a topic, inspect a result, and use Save to start a personal collection.'),
    item('Explore & build', 'Organize saved repositories',
         'Add a repository to one or more collections and pin it. Filter saved repositories by collection from the same screen.', 'github-collections',
         'Edit a saved repository, select a collection, and show how pins stay at the top of the list.'),
    item('Explore & build', 'Learning Library and resource entry',
         'Browse curated references or add a custom resource with a type, link, notes, and progress state.',
         [('library', 'Library and progress'), ('library-edit', 'Add a resource')],
         'Set a resource to In progress, then open Add resource to show what can be saved.', layout='full-duo'),
    item('Explore & build', 'Build Projects and capture evidence',
         'Track projects through Backlog, In progress, and Completed. Keep a goal, evidence link, and reflection with each project.',
         [('projects', 'Project board'), ('projects-edit', 'Edit project')],
         'Open a project, add a repository or evidence URL, and show how status controls its board column.', layout='full-duo'),

    item('Developer community', 'Discover developers and manage friends',
         'Find people by name, handle, or stack. The Friends tab shows accepted connections and shortcuts for profiles and challenges.',
         [('friends-discover', 'Developer discovery'), ('friends-list', 'Accepted friends')],
         'Search for a stack, then open a friend’s profile or start an invitation from Challenge.', layout='duo'),
    item('Developer community', 'Requests and blocked accounts',
         'Accept or decline incoming requests, cancel outgoing requests, and review accounts you have blocked.',
         [('friends-requests', 'Incoming and outgoing requests'), ('friends-blocked', 'Blocked accounts')],
         'Use a sample account pair to show both request directions without affecting real relationships.', layout='duo'),
    item('Developer community', 'Your profile and a public profile',
         'Choose a handle, describe your work, and control visibility and ranking participation. Public profiles can list published plans.',
         [('profile-own', 'Profile and privacy settings'), ('profile-public', 'Public developer profile')],
         'Show the visibility and ranking controls in Your profile, then open a public profile as a viewer.', layout='profile-duo'),
    item('Developer community', 'Battle Arena and match history',
         'Invite a friend to a timed Tech Quiz, Bug Hunt, or System Design challenge and track the match in history.', 'battle-arena',
         'Select a mode and point out the match history. Coding Duel is shown as unavailable and requires an isolated judge.'),
    item('Developer community', 'Battle invitation and ready lobby',
         'The invitee accepts or declines. The lobby shows readiness and starts the timed round when both participants are ready.',
         [('battle-invite', 'Incoming invitation'), ('battle-lobby', 'Ready lobby')],
         'For a live match, use two verified demo accounts in separate browser contexts.', layout='duo'),
    item('Developer community', 'Timed challenge in progress',
         'Both players answer the same challenge within the time limit. Submitting locks the answers until results are ready.', 'battle-active',
         'Select responses to enable Submit final answers. The time remaining appears above the questions.'),
    item('Developer community', 'Battle results and answer review',
         'See the result, each player’s score, and the explanations for the correct responses.', 'battle-result',
         'After both players finish, compare the results and open the answer explanations.'),
    item('Developer community', 'Leaderboards and XP breakdown',
         'Compare overall, weekly, and friends rankings. The XP panel explains eligible reading, revision, and contested battle activity.',
         [('leaderboard', 'Overall rankings'), ('leaderboard-weekly', 'Weekly rankings'), ('leaderboard-friends', 'Weekly friends rankings')],
         'Switch the ranking scope and point out the personal breakdown. External coding progress contributes to personal learning.', layout='ranking-trio'),

    item('Account & settings', 'Sign in or register',
         'Use an email account or an enabled identity provider. Guests with saved activity see where progress stays before they sign in.',
         [('login', 'Sign in'), ('register', 'Create account')],
         'Point out the guest entry link and the explanation that eligible progress can be reviewed after sign-in.', layout='auth-duo'),
    item('Account & settings', 'Email verification and password recovery',
         'Registration leads to email confirmation when required. The recovery flow sends a reset link and opens a form to choose a new password.',
         [('verify', 'Check your email'), ('forgot', 'Request a reset'), ('reset', 'Set a new password')],
         'Show each application screen with a test account. Provider emails and reset-link delivery depend on the configured Auth service.', layout='auth-trio'),
    item('Account & settings', 'Practice connectors',
         'Link LeetCode and NeetCode profiles, open provider pages, or change the linked username.', 'settings-connectors',
         'Link the demo profile, then move to Coding Practice to show the sync entry point.'),
    item('Account & settings', 'Learning preferences and timezone',
         'Set the daily time budget, timezone, experience level, goals, and technology stack.', 'settings-preferences',
         'New account workspaces use the browser’s timezone. An existing account keeps the timezone it saved.'),
    item('Account & settings', 'Guest progress transfer and account data',
         'A signed-in user can review eligible records from this browser, confirm the copy, export learning data, or manage account deletion when enabled.', 'settings-account',
         'Open Review guest progress and read the counts before confirming. The browser copy remains available, and records already in the account are skipped.'),
    item('Account & settings', 'Confirm the guest copy',
         'After the copy completes, a confirmation appears and the preview clears when every eligible record has been copied.', 'settings-account-after',
         'From the confirmation, open My plans, Knowledge Vault, or Coding Practice to find the imported records.'),
    item('Account & settings', 'About DevOrbit',
         'The About tab describes the product’s purpose and the learning workflow it brings together.', 'settings-about',
         'Use this screen for product context, or return to Today to continue the walkthrough.'),

    item('Mobile walkthrough', 'Today, navigation, and plans on mobile',
         'The bottom navigation keeps Today, Plans, Practice, and Reels accessible. More opens the rest of the workspace.',
         [('mobile-today', 'Today'), ('mobile-more', 'More navigation'), ('mobile-plans', 'Plan workspace')],
         'Open More, then return to the active plan and move through its daily tasks.', layout='mobile'),
    item('Mobile walkthrough', 'Practice, recall, and Reels on mobile',
         'Use the compact practice tracker, review a flashcard, or read a single story with a touch-friendly action rail.',
         [('mobile-coding', 'Practice'), ('mobile-revision', 'Daily Revision'), ('mobile-reels', 'Tech Reels')],
         'Show how mobile retains the same learning progress and reader actions as desktop.', layout='mobile'),
    item('Mobile walkthrough', 'Mobile Reel preview and controls',
         'Separate sheets expose the story preview, source actions, and browsing filters without crowding the viewer.',
         [('mobile-reel-preview', 'Read preview'), ('mobile-reel-actions', 'Story actions'), ('mobile-reel-browse', 'Browse reels')],
         'Open the preview, then open More story actions and Browse reels to show the available controls.', layout='mobile'),
]


def color(value):
    return HexColor(value)


def text(pdf, value, x, y, size=14, font='Regular', fill=INK):
    pdf.setFillColor(color(fill))
    pdf.setFont(font, size)
    pdf.drawString(x, y, value)


def right(pdf, value, x, y, size=12, font='Regular', fill=MUTED):
    pdf.setFillColor(color(fill))
    pdf.setFont(font, size)
    pdf.drawRightString(x, y, value)


def paragraph(pdf, value, x, top, width, *, size=14, leading=19, fill=BODY, font='Regular', limit=None):
    style = ParagraphStyle('copy', fontName=font, fontSize=size, leading=leading, textColor=color(fill))
    block = Paragraph(escape(value), style)
    _, box = block.wrap(width, HEIGHT)
    if limit and box > limit:
        raise ValueError(f'Text overflow ({box}>{limit}): {value}')
    block.drawOn(pdf, x, top - box)
    return box


def rect(pdf, x, y, width, height, fill, stroke=None, radius=0):
    pdf.setFillColor(color(fill))
    if stroke:
        pdf.setStrokeColor(color(stroke))
    if radius:
        pdf.roundRect(x, y, width, height, radius, stroke=bool(stroke), fill=1)
    else:
        pdf.rect(x, y, width, height, stroke=bool(stroke), fill=1)


def opening(pdf, section, title, summary):
    rect(pdf, 0, 0, WIDTH, HEIGHT, PAPER)
    text(pdf, 'DEVORBIT', MARGIN, HEIGHT - 35, 11, 'Bold', ACCENT)
    text(pdf, 'PRODUCT DEMO', MARGIN + 78, HEIGHT - 35, 10, 'Semibold', MUTED)
    right(pdf, section.upper(), WIDTH - MARGIN, HEIGHT - 35, 10, 'Bold', ACCENT)
    pdf.setStrokeColor(color(RULE))
    pdf.line(MARGIN, HEIGHT - 48, WIDTH - MARGIN, HEIGHT - 48)
    text(pdf, title, MARGIN, HEIGHT - 89, 31, 'Bold')
    paragraph(pdf, summary, MARGIN, HEIGHT - 104, WIDTH - 2*MARGIN, size=14, leading=19, limit=38)


def footer(pdf, number, total):
    pdf.setStrokeColor(color(RULE))
    pdf.line(MARGIN, 37, WIDTH - MARGIN, 37)
    text(pdf, 'DEVORBIT  /  SCREEN GUIDE', MARGIN, 20, 9, 'Bold', MUTED)
    text(pdf, 'Sample accounts and activity', MARGIN + 168, 20, 9, 'Regular', MUTED)
    right(pdf, f'{number:02}  /  {total:02}', WIDTH - MARGIN, 20, 9, 'Bold', MUTED)


def cue_strip(pdf, cue):
    rect(pdf, MARGIN, 51, WIDTH - 2*MARGIN, 45, ACCENT_LIGHT, radius=8)
    text(pdf, 'DEMO CUE', MARGIN + 14, 69, 9, 'Bold', ACCENT)
    lines = paragraph(pdf, cue, MARGIN + 97, 87, WIDTH - 2*MARGIN - 116, size=12.3, leading=15, limit=30)
    if lines == 15:
        rect(pdf, MARGIN + 95, 52, WIDTH - 2*MARGIN - 113, 43, ACCENT_LIGHT)
        paragraph(pdf, cue, MARGIN + 97, 80, WIDTH - 2*MARGIN - 116, size=12.3, leading=15, limit=15)


def screenshot(pdf, id_, bounds, crop=None):
    file = SCREENS / (id_ + '.png')
    if not file.is_file():
        raise FileNotFoundError(file)
    with Image.open(file) as source:
        art = source.convert('RGB')
    if crop:
        art = art.crop(tuple(round(value * art.width / 1440) for value in crop))
    image = BytesIO()
    art.save(image, format='JPEG', quality=92, subsampling=0, optimize=True)
    left, bottom, width, height = bounds
    scale = min(width / art.width, height / art.height)
    w, h = scale * art.width, scale * art.height
    x, y = left + (width - w) / 2, bottom + (height - h) / 2
    rect(pdf, x - 1.5, y - 1.8, w + 3, h + 3, '#D3D6E7', radius=10)
    pdf.saveState()
    clip = pdf.beginPath()
    clip.roundRect(x, y, w, h, 8)
    pdf.clipPath(clip, stroke=0, fill=0)
    pdf.drawImage(ImageReader(image), x, y, w, h)
    pdf.restoreState()
    return x, y, w, h


def labeled_shot(pdf, image, box, crop=None):
    key, label = image
    x, y, _, _ = screenshot(pdf, key, box, crop)
    text(pdf, label, x, y - 23, 12, 'Semibold', INK)


def draw_page(pdf, spec):
    opening(pdf, spec['section'], spec['title'], spec['summary'])
    pictures = spec['images']
    layout = spec['layout']
    if layout == 'single':
        screenshot(pdf, pictures[0][0], (MARGIN, 110, WIDTH - 2*MARGIN, 505))
    elif layout == 'mobile':
        for i, image in enumerate(pictures):
            labeled_shot(pdf, image, (MARGIN + 39 + i * 315, 139, 286, 468))
    elif layout == 'auth-trio':
        crops = [(830, 300, 1330, 655), (830, 275, 1330, 686), (830, 270, 1330, 686)]
        for i, (image, crop) in enumerate(zip(pictures, crops)):
            labeled_shot(pdf, image, (MARGIN + i * 337, 181, 322, 393), crop)
    elif layout in ('trio', 'ranking-trio'):
        short = (254, 64, 1420, 510 if layout == 'trio' else 530)
        labeled_shot(pdf, pictures[0], (MARGIN, 385, 483, 216), short)
        labeled_shot(pdf, pictures[1], (MARGIN, 145, 483, 216), short)
        labeled_shot(pdf, pictures[2], (550, 145, 488, 456), (254, 64, 1420, 725))
    elif layout == 'coding-duo':
        labeled_shot(pdf, pictures[0], (MARGIN, 140, 418, 464))
        labeled_shot(pdf, pictures[1], (475, 140, 563, 464))
    else:
        default = (250, 64, 1420, 715)
        crops = {
            'duo': [default, default],
            'full-duo': [default, (250, 64, 1420, 895)],
            'menus': [(920, 1, 1435, 413), (920, 1, 1435, 413)],
            'auth-duo': [(659, 53, 1390, 904), (659, 53, 1390, 904)],
            'profile-duo': [(250, 64, 1420, 765), (83, 51, 1357, 690)],
        }[layout]
        for i, (image, crop) in enumerate(zip(pictures, crops)):
            if image[0] == 'plan-public':
                crop = (80, 80, 1350, 780)
            labeled_shot(pdf, image, (MARGIN + i * 508, 145, 488, 451), crop)
    cue_strip(pdf, spec['cue'])


def draw_cover(pdf):
    rect(pdf, 0, 0, WIDTH, HEIGHT, DARK)
    rect(pdf, 0, 0, 9, HEIGHT, '#A987FF')
    rect(pdf, 48, 692, 185, 27, '#332357', radius=13)
    text(pdf, 'PRODUCT DEMO & SCREEN GUIDE', 58, 702, 9, 'Bold', '#E9DAFF')
    text(pdf, 'DevOrbit', 48, 594, 69, 'Bold', '#FFFFFF')
    paragraph(pdf, 'A developer workspace for learning plans, coding practice, technical reading, and community.',
              52, 558, 291, size=22, leading=29, fill='#D7CBF2', limit=116)
    text(pdf, 'DESKTOP + MOBILE', 54, 369, 10, 'Bold', '#D8C4FF')
    paragraph(pdf, 'A walkthrough for clients and development teams, captured from the running application.',
              54, 351, 269, size=13.5, leading=20, fill='#DBD7E9', limit=60)
    screenshot(pdf, 'today', (355, 125, 681, 530))
    pdf.setStrokeColor(color('#4F4569'))
    pdf.line(53, 100, WIDTH - 48, 100)
    text(pdf, '02 DEC 2026', 54, 73, 9, 'Bold', '#E6DAFA')
    text(pdf, 'App build 7a8a2cc', 54, 55, 10, 'Regular', '#ACA4C2')
    right(pdf, 'Illustrative accounts, activity, and service responses', WIDTH - 48, 60, 10, 'Regular', '#E2D4FA')


def draw_index(pdf, groups, total, screen_count):
    opening(pdf, 'Contents', 'Choose a feature or follow the live demo',
            f'{screen_count} desktop and mobile captures from the current build. Select a section to jump directly to its first screen.')
    for i, (section, (first, last, key)) in enumerate(groups.items()):
        column, row = divmod(i, 5)
        x, y = MARGIN + column * 502, 541 - row * 59
        rect(pdf, x, y, 482, 51, '#FFFFFF', RULE, 8)
        text(pdf, section, x + 13, y + 31, 14, 'Bold')
        paragraph(pdf, sections[section], x + 13, y + 22, 390, size=10.5, leading=13, limit=13)
        right(pdf, f'{first:02}' if first == last else f'{first:02}-{last:02}', x + 468, y + 31, 11, 'Semibold', ACCENT)
        pdf.linkRect('', key, (x, y, x+482, y+51), thickness=0)
    rect(pdf, MARGIN, 65, WIDTH - 2*MARGIN, 198, ACCENT_LIGHT, radius=10)
    text(pdf, 'Suggested walkthrough', MARGIN + 18, 232, 19, 'Bold', INK)
    path = [
        ('Start on Today', 'Show the active plan and one task the learner can complete.'),
        ('Move into Coding Practice', 'Log a sample attempt and compare personal and accepted solution versions.'),
        ('Keep what you learned', 'Create a flashcard from a note, reveal an answer, and open Analytics.'),
        ('Show the community', 'Open Battle Arena and the leaderboard, then finish in mobile Reels.'),
    ]
    for i, (title, body) in enumerate(path):
        x, y = MARGIN + 18 + (i % 2) * 495, 195 - (i // 2) * 61
        text(pdf, title, x, y, 13.5, 'Bold')
        paragraph(pdf, body, x, y - 8, 438, size=12, leading=15, limit=30)
    footer(pdf, 2, total)


def draw_setup(pdf):
    opening(pdf, 'Live demo setup', 'Prepare a reliable live demonstration',
            'The screenshots show the local application with illustrative data. Use a configured demo environment for live provider requests, account flows, and two-player matches.')
    x = MARGIN
    rect(pdf, x, 356, 485, 246, '#FFFFFF', RULE, 10)
    text(pdf, 'Start the application', x+17, 567, 19, 'Bold')
    paragraph(pdf, 'From the repository root, use Node.js 22 and start the web app with its local API.', x+17, 548, 445, size=13, leading=19, limit=38)
    rect(pdf, x+17, 448, 451, 67, DARK, radius=7)
    text(pdf, 'npm ci', x+31, 486, 14, 'Semibold', '#ECE5FF')
    text(pdf, 'npm run dev', x+31, 466, 14, 'Semibold', '#ECE5FF')
    paragraph(pdf, 'Open http://127.0.0.1:5173. Guest mode works with browser storage. The setup section in the repository README covers enabling account services.', x+17, 435, 448, size=13, leading=19, limit=57)
    x = 550
    rect(pdf, x, 356, 488, 246, '#FFFFFF', RULE, 10)
    text(pdf, 'Set up accounts and integrations', x+17, 567, 19, 'Bold')
    entries = [
        ('Supabase Auth + MongoDB', 'Verified accounts, profiles, and their server-stored workspaces.'),
        ('Two demo accounts', 'Separate browser contexts for requests, readiness, and match results.'),
        ('Cloudflare Workers AI', 'Live mentor responses when the service is configured.'),
        ('Practice providers', 'Linked profiles and the extension or HAR flow for deeper imports.'),
    ]
    for i, (name, description) in enumerate(entries):
        y = 531 - i*42
        text(pdf, name, x+17, y, 13.5, 'Bold')
        paragraph(pdf, description, x+17, y-5, 450, size=11.7, leading=14, limit=28)
    rect(pdf, MARGIN, 102, WIDTH - 2*MARGIN, 232, ACCENT_LIGHT, radius=10)
    text(pdf, 'Implementation overview', MARGIN+17, 299, 19, 'Bold')
    stack = [
        ('React + Vite', 'Workspace screens and navigation. Guests use local browser storage.'),
        ('Express REST API', 'Authenticated actions, content adapters, community, and battle lifecycle.'),
        ('Supabase + MongoDB', 'Supabase verifies identity. MongoDB stores workspaces, relationships, and match state.'),
    ]
    for i, (name, description) in enumerate(stack):
        x = MARGIN + 17 + i * 333
        rect(pdf, x, 161, 298, 113, '#FFFFFF', radius=8)
        text(pdf, name, x+12, 244, 13.5, 'Bold', ACCENT)
        paragraph(pdf, description, x+12, 228, 272, size=12, leading=17, limit=51)
    text(pdf, 'Pull requests run the production build, default tests, MongoDB integration, and browser smoke checks.', MARGIN+17, 124, 11, 'Regular', MUTED)


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    pdf = canvas.Canvas(str(OUTPUT), pagesize=(WIDTH, HEIGHT), pageCompression=1)
    pdf.setTitle('DevOrbit Product Demo and Screen Guide')
    pdf.setSubject('Desktop and mobile product demonstration for clients and developers')
    pdf.setAuthor('DevOrbit')
    pdf.setCreator('DevOrbit Demo Documentation')
    total = len(pages) + 3
    groups = {}
    for i, page in enumerate(pages, 3):
        section = page['section']
        first, _, key = groups.get(section, (i, i, f'section-{len(groups)+1}'))
        groups[section] = (first, i, key)
    groups['Live demo setup'] = (total, total, 'live-demo-setup')
    screen_count = len({image[0] for page in pages for image in page['images']})

    pdf.bookmarkPage('cover')
    pdf.addOutlineEntry('Cover', 'cover')
    draw_cover(pdf)
    pdf.showPage()
    pdf.bookmarkPage('contents')
    pdf.addOutlineEntry('Contents', 'contents')
    draw_index(pdf, groups, total, screen_count)
    pdf.showPage()
    for i, page in enumerate(pages, 3):
        first, _, key = groups[page['section']]
        if i == first:
            pdf.bookmarkPage(key)
            pdf.addOutlineEntry(page['section'], key, level=0)
        pdf.bookmarkPage(f'page-{i}')
        pdf.addOutlineEntry(page['title'], f'page-{i}', level=1)
        draw_page(pdf, page)
        footer(pdf, i, total)
        pdf.showPage()
    pdf.bookmarkPage('live-demo-setup')
    pdf.addOutlineEntry('Live demo setup', 'live-demo-setup', level=0)
    draw_setup(pdf)
    footer(pdf, total, total)
    pdf.showPage()
    pdf.save()
    print(f'{OUTPUT} | {total} pages | {screen_count} screens | {OUTPUT.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
