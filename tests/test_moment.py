#!/usr/bin/env python3
"""Tests for _tools/moment.py, in a throwaway copy of the site.   python3 tests/test_moment.py"""
import base64, datetime, json, os, re, shutil, struct, sys, tempfile, xml.dom.minidom

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(REPO, "_tools"))
import moment  # noqa: E402

failed = 0


def ok(cond, what):
    global failed
    failed += not cond
    print(("PASS " if cond else "FAIL ") + what)


def seg(m, body):
    return bytes([0xFF, m]) + struct.pack(">H", len(body) + 2) + body


# a camera's JPEG in outline: its notes say which way is up (6) and where it was taken, and a second picture hangs after the end
exif = b"Exif\0\0II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0\x06\0\0\0\0\0\0\0GPS 38.80 -75.09"
scan = b"\xff\xda\0\x02ab\xff\0cd\xff\xd0ef\xff\xd9"
jpeg = b"\xff\xd8" + seg(0xE0, b"JFIF\0") + seg(0xE1, exif) + seg(0xE1, b"http://ns.adobe.com/xap/1.0/\0GPS") + seg(0xE2, b"ICC_PROFILE\0x") + \
    seg(0xE2, b"MPF\0GPS") + seg(0xFE, b"GPS") + seg(0xDB, b"q") + scan + b"\xff\xd8" + seg(0xE1, b"Exif GPS") + b"\xff\xd9"
out = moment.clean(jpeg, "image/jpeg")
ok(b"GPS" not in out and out.endswith(scan), "a JPEG loses its place, comments and hidden second picture, not its picture")
ok(b"ICC_PROFILE" in out and b"JFIF" in out and seg(0xDB, b"q") in out, "and keeps its colours")
ok(moment.orientation(out[out.index(b"Exif\0\0") + 6:]) == 6, "and which way is up")
chunk = lambda k, b: k + struct.pack("<I", len(b)) + b + b"\0" * (len(b) & 1)  # noqa: E731
webp = chunk(b"VP8X", b"\x2c" + b"\0" * 9) + chunk(b"VP8 ", b"picture") + chunk(b"EXIF", b"GPS") + chunk(b"XMP ", b"GPS!")
out = moment.clean(b"RIFF" + struct.pack("<I", len(webp) + 4) + b"WEBP" + webp, "image/webp")
ok(b"GPS" not in out and b"picture" in out and out[20] == 0x20 and struct.unpack("<I", out[4:8])[0] == len(out) - 8, "so does a WebP")
png = lambda k, b: struct.pack(">I", len(b)) + k + b + b"crc!"  # noqa: E731
out = moment.clean(b"\x89PNG\r\n\x1a\n" + png(b"IHDR", b"x" * 13) + png(b"eXIf", b"GPS") + png(b"tEXt", b"GPS") + png(b"IDAT", b"picture") + png(b"IEND", b""), "image/png")
ok(b"GPS" not in out and b"picture" in out and out.endswith(png(b"IEND", b"")), "and a PNG")

poly = {"polygon": [[.1, .1], [.5, .1], [.5, .6], [.1, .6]]}
doc = {"schema": "photo-annotations/1", "image": {"name": "x.jpg", "width": 400, "height": 300, "dataUrl": "data:image/jpeg;base64," + base64.b64encode(jpeg).decode()},
       "photo": {"title": "Kate’s <b>Day</b> & \"more\"", "note": "# Top\nHello *there* [[2.1]] [[A]] [[99]]\n- one\n- two\n\n1. first\n> said <script>alert(1)</script>"},
       "regions": [dict(poly, id="a", label="First", note="x"), dict(poly, id="b", label="Second", note=""),
                   {"id": "c", "label": "Inside", "parent": "b", "box": [.2, .2, .1, .1], "note": "[site](https://example.com/?a=1&b=2)"},
                   {"id": "g", "label": "Group", "group": True, "note": "together", "ellipse": [.5, .5, .2, .1]}, {"id": "p", "label": "", "point": [.9, .01], "note": "dot"}]}
tmp = tempfile.mkdtemp(prefix="moment-")
try:
    for f in ("index.html", "index.xml"):
        shutil.copy(os.path.join(REPO, f), tmp)
    shutil.copytree(os.path.join(REPO, "moments"), os.path.join(tmp, "moments"))
    moment.ROOT = tmp
    get = lambda p: open(os.path.join(tmp, p), encoding="utf-8").read()  # noqa: E731
    before = {p: get(p) for p in ("index.html", "index.xml", "moments/index.html")}
    saved = os.path.join(tmp, "page.html")
    with open(saved, "w", encoding="utf-8") as f:
        f.write('<p>x</p><script type="application/json" id="embedded-data">%s</script>' % json.dumps(doc).replace("<", "\\u003c"))
    slug, _ = moment.make(moment.load(saved), "About & so on", date=datetime.date(2027, 1, 2))
    page, listing, feed = get("moments/%s/index.html" % slug), get("moments/index.html"), get("index.xml")
    ok(slug == "kates-b-day-b-more", "makes an address from the title")
    ok(re.findall(r'<span class="n">([^<]+)', page) == ["A", "1", "2", "2.1", "3"], "numbers details as the app does")
    ok('href="#d2-1">Inside</a>' in page and 'href="#dA">Group</a>' in page and "[[99]]" in page, "links lead to their details")
    ok("<script>alert" not in page and "<b>Day" not in page and "Kate’s &lt;b&gt;Day" in page, "words can't become code")
    ok("<ul>\n<li>one</li>\n<li>two</li>\n</ul>\n<ol>\n<li>first</li>\n</ol>\n<blockquote>" in page and 'href="https://example.com/?a=1&amp;b=2"' in page, "lists, quotes and links")
    posts = moment.between(listing, "POSTS")
    ok(posts.index(slug) < posts.index("one-last-walk") and "one-last-walk" not in moment.between(get("index.html"), "LATEST MOMENT"), "goes first in the list and on the front page")
    ok(len(xml.dom.minidom.parseString(feed.encode()).getElementsByTagName("item")) == 2, "and in the feed")
    moment.make(doc, "Changed", date=datetime.date(2027, 1, 2))
    ok(get("moments/index.html").count('<article class="tile">') == 2 and "Changed" in get("moments/index.html") and get("index.xml").count("<item>") == 2, "again replaces it, without a second copy")
    ok(get("moments/one-last-walk-at-cape-henlopen/index.html").count("<svg class=\"photo\"") == 1 and
       moment.between(before["moments/index.html"], "POSTS").strip() in get("moments/index.html"), "other posts are untouched")
    try:
        moment.make({"image": doc["image"]}, "x", slug="../up")
        ok(False, "a strange address is refused")
    except SystemExit:
        ok(True, "a strange address is refused")
finally:
    shutil.rmtree(tmp, ignore_errors=True)
print("ALL PASS" if not failed else "%d FAILED" % failed)
sys.exit(1 if failed else 0)
