#!/usr/bin/env python3
# Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
# No permission is granted to copy, modify, distribute or use this file, in
# whole or in part, without prior written permission from the copyright holder.
# Contact: kishorboll2004@gmail.com

"""Generate the Crosscheck architecture diagram as SVG (rendered to PNG/PDF by Chrome)."""

W, H = 1440, 1000

INK = "#14161a"
SOFT = "#3d434d"
MUTED = "#6b7280"
LINE = "#d8d3c8"
PAPER = "#fbfaf7"
CARD = "#ffffff"
ACCENT = "#1f4ed8"
ACCENT_SOFT = "#eef2fe"
RED = "#b42318"
RED_SOFT = "#fdecea"
GREEN = "#1a7f4b"
GREEN_SOFT = "#e8f5ee"
AMBER = "#9a6206"
AMBER_SOFT = "#fdf3e2"

parts = []
add = parts.append

add(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Helvetica, Arial, sans-serif">')
add(f'<defs>'
    f'<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
    f'<path d="M 0 0 L 10 5 L 0 10 z" fill="{MUTED}"/></marker>'
    f'<marker id="arrowRed" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
    f'<path d="M 0 0 L 10 5 L 0 10 z" fill="{RED}"/></marker>'
    f'</defs>')
add(f'<rect width="{W}" height="{H}" fill="{PAPER}"/>')


def text(x, y, s, size=15, fill=INK, weight="400", anchor="start", spacing=None, family=None):
    extra = f' letter-spacing="{spacing}"' if spacing else ""
    fam = f' font-family="{family}"' if family else ""
    add(f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" font-weight="{weight}" text-anchor="{anchor}"{extra}{fam}>{s}</text>')


def label(x, y, s, fill=MUTED):
    text(x, y, s, size=11, fill=fill, weight="700", spacing="1.6")


def box(x, y, w, h, stroke=LINE, fill=CARD, rx=14):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="1.2"/>')


def arrow(x1, y1, x2, y2, color=MUTED, dashed=False, marker="arrow"):
    dash = ' stroke-dasharray="6 5"' if dashed else ""
    add(f'<path d="M {x1} {y1} L {x2} {y2}" stroke="{color}" stroke-width="1.6" fill="none"{dash} marker-end="url(#{marker})"/>')


# ---- header ---------------------------------------------------------------
text(90, 68, "Crosscheck", size=30, weight="700")
text(90, 96, "One agent answers. A second agent tries to catch it. The answer only survives if it does not.", size=16, fill=SOFT)
text(1350, 68, "ARCHITECTURE", size=11, fill=MUTED, weight="700", anchor="end", spacing="2")
add(f'<line x1="90" y1="118" x2="1350" y2="118" stroke="{LINE}" stroke-width="1.2"/>')

LX, LW = 90, 640

# 1. question
box(LX, 150, LW, 76)
label(LX + 22, 178, "QUESTION")
text(LX + 22, 204, "Something the open web only answers in pieces", size=17, weight="600")

arrow(LX + LW / 2, 226, LX + LW / 2, 258)

# 2. retrieval
box(LX, 258, LW, 104)
label(LX + 22, 286, "RETRIEVAL")
text(LX + 22, 312, "Wikipedia search, five articles, split into passages", size=16, weight="600")
text(LX + 22, 336, "Each passage gets a stable id: P1 to P8. No model has run yet.", size=14, fill=MUTED)

# refusal marker 1
add(f'<circle cx="{LX + LW - 26}" cy="{278}" r="12" fill="{RED_SOFT}" stroke="{RED}" stroke-width="1.2"/>')
text(LX + LW - 26, 283, "1", size=12, fill=RED, weight="700", anchor="middle")

arrow(LX + LW / 2, 362, LX + LW / 2, 394)

# 3. agent 1
box(LX, 394, LW, 118)
label(LX + 22, 422, "AGENT 1  ·  ANSWER")
text(LX + 22, 448, "Sees the passages and nothing else", size=16, weight="600")
text(LX + 22, 472, "Every claim comes back with the id of the passage it used", size=14, fill=MUTED)
text(LX + 22, 492, "and the exact span it copied, word for word.", size=14, fill=MUTED)

# split arrows into the two checks
arrow(LX + 170, 512, LX + 170, 546)
arrow(LX + 470, 512, LX + 470, 546)

# 4a. code check
box(LX, 546, 290, 116)
label(LX + 20, 574, "CHECK 1  ·  CODE")
text(LX + 20, 600, "Is the span in the passage?", size=16, weight="600")
text(LX + 20, 624, "A string check against the cited", size=13.5, fill=MUTED)
text(LX + 20, 642, "text. No model opinion involved.", size=13.5, fill=MUTED)
add(f'<circle cx="{LX + 268}" cy="{566}" r="12" fill="{RED_SOFT}" stroke="{RED}" stroke-width="1.2"/>')
text(LX + 268, 571, "2", size=12, fill=RED, weight="700", anchor="middle")

# 4b. auditor
box(LX + 350, 546, 290, 116)
label(LX + 370, 574, "AGENT 2  ·  AUDITOR")
text(LX + 370, 600, "Does it actually support it?", size=16, weight="600")
text(LX + 370, 624, "One claim and one passage per call.", size=13.5, fill=MUTED)
text(LX + 370, 642, "Verdict: supported, partial, unsupported.", size=13.5, fill=MUTED)
add(f'<circle cx="{LX + 618}" cy="{566}" r="12" fill="{RED_SOFT}" stroke="{RED}" stroke-width="1.2"/>')
text(LX + 618, 571, "3", size=12, fill=RED, weight="700", anchor="middle")

# arrows to policy
arrow(LX + 145, 662, LX + 145, 706)
arrow(LX + 495, 662, LX + 495, 706)

# 5. policy
box(LX, 706, LW, 88, stroke="#c9c2b2")
label(LX + 22, 734, "POLICY  ·  FAIL CLOSED")
text(LX + 22, 760, "One unsupported claim withholds the whole answer", size=16, weight="600")
text(LX + 22, 782, "Not a caveat, not a footnote. The draft is shown, the answer is not given.", size=13.5, fill=MUTED)

# 6. outcomes
chips = [
    ("Verified", GREEN, GREEN_SOFT, "every claim supported"),
    ("Partly supported", AMBER, AMBER_SOFT, "shown, with the verdict visible"),
    ("Withheld", RED, RED_SOFT, "any claim unsupported"),
]
cw, gap = 196, 26
for i, (name, color, soft, note) in enumerate(chips):
    x = LX + i * (cw + gap)
    add(f'<rect x="{x}" y="822" width="{cw}" height="92" rx="12" fill="{soft}" stroke="{color}" stroke-width="1.1" opacity="0.95"/>')
    add(f'<circle cx="{x + 22}" cy="{852}" r="5" fill="{color}"/>')
    text(x + 36, 857, name, size=15, weight="700", fill=color)
    text(x + 20, 886, note, size=12.5, fill=SOFT)

arrow(LX + LW / 2, 794, LX + LW / 2, 820)

# ---- right rail -----------------------------------------------------------
RX = 790
RW = 560
add(f'<rect x="{RX}" y="150" width="{RW}" height="400" rx="16" fill="{CARD}" stroke="{LINE}" stroke-width="1.2"/>')
label(RX + 26, 184, "WHERE IT REFUSES", fill=RED)

refusals = [
    ("1", "Before a model call", "If the question's own words are not in the retrieved text, the request ends here. Nothing is generated, so nothing can be invented."),
    ("2", "When the quote is not there", "The answer agent has to copy its evidence. If the span it cites is not literally in that passage, the claim is unsupported, whatever the auditor would have said."),
    ("3", "When the passage does not carry the claim", "The auditor is told to be strict about numbers, dates, names and units. A rounded figure is partial at best."),
]
y = 214
for num, head, body in refusals:
    add(f'<circle cx="{RX + 40}" cy="{y + 12}" r="12" fill="{RED_SOFT}" stroke="{RED}" stroke-width="1.2"/>')
    text(RX + 40, y + 17, num, size=12, fill=RED, weight="700", anchor="middle")
    text(RX + 66, y + 17, head, size=15, weight="600")
    # wrap body at ~62 chars
    words = body.split()
    lines, cur = [], ""
    for word in words:
        if len(cur) + len(word) + 1 > 66:
            lines.append(cur)
            cur = word
        else:
            cur = (cur + " " + word).strip()
    if cur:
        lines.append(cur)
    for i, ln in enumerate(lines):
        text(RX + 66, y + 40 + i * 20, ln, size=13.5, fill=MUTED)
    y += 40 + len(lines) * 20 + 26

# what the auditor sees
add(f'<rect x="{RX}" y="584" width="{RW}" height="210" rx="16" fill="{ACCENT_SOFT}" stroke="{ACCENT}" stroke-width="1.1"/>')
label(RX + 26, 618, "WHAT THE AUDITOR IS GIVEN", fill=ACCENT)
lines = [
    "One claim.",
    "One passage: the one the claim cites.",
    "Nothing else. Not the question, not the",
    "other claims, not the answer agent's",
    "reasoning, not its confidence.",
]
for i, ln in enumerate(lines):
    text(RX + 26, 646 + i * 24, ln, size=14.5, fill=INK if i < 2 else SOFT, weight="600" if i < 2 else "400")

text(RX + 26, 772, "A verifier that sees the whole answer inherits its framing.", size=13, fill=ACCENT)

# legend / footer
text(RX, 812, "Every arrow is a request boundary.", size=13, fill=MUTED)
text(RX, 834, "Model calls happen in boxes 3 and 4 only; everything above and between is deterministic.", size=13, fill=MUTED)
text(RX, 862, "Crosscheck · built by Nanda Kishor Bollineni", size=12.5, fill=MUTED)

add('</svg>')

svg = "\n".join(parts)
open("/workspace/crosscheck/deliverables/architecture.svg", "w").write(svg)

html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
  @page {{ size: {W}px {H}px; margin: 0; }}
  html, body {{ margin: 0; padding: 0; background: {PAPER}; }}
  svg {{ display: block; }}
</style></head><body>{svg}</body></html>"""
open("/workspace/crosscheck/deliverables/architecture.html", "w").write(html)
print("wrote svg + html", len(svg))
