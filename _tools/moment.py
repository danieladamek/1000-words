#!/usr/bin/env python3
"""Turns a story saved from the app into a post on the Moments page.

  python3 _tools/moment.py "My story-annotated.html" --about "One line for the list."
  python3 _tools/moment.py story.json --about "…" --slug beach-day --date 2026-12-27

The file is a page or a backup saved from the app (Share, then Send a page or Keep a backup). The post is written to
moments/<slug>/, added to the top of the Moments page and the feed, and shown on the front page. Running it again for the same
slug replaces that post. Nothing is published: commit and push as usual.

What a photo carries besides the picture (where it was taken, when, with what) is taken out before it is saved here.
Uses only the Python standard library. The website and the app do not use anything in this folder.
"""
import argparse, base64, datetime, email.utils, html, json, math, os, re, struct, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://1000wordsworth.com"
KINDS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif"}
LINK = re.compile(r"\[\[([A-Z]+(?:\.\d+)*|\d+(?:\.\d+)*)\]\]")
esc = html.escape


def stop(why):
    raise SystemExit("Nothing was written. " + why)


# ------------------------------------------------------------------ reading what the app saved
def load(path):
    with open(path, encoding="utf-8") as f:
        text = f.read()
    m = re.search(r'<script type="application/json" id="embedded-data">(.*?)</script>', text, re.S)
    try:
        doc = json.loads(m.group(1) if m else text)
    except ValueError:
        stop("That file is not a page or a backup saved from the app.")
    if not str((doc.get("image") or {}).get("dataUrl", "")).startswith("data:image/"):
        stop("There is no photo in that file. Save it again with Share, then Send a page.")
    return doc


def tree(regions):
    """The details in reading order with the numbers the app shows: 1, 1.1, 2; groups are A, A.1."""
    by_id = {r["id"]: r for r in regions}

    def parent(r):
        seen, p = {r["id"]}, by_id.get(r.get("parent"))
        q = p
        while q:
            if q["id"] in seen:
                return None
            seen.add(q["id"])
            q = by_id.get(q.get("parent"))
        return p["id"] if p else None

    kids = {}
    for r in regions:
        kids.setdefault(parent(r), []).append(r)
    out = []

    def walk(rs, pre):
        for i, r in enumerate(rs, 1):
            out.append((pre + str(i), r))
            walk(kids.get(r["id"], []), pre + str(i) + ".")

    def letters(i):
        t = ""
        i += 1
        while i > 0:
            i, m = divmod(i - 1, 26)
            t = chr(65 + m) + t
        return t

    first = [r for r in kids.get(None, []) if r.get("group") is True and not r.get("placed")]
    g = z = 0
    for r in first + [r for r in kids.get(None, []) if r not in first]:
        if r.get("group") is True:
            n, g = letters(g), g + 1
        else:
            z += 1
            n = str(z)
        out.append((n, r))
        walk(kids.get(r["id"], []), n + ".")
    # a group made only by selecting details has no words of its own unless some were written
    return [(n, r) for n, r in out if not (r.get("group") and r.get("cluster") and not (r.get("note") or "").strip())]


# ------------------------------------------------------------------ the words
def inline(t, numbers):
    t = esc(t, quote=True)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(^|[\s(])\*([^*\s][^*]*)\*", r"\1<em>\2</em>", t)
    t = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r'<a href="\2" rel="noopener">\1</a>', t)
    return LINK.sub(lambda m: '<a class="xref" href="#%s">%s</a>' % (anchor(m[1]), esc(numbers[m[1]] or m[1])) if m[1] in numbers else m[0], t)


def markdown(src, numbers):
    """The same small Markdown the app shows."""
    out, para, kind = [], [], None

    def flush(end_list=True):
        nonlocal kind
        if para:
            out.append("<p>%s</p>" % "<br>".join(inline(x, numbers) for x in para))
            del para[:]
        if end_list and kind:
            out.append("</%s>" % kind)
            kind = None

    for line in (src or "").replace("\r", "").split("\n"):
        head, quote = re.match(r"(#{1,3})\s+(.*)", line), re.match(r">\s?(.*)", line)
        item = re.match(r"\s*(?:([-*])|\d+[.)])\s+(.*)", line)
        if not line.strip():
            flush()
        elif head:
            flush()
            out.append("<h{0}>{1}</h{0}>".format(len(head[1]) + 2, inline(head[2], numbers)))
        elif re.fullmatch(r"\s*(-{3,}|\*{3,})\s*", line):
            flush()
            out.append("<hr>")
        elif quote:
            flush()
            out.append("<blockquote>%s</blockquote>" % inline(quote[1], numbers))
        elif item:
            want = "ul" if item[1] else "ol"
            flush(end_list=kind != want)
            if not kind:
                out.append("<%s>" % want)
                kind = want
            out.append("<li>%s</li>" % inline(item[2], numbers))
        else:
            if kind:
                flush()
            para.append(line)
    flush()
    return "\n".join(out)


def anchor(n):
    return "d" + n.replace(".", "-")


# ------------------------------------------------------------------ the photo
def orientation(tiff):
    try:
        e = "<" if tiff[:2] == b"II" else ">"
        at = struct.unpack(e + "I", tiff[4:8])[0]
        for i in range(struct.unpack(e + "H", tiff[at:at + 2])[0]):
            tag, _, _, v = struct.unpack(e + "HHIH", tiff[at + 2 + 12 * i:at + 12 + 12 * i])
            if tag == 0x112:
                return v if 1 <= v <= 8 else 1
    except struct.error:
        pass
    return 1


def upright_tag(o):
    """The one fact kept from a camera's notes: which way up the picture is."""
    return b"Exif\0\0MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01" + struct.pack(">H", o) + b"\0\0\0\0\0\0"


def clean(raw, mime):
    """The picture without what the camera wrote into the file: place, time, device, comments."""
    if mime == "image/jpeg":
        if raw[:2] != b"\xff\xd8":
            stop("The photo in that file is damaged.")
        out, i, turn = [], 2, 1
        while i < len(raw) and raw[i] == 0xFF:
            m = raw[i + 1]
            if m == 0xFF:
                i += 1
                continue
            if m == 0xDA:
                break
            n = struct.unpack(">H", raw[i + 2:i + 4])[0]
            part, body = raw[i:i + 2 + n], raw[i + 4:i + 2 + n]
            if m == 0xE1 and body[:6] == b"Exif\0\0":
                turn = orientation(body[6:])
            # kept: JFIF, the colour profile and Adobe's colour flag, without which the colours can be wrong
            if not (0xE0 <= m <= 0xEF or m == 0xFE) or m == 0xE0 or m == 0xEE or m == 0xE2 and body[:11] == b"ICC_PROFILE":
                out.append(part)
            i += 2 + n
        end = raw.rfind(b"\xff\xd9")
        tag = upright_tag(turn)
        keep = b"\xff\xe1" + struct.pack(">H", len(tag) + 2) + tag if turn != 1 else b""
        # phones hang a second picture or a short film after the end mark; both can carry their own notes
        first_end = scan_end(raw, i)
        return b"\xff\xd8" + keep + b"".join(out) + raw[i:first_end or end + 2]
    if mime == "image/png":
        out, i = [raw[:8]], 8
        while i + 8 <= len(raw):
            n, kind = struct.unpack(">I4s", raw[i:i + 8])
            if kind not in (b"eXIf", b"tEXt", b"zTXt", b"iTXt", b"tIME"):
                out.append(raw[i:i + 12 + n])
            i += 12 + n
            if kind == b"IEND":
                break
        return b"".join(out)
    if mime == "image/webp":
        out, i = [], 12
        while i + 8 <= len(raw):
            kind, n = struct.unpack("<4sI", raw[i:i + 8])
            step = 8 + n + (n & 1)
            part = raw[i:i + step]
            if kind == b"VP8X":
                part = part[:8] + bytes([part[8] & ~0x0C]) + part[9:]
            if kind not in (b"EXIF", b"XMP "):
                out.append(part)
            i += step
        body = b"WEBP" + b"".join(out)
        return b"RIFF" + struct.pack("<I", len(body)) + body
    return raw


def scan_end(raw, i):
    """Where the first picture in a JPEG ends. Inside picture data FF is followed by 00 or a restart mark."""
    while True:
        i = raw.find(b"\xff", i)
        if i < 0 or i + 1 >= len(raw):
            return None
        m = raw[i + 1]
        if m == 0xD9:
            return i + 2
        if m == 0 or 0xD0 <= m <= 0xD7:
            i += 2
        elif m == 0xFF:
            i += 1
        else:
            i += 2 + struct.unpack(">H", raw[i + 2:i + 4])[0]


def num(v):
    return ("%.1f" % v).rstrip("0").rstrip(".")


def outline(r, w, h):
    """A detail's outline as an SVG path, drawn as the app draws it, and the box around it."""
    if "polygon" in r:
        pts = [(x * w, y * h) for x, y in r["polygon"]]
        pts = [p for i, p in enumerate(pts) if math.dist(p, pts[(i + 1) % len(pts)]) > .05]
        n = len(pts)
        if n < 3:
            return None
        turn = []
        for i, p in enumerate(pts):
            a, b = pts[i - 1], pts[(i + 1) % n]
            lu, lv = math.dist(a, p), math.dist(p, b)
            u, v = ((p[0] - a[0]) / lu, (p[1] - a[1]) / lu), ((b[0] - p[0]) / lv, (b[1] - p[1]) / lv)
            if u[0] * v[0] + u[1] * v[1] < .45:      # a sharp corner stays sharp
                turn.append((0, 0))
            else:
                k = math.hypot(u[0] + v[0], u[1] + v[1]) or 1
                turn.append(((u[0] + v[0]) / k, (u[1] + v[1]) / k))
        d = "M%s %s" % (num(pts[0][0]), num(pts[0][1]))
        for i, a in enumerate(pts):
            j = (i + 1) % n
            b, k = pts[j], math.dist(a, pts[j]) * .33
            d += "C" + " ".join(num(v) for v in (a[0] + turn[i][0] * k, a[1] + turn[i][1] * k,
                                                 b[0] - turn[j][0] * k, b[1] - turn[j][1] * k, b[0], b[1]))
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        return d + "Z", min(xs), min(ys), max(xs), max(ys)
    if "box" in r:
        x, y, bw, bh = r["box"][0] * w, r["box"][1] * h, r["box"][2] * w, r["box"][3] * h
        return "M%s %sh%sv%sh%sZ" % (num(x), num(y), num(bw), num(bh), num(-bw)), x, y, x + bw, y + bh
    if "ellipse" in r:
        cx, cy, rx, ry = r["ellipse"][0] * w, r["ellipse"][1] * h, r["ellipse"][2] * w, r["ellipse"][3] * h
    elif "point" in r:
        cx, cy, rx = r["point"][0] * w, r["point"][1] * h, max(w, h) * .008
        ry = rx
    else:
        return None
    return "M{0} {1}a{2} {3} 0 1 0 {4} 0a{2} {3} 0 1 0 -{4} 0Z".format(num(cx - rx), num(cy), num(rx), num(ry), num(2 * rx)), cx - rx, cy - ry, cx + rx, cy + ry


def picture(src, w, h, details, title):
    """The photo with its numbers. Each number links to its words, so it works before any script runs, and without one."""
    k, marks = max(w, h) / 1000, []
    for n, r in details:
        o = outline(r, w, h)
        if not o:
            continue
        d, x0, y0, x1, y1 = o
        x, y, rad = (x0 + x1) / 2, (y0 + y1) / 2, 22 * k * (1.3 if len(n) > 2 else 1)
        if min(x1 - x0, y1 - y0) < 5 * rad:      # something small would hide behind its own number, so the number goes above it, or below
            y = y0 - 1.9 * rad if y0 > 3.6 * rad else min(h - 1.7 * rad, y1 + 1.9 * rad)
        marks.append('<a href="#{a}" data-d="{a}" aria-label="{label}"><path class="area" d="{d}"/><g class="pin"><circle cx="{x}" cy="{y}" '
                     'r="{r}" stroke-width="{s}"/><text x="{x}" y="{y}" font-size="{f}">{n}</text></g></a>'.format(
                         a=anchor(n), label=esc("%s, %s" % (n, r.get("label") or "Untitled")), d=d, x=num(x), y=num(y),
                         r=num(rad), s=num(1.5 * k), f=num(19 * k), n=n))
    return ('<svg class="photo" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="group" aria-label="{t}. Choose a number to read about it.">\n'
            '<defs><mask id="cut"><rect width="{w}" height="{h}" fill="#fff"/><path class="hole" d="" fill="#000"/></mask></defs>\n'
            '<image href="{src}" width="{w}" height="{h}"/><rect class="shade" width="{w}" height="{h}" mask="url(#cut)"/><path class="edge" d=""/>\n'
            '{marks}\n</svg>').format(w=w, h=h, t=esc(title), src=src, marks="\n".join(marks))


# ------------------------------------------------------------------ the pages
def read(path):
    with open(os.path.join(ROOT, path), encoding="utf-8", newline="") as f:
        return f.read()


def write(path, text):
    path = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)


def between(text, name, new=None):
    """The part of a page between <!-- NAME --> and <!-- /NAME -->, or the page with that part replaced."""
    a, b = "<!-- %s -->" % name, "<!-- /%s -->" % name
    if text.count(a) != 1 or text.count(b) != 1:
        stop("The %s marks are missing from a page." % name)
    i, j = text.index(a) + len(a), text.index(b)
    return text[i:j] if new is None else text[:i] + "\n" + new + "\n" + text[j:]


def entries(text, slug):
    """The posts already listed, without this one."""
    return [x.strip("\n") for x in re.findall(r"^ *<(?:article|item)\b.*?</(?:article|item)>", text, re.S | re.M) if "/moments/%s/" % slug not in x]


PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Moments · A Thousand Words Worth</title>
<meta name="description" content="{about}">
<link rel="canonical" href="{site}/moments/{slug}/">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{about}">
<meta property="og:type" content="article">
<meta property="og:url" content="{site}/moments/{slug}/">
<meta property="og:image" content="{site}/moments/{slug}/{photo}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="Moments" href="/index.xml">
<link rel="stylesheet" href="/assets/site.css">
<script src="/assets/site.js"></script>
</head>
<body>
<a class="skip" href="#whole">Skip to the story</a>
<!-- HEADER -->{header}<!-- /HEADER -->
<main class="moment">
<div class="moment-photo">
{picture}
</div>
<article class="moment-words">
<h1>{title}</h1>
<p class="date"><time datetime="{date}">{day}</time></p>
<p class="about">{about}</p>
{sections}
<p class="actions"><a class="btn" href="/app/">Tell a story of your own</a> <a href="/moments/">All Moments</a></p>
</article>
</main>
<!-- FOOTER -->{footer}<!-- /FOOTER -->
</body>
</html>
"""


def make(doc, about, slug=None, date=None, title=None):
    photo = doc.get("photo") or {}
    title = title or (photo.get("title") or "").strip() or re.sub(r"\.\w+$", "", doc["image"].get("name") or "")
    if not title:
        stop("The story has no title. Give it one in The Big Picture, or with --title.")
    slug = slug or re.sub(r"[^a-z0-9]+", "-", title.lower().replace("’", "").replace("'", "")).strip("-")
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug):
        stop("Choose an address with --slug, in small letters, numbers and hyphens.")
    date = date or datetime.date.today()
    day = "%s %d, %d" % (date.strftime("%B"), date.day, date.year)
    head, data = doc["image"]["dataUrl"].split(",", 1)
    mime = head[5:].split(";")[0]
    if mime not in KINDS or not head.endswith(";base64"):
        stop("The photo is a kind web pages can't show everywhere (%s)." % mime)
    raw = clean(base64.b64decode(data), mime)
    w, h = doc["image"]["width"], doc["image"]["height"]
    details = tree(doc.get("regions") or [])
    numbers = {n: r.get("label") or "" for n, r in details}
    sections = []
    if (photo.get("note") or "").strip():
        sections.append('<section id="whole">\n<h2>%s</h2>\n%s\n</section>' % (
            esc((photo.get("section") or "").strip() or "The Big Picture"), markdown(photo["note"], numbers)))
    for n, r in details:
        if (r.get("note") or "").strip() or r.get("label"):
            sections.append('<section id="%s">\n<h2><span class="n">%s</span> %s</h2>\n%s\n</section>' % (
                anchor(n), n, esc(r.get("label") or "Untitled"), markdown(r.get("note"), numbers)))
    if not sections:
        stop("There are no words in that file yet.")
    if 'id="whole"' not in sections[0]:
        sections.insert(0, '<section id="whole"></section>')
    listing, front, feed = read("moments/index.html"), read("index.html"), read("index.xml")
    name = "photo." + KINDS[mime]
    where = "/moments/%s/" % slug
    fill = dict(title=esc(title), about=esc(about), slug=slug, site=SITE, date=date.isoformat(), day=day, photo=name)
    page = PAGE.format(header=between(listing, "HEADER").replace(' aria-current="page"', ' aria-current="true"'), footer=between(listing, "FOOTER"),
                       picture=picture(where + name, w, h, details, title), sections="\n".join(sections), **fill)
    tile = ('<article class="tile">\n<a href="{where}" aria-hidden="true" tabindex="-1"><img src="{where}{photo}" alt="" width="{w}" height="{h}" loading="lazy"></a>\n'
            '<div class="tile-body">\n<h3><a href="{where}">{title}</a></h3>\n<p class="date">{day}</p>\n<p>{about}</p>\n'
            '<p class="actions"><a href="{where}">Read</a>{more}</p>\n</div>\n</article>')
    item = ("<item>\n<title>{title}</title>\n<link>{site}{where}</link>\n<guid>{site}{where}</guid>\n<pubDate>{when}</pubDate>\n"
            "<description>{about}</description>\n</item>").format(
                when=email.utils.format_datetime(datetime.datetime(date.year, date.month, date.day, 12, tzinfo=datetime.timezone.utc)), where=where, **fill)
    posts = [tile.format(where=where, w=w, h=h, more="", **fill).replace("h3>", "h2>")] + entries(between(listing, "POSTS"), slug)
    out = os.path.join(ROOT, "moments", slug)
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, name), "wb") as f:
        f.write(raw)
    write("moments/%s/index.html" % slug, page)
    write("moments/index.html", between(listing, "POSTS", "\n".join(posts)))
    write("index.html", between(front, "LATEST MOMENT", tile.format(
        where=where, w=w, h=h, more=' <a href="/moments/">All Moments</a>', **fill)))
    write("index.xml", between(feed, "POSTS", "\n".join([item] + entries(between(feed, "POSTS"), slug))))
    return slug, len(raw)


def main():
    ap = argparse.ArgumentParser(description="Turn a story saved from the app into a Moments post.")
    ap.add_argument("file")
    ap.add_argument("--about", required=True, help="one or two sentences for the list, the front page and shared links")
    ap.add_argument("--slug", help="the end of its address; made from the title if left out")
    ap.add_argument("--title", help="use another title than the photo's")
    ap.add_argument("--date", type=datetime.date.fromisoformat, help="YYYY-MM-DD; today if left out")
    a = ap.parse_args()
    slug, n = make(load(a.file), a.about.strip(), a.slug, a.date, a.title)
    print("Written: moments/%s/. Not published yet." % slug)
    if n > 1500000:
        print("The photo is %.1f MB, which is slow on a phone. Photo, then Adjust size in the app makes it smaller." % (n / 1e6))


if __name__ == "__main__":
    main()
