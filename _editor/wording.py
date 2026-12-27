"""Finds the wording in app/index.html, and in the website's own pages, with exact source positions, and changes one piece at a time.

The app is one file, and it exports copies of its own source, so nothing may be marked up in the page to make it editable.
Instead this reads the source and lists every piece of wording it can be sure about:

  html    words in the markup                        <button>Share</button>
  attr    tooltips, labels, placeholders, the search description
  js      whole sentences and labels in the script   toast('Nothing to save yet')
  tpl     words between tags in the script's HTML    `<p>Photos stay here.</p>`
  sample  the sample story in <script id="sample-data">

Everything else is code. `skeleton` is the file with all of that wording taken out: if it is the same before and after, only
words changed. That one comparison is what protects the self-export, the embedded-data tag, the file format and the script.
"""
import html, json, re

TOKEN = re.compile(
    r"<!--.*?-->|<script\b[^>]*>.*?</script\s*>|<style\b.*?</style\s*>|<![^>]*>"
    r"|</?[a-zA-Z](?:[^>\"']|\"[^\"]*\"|'[^']*')*>", re.S | re.I)
ATTR = re.compile(r'([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*"([^"]*)"')
WORD_ATTRS = ("title", "aria-label", "placeholder", "alt")
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
SECTION = re.compile(r"/\* -{6,} (.+?) -{6,} \*/")
# What is sent to AI models is tuned and tested, so it changes with the code. Word's names for its styles are not wording.
LOCKED_SECTIONS = ("prompts", "Word (.docx), built in the browser")
SAMPLE_OPEN = '<script type="application/json" id="sample-data">'
SAMPLE_FIELD = re.compile(r'"(title|section|label|note)":("(?:[^"\\]|\\.)*")')
LETTERS = re.compile(r"[^\W\d_]{2,}")

# (class or id found around the words, what Daniel calls that place). First match wins, innermost element first.
PLACES = (("welcome", "Welcome page"), ("story", "Story"), ("menubar", "Menus"), ("top", "Top bar"), ("stage", "Photo area and toolbar"),
          ("tab-notes", "Notes panel"), ("tab-read", "Read all"), ("tab-prompts", "Prompts tab"),
          ("tab-data", "Data tab"), ("side", "Notes panel"), ("pad", "Writing pad"))


class Problem(Exception):
    """Something to tell the person, in plain words."""


def norm(s):
    return re.sub(r"\s+", " ", s or "").strip()


# ------------------------------------------------------------------ JavaScript
REGEX_AFTER_WORD = {"return", "typeof", "case", "in", "of", "delete", "void", "throw", "new", "else", "do", "yield", "await"}


def js_tokens(src, i, end):
    """Comments, strings, template text and regular expressions between i and end: (kind, start, end, group).
    Template text comes in pieces, one for each stretch between ${...}; pieces of one template share a group."""
    out, stack, group = [], [], [0]
    prev = ""     # the last piece of code seen: a word, or one character

    def template(i, g):
        """From just inside a backtick, or just after a closing ${...}, to the next ${ or the closing backtick."""
        a = i
        while i < end:
            c = src[i]
            if c == "\\":
                i += 2
            elif c == "`":
                out.append(("tpl", a, i, g))
                return i + 1, False
            elif src.startswith("${", i):
                out.append(("tpl", a, i, g))
                return i + 2, True
            else:
                i += 1
        raise Problem("The script has a template that never ends.")

    while i < end:
        c = src[i]
        if c.isspace():
            i += 1
        elif src.startswith("//", i):
            j = src.find("\n", i, end)
            j = end if j < 0 else j
            out.append(("comment", i, j, 0))
            i = j
        elif src.startswith("/*", i):
            j = src.index("*/", i, end) + 2
            out.append(("comment", i, j, 0))
            i = j
        elif c in "'\"":
            j = i + 1
            while src[j] != c:
                if src[j] == "\n" or j >= end:
                    raise Problem("The script has a piece of text that never ends.")
                j += 2 if src[j] == "\\" else 1
            out.append(("str", i + 1, j, 0))
            i, prev = j + 1, "x"
        elif c == "`":
            group[0] += 1
            i, inside = template(i + 1, group[0])
            if inside:
                stack.append(group[0])
                prev = "{"
            else:
                prev = "x"
        elif c == "{":
            stack.append(None)
            i, prev = i + 1, "{"
        elif c == "}":
            g = stack.pop() if stack else None
            if g is None:
                i, prev = i + 1, "}"
            else:
                i, inside = template(i + 1, g)
                if inside:
                    stack.append(g)
                    prev = "{"
                else:
                    prev = "x"
        elif c == "/" and (prev == "" or prev in REGEX_AFTER_WORD or (len(prev) == 1 and prev in "(,=:[!&|?{};+-*%~^<>")):
            j, cls = i + 1, False
            while src[j] != "/" or cls:
                if src[j] == "\n":
                    raise Problem("The script could not be read near: " + src[i:i + 40])
                if src[j] == "\\":
                    j += 1
                elif src[j] == "[":
                    cls = True
                elif src[j] == "]":
                    cls = False
                j += 1
            j += 1
            while j < end and src[j].isalpha():
                j += 1
            out.append(("regex", i, j, 0))
            i, prev = j, "x"
        else:
            m = re.compile(r"[\w$]+").match(src, i, end)
            if m:
                i, prev = m.end(), m.group(0) if not m.group(0)[0].isdigit() else "x"
                if len(prev) == 1:
                    prev = "x"
            else:
                i, prev = i + 1, c
    if stack:
        raise Problem("The script has a bracket that never closes.")
    return out


JS_ESC = {"n": "\n", "t": "\t", "r": "\r", "b": "\b", "f": "\f", "v": "\v", "0": "\0"}


def js_value(raw):
    def one(m):
        x = m.group(1)
        if x[0] in "ux" and len(x) > 1:
            return chr(int(x.strip("ux{}"), 16))
        return JS_ESC.get(x, "" if x == "\n" else x)
    return re.sub(r"\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)", one, raw, flags=re.S)


# code that compares, looks up or styles with a string, rather than showing it
CODE_BEFORE = re.compile(r"(?:[=!]==?|\bcase|\$\$?\(|querySelector(?:All)?\(|closest\(|matches\(|getElementById\(|\bfont\s*=|"
                         r"className\s*[+]?=|classList\.\w+\(|setAttribute\(|\w[\])]?\[|Listener\(|execCommand\(|split\(|"
                         r"includes\(|startsWith\(|endsWith\(|indexOf\(|getItem\(|setItem\()\s*$")


def prose(text):
    """Is this a sentence or a label someone reads, and not a class list, a selector or a style?"""
    if re.search(r"[{}<>;=#\\`|$]|\b\d+(px|em|%)|::|^\W*$|\w\(\w*\)|https?:|\bsans-serif\b", text):
        return False
    words = LETTERS.findall(text)
    if len(words) < 2 or " " not in text.strip():
        return False
    return bool(re.match(r"\s*[“\"'(]?[A-Z0-9]", text)) or len(words) >= 4


# ------------------------------------------------------------------ scanning
def is_site_page(src):
    return '<script type="application/json" id="embedded-data">' not in src


def place(stack, site=False):
    if site:
        return "This page"
    names = [n for el in reversed(stack) for n in ([el["id"]] + el["cls"]) if n]
    for key, label in PLACES:
        if key in names:
            return label
    return "Dialogs and other"


def html_runs(src, a, b):
    """Words between tags in src[a:b], which is HTML: (start, end), without the spaces around them."""
    pos = a
    for m in list(TOKEN.finditer(src, a, b)) + [None]:
        stop = m.start() if m else b
        raw = src[pos:stop]
        if raw.strip():
            yield pos + len(raw) - len(raw.lstrip()), stop - (len(raw) - len(raw.rstrip()))
        if m:
            pos = m.end()


def scan(src):
    """Every piece of wording, in source order: {id, kind, s, e, text, place, tag?}. A page of the website has no app script."""
    items = []

    def add(kind, s, e, text, where, **more):
        # the top and foot are the same on every page, so they are not changed on one page alone
        if site and {"header", "footer"} & {el["name"] for el in stack}:
            return
        items.append(dict({"kind": kind, "s": s, "e": e, "text": text, "place": where}, **more))

    stack, pos, script, site = [], 0, None, is_site_page(src)
    for m in TOKEN.finditer(src):
        raw = src[pos:m.start()]
        if raw.strip() and stack:
            s, e = pos + len(raw) - len(raw.lstrip()), m.start() - (len(raw) - len(raw.rstrip()))
            names = [el["name"] for el in stack]
            text = norm(html.unescape(src[s:e]))
            # keyboard keys, drawn letters, and the no-JavaScript notice the app replaces in shared pages are not offered
            if LETTERS.search(text) and not {"kbd", "svg", "output"} & set(names) and not any(el["id"] == "plain" for el in stack):
                where = "Browser tab and search results" if "head" in names else place(stack, site)
                add("html", s, e, text, where)
        pos, tok = m.end(), m.group(0)
        low = tok[:8].lower()
        if low.startswith("<script"):
            if tok.startswith(SAMPLE_OPEN):
                for f in SAMPLE_FIELD.finditer(src, m.start(), m.end()):
                    add("sample", f.start(2), f.end(2), json.loads(f.group(2)), "Sample story", field=f.group(1))
            elif re.match(r"<script>", tok) and len(tok) > 2000:
                script = (m.start() + len("<script>"), m.end() - len("</script>"))
                scan_script(src, script[0], script[1], add)
            continue
        if tok.startswith("<!") or low.startswith("<style"):
            continue
        if tok.startswith("</"):
            name = re.match(r"</\s*([a-zA-Z0-9]+)", tok).group(1).lower()
            for i in range(len(stack) - 1, -1, -1):
                if stack[i]["name"] == name:
                    del stack[i:]
                    break
            continue
        name = re.match(r"<([a-zA-Z0-9]+)", tok).group(1).lower()
        attrs = {k.lower(): v for k, v in ATTR.findall(tok)}
        el = {"name": name, "id": attrs.get("id", ""), "cls": attrs.get("class", "").split()}
        if name == "meta":
            if attrs.get("name") == "description" or attrs.get("property") in ("og:title", "og:description"):
                a = re.search(r'\bcontent="([^"]*)"', tok)
                what = {"description": "Search description"}.get(attrs.get("name"), "Shown when the link is shared")
                add("attr", m.start() + a.start(1), m.start() + a.end(1), norm(html.unescape(a.group(1))),
                    "Browser tab and search results", tag=what)
        else:
            for a in ATTR.finditer(tok):
                if a.group(1).lower() in WORD_ATTRS and LETTERS.search(a.group(2)):
                    add("attr", m.start() + a.start(2), m.start() + a.end(2), norm(html.unescape(a.group(2))),
                        place(stack + [el], site), tag={"title": "tooltip", "placeholder": "hint in an empty box"}.get(
                            a.group(1).lower(), "read aloud by screen readers"))
        if name not in VOID and not tok.endswith("/>"):
            stack.append(el)
    if not script and not site:
        raise Problem("The app's script was not found in app/index.html.")
    for n, it in enumerate(items):
        it["id"] = n
    return items


def scan_script(src, a, b, add):
    toks = js_tokens(src, a, b)
    is_html = {}
    for kind, s, e, g in toks:
        if kind == "tpl" and re.search(r"</?[a-z][^>]*>?", src[s:e]):
            is_html[g] = True
    section = "start"
    inside = {}      # template group -> are we in the middle of a tag or a style block when its next piece starts?
    for kind, s, e, g in toks:
        raw = src[s:e]
        if kind == "comment":
            m = SECTION.match(raw)
            if m:
                section = m.group(1)
            continue
        if kind == "regex" or section in LOCKED_SECTIONS:
            continue
        where = "Help and privacy" if section == "help" or "showPrivacy" in src[src.rfind("\n", a, s):s] else \
            "Messages and dialogs: " + section
        if kind == "str":
            if CODE_BEFORE.search(src[max(a, s - 40):s - 1]) or re.match(r"['\"]\s*(===?|!==?|\]|\.split|\.includes)", src[e:e + 12]):
                continue
            text = js_value(raw)
            if prose(text) and "\n" not in text:
                add("js", s, e, text, where)
        elif is_html.get(g):
            state, pos = inside.get(g, ""), s
            # walk the piece by hand: it can start or stop inside a tag, where there are no words, only code
            while pos < e:
                if state == "tag":
                    m = re.compile(r"[^>]*>").match(src, pos, e)
                    if not m:
                        break
                    pos, state = m.end(), ""
                elif state in ("style", "kbd"):     # styles, and the names of keys
                    j = src.find("</" + state, pos, e)
                    if j < 0:
                        break
                    pos, state = j, ""
                else:
                    j = src.find("<", pos, e)
                    stop = e if j < 0 else j
                    run = src[pos:stop]
                    text = norm(html.unescape(js_value(run)))
                    if len(LETTERS.findall(text)) and prose_run(text):
                        add("tpl", pos + len(run) - len(run.lstrip()), stop - (len(run) - len(run.rstrip())), text, where)
                    if j < 0:
                        pos = e
                    elif src.startswith(("<style", "<kbd"), j):
                        state = "style" if src[j + 1] == "s" else "kbd"
                        pos = j + 4
                    else:
                        pos, state = j + 1, "tag"
            inside[g] = state


def prose_run(text):
    return not re.search(r"[{}`\\$]|^[\W\d]*$", text) and len(text) > 1


# ------------------------------------------------------------------ changing
def skeleton(src, items=None):
    """The file with every piece of wording taken out: all that is left is code."""
    out, pos = [], 0
    for it in (scan(src) if items is None else items):
        out.append(src[pos:it["s"]])
        out.append("\x00%s\x00" % it["kind"])
        pos = it["e"]
    out.append(src[pos:])
    return "".join(out)


def encode(it, raw, new):
    kind = it["kind"]
    if kind == "html":
        return html.escape(new, quote=False)
    if kind == "attr":
        return html.escape(new, quote=True)
    if kind == "sample":
        return json.dumps(new, ensure_ascii=False).replace("</", "<\\/")
    if re.search(r"[<>`\\]|\$\{", new):
        raise Problem("These words sit inside the app's code, so they can't contain < > ` \\ or ${. Try other characters.")
    if kind == "tpl":
        return html.escape(new, quote=False)
    return re.sub(r"(['\"])", r"\\\1", new)


def change(src, item_id, old, new):
    """The source with one piece of wording changed, or a Problem. Nothing but that piece can differ."""
    items = scan(src)
    it = items[item_id] if isinstance(item_id, int) and 0 <= item_id < len(items) else None
    if not it or it["text"] != old:
        raise Problem("Not saved. The app changed on disk since this list was loaded. Reload and try again.")
    new = new.replace("\r\n", "\n").strip() if it["kind"] == "sample" else norm(new)
    if it["kind"] == "js":      # the script joins some pieces together, so the spaces at their ends matter
        new = old[:len(old) - len(old.lstrip())] + new + old[len(old.rstrip()):]
    if not new.strip():
        raise Problem("Wording can't be left empty. Removing a piece of the app is a code change; ask Claude.")
    if re.search(r"[\x00-\x08\x0b-\x1f\u2028\u2029]", new):
        raise Problem("That text has an invisible control character in it. Type it again instead of pasting it.")
    if new == old:
        return src, it, new
    if it["kind"] == "sample":
        missing = sample_links(src, new)
        if missing:
            raise Problem("There is no detail %s in the sample, so the link [[%s]] would go nowhere." % (missing[0], missing[0]))
    out = src[:it["s"]] + encode(it, src[it["s"]:it["e"]], new) + src[it["e"]:]
    try:
        after = scan(out)
        same = skeleton(out, after) == skeleton(src, items) and len(after) == len(items) and all(
            a["text"] == (new if a["id"] == item_id else b["text"]) for a, b in zip(after, items))
    except Problem:
        same = False
    if not same:
        raise Problem("Not saved. The app would no longer read those words as wording (for example, a label needs to keep "
                      "at least two words). Try it phrased another way, or ask Claude.")
    return out, it, new


def sample_data(src):
    a = src.index(SAMPLE_OPEN) + len(SAMPLE_OPEN)
    return json.loads(src[a:src.index("</script>", a)])


def sample_links(src, text):
    """[[n]] links in a sample note that point at no detail. Only plain numbers: the sample has no groups."""
    count = len(sample_data(src)["regions"])
    return [n for n in re.findall(r"\[\[(\d+)\]\]", text) if not 1 <= int(n) <= count]
