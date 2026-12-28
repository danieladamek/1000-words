#!/usr/bin/env python3
"""1000 Words Site Editor: changes the wording of 1000wordsworth.com.

A small local program. It shows a page of the site or the app at http://localhost:8040 beside a list of its wording: menus,
buttons, tooltips, help, messages, the sample story, instructions and Moments. Saving writes straight into that page and changes
only the words touched. Publishing commits those pages and pushes the staging branch; Go live copies staging to main, which is the public site.

The sibling of the Sitebuilders for littleorangefish.org (port 8010), the coalition (8020) and atetudes.com (8030). It shares
their server, Undo, Changes and publishing. What is different here, and must stay different:

  - Those sites are pages of words; this is a few pages around an app in one file that exports copies of its own source. So
    the app and the pages are shown exactly as they are, with nothing added, and the words are found in the source instead (wording.py).
  - Only wording can change. Publish compares the file with the last version, with the wording taken out of both: if any code
    differs, it stops. Unfinished work on the app is never published, and never thrown away, from here.

Uses only the Python standard library. The app does not use anything in this folder.

  python3 _editor/editor.py               start the editor
  python3 _editor/editor.py --check       run the pre-publish checks and exit
  python3 _editor/editor.py --no-open     start without opening a browser
  python3 _editor/editor.py --no-switch   start without moving to the staging branch (for testing)
"""
import html, json, os, re, shutil, signal, subprocess, sys, tempfile, threading, time, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import wording  # noqa: E402
from wording import Problem, norm  # noqa: E402

PORT = int(os.environ.get("WORDS_EDITOR_PORT", "8040"))
WORK_BRANCH, LIVE_BRANCH = "staging", "main"
APP = "app/index.html"
TYPES = {".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "application/javascript", ".svg": "image/svg+xml", ".webp": "image/webp",
         ".jpg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".xml": "application/xml"}
OWN_FILES = {"": ("editor.html", "text/html; charset=utf-8"), "editor.js": ("editor.js", "application/javascript"),
             "editor.css": ("editor.css", "text/css")}
LOCK = threading.Lock()
UNDO = []          # {"source": str, "log_len": int}
SWITCH = "--no-switch" not in sys.argv
WHY = ""           # why this folder could not be moved to the staging branch, if it could not


def disk_build():
    """A stamp for the editor's own files as they are on disk right now."""
    names = ("editor.py", "wording.py", "editor.html", "editor.js", "editor.css")
    return str(int(max(os.path.getmtime(os.path.join(HERE, n)) for n in names)))


BUILD = disk_build()   # the version this running editor was started from


# ------------------------------------------------------------------ the pages
def pages():
    """Every page whose wording can change: the app, the front page, the instructions, Moments and each post. Depth of Feel's own page is not one of them."""
    out = [(APP, "The app"), ("index.html", "Front page"), ("instructions/index.html", "Instructions"), ("moments/index.html", "Moments")]
    posts = os.path.join(ROOT, "moments")
    for d in sorted(os.listdir(posts)) if os.path.isdir(posts) else []:
        if os.path.isfile(os.path.join(posts, d, "index.html")):
            m = re.search(r"<h1>(.*?)</h1>", read("moments/%s/index.html" % d), re.S)
            out.append(("moments/%s/index.html" % d, "Moment: " + (html.unescape(m.group(1)) if m else d)))
    out.append(("instructions/depth-of-feel/index.html", "Depth of Feel instructions"))
    return [p for p in out if os.path.isfile(os.path.join(ROOT, p[0]))]


def files():
    return [p for p, _ in pages()]


def page_of(d):
    p = d.get("page") or APP
    if p not in files():
        raise Problem("That page is not part of the site.")
    return p


# ------------------------------------------------------------------ git and files
def git(*args):
    try:
        p = subprocess.run(["git", "-c", "core.quotepath=off"] + list(args), cwd=ROOT, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, timeout=120)
        return p.returncode, p.stdout.decode("utf-8", "replace").rstrip()
    except Exception as ex:
        return 1, str(ex)


def count(spec):
    code, n = git("rev-list", "--count", spec)
    return int(n) if code == 0 and n.isdigit() else None


def log_path():
    code, out = git("rev-parse", "--absolute-git-dir")
    return os.path.join(out if code == 0 else os.path.join(ROOT, ".git"), "1000-words-editor-log.json")


def read(page=APP):
    with open(os.path.join(ROOT, page), encoding="utf-8", newline="") as f:
        return f.read()


def write(text, page=APP):
    """Written beside the file, then swapped in, so a crash can never leave half an app."""
    path = os.path.join(ROOT, page)
    fd, tmp = tempfile.mkstemp(prefix=".index-", dir=os.path.dirname(path))
    with os.fdopen(fd, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    shutil.copymode(path, tmp)
    os.replace(tmp, path)


def saved_version(page=APP):
    """A page as it was in the last saved version."""
    p = subprocess.run(["git", "show", "HEAD:" + page], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60)
    if p.returncode:
        raise Problem("The last saved version could not be read: " + p.stderr.decode("utf-8", "replace"))
    return p.stdout.decode("utf-8")


def load_log():
    try:
        with open(log_path(), encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def save_log(log):
    with open(log_path(), "w", encoding="utf-8") as f:
        json.dump(log, f)


def git_status():
    code, branch = git("rev-parse", "--abbrev-ref", "HEAD")
    _, por = git("status", "--porcelain", "--", *files())
    ahead = count("origin/%s..HEAD" % WORK_BRANCH)
    if ahead is None:      # staging is not on GitHub yet: everything that is not live is waiting
        ahead = count("origin/%s..HEAD" % LIVE_BRANCH)
    return {"branch": branch if code == 0 else "?", "right_branch": branch == WORK_BRANCH or not SWITCH, "why": WHY,
            "changed": bool(por.strip()), "unpushed": ahead or 0,
            "live_behind": count("origin/%s..origin/%s" % (LIVE_BRANCH, WORK_BRANCH)) or 0,
            "log": load_log(), "can_undo": bool(UNDO), "build": BUILD, "disk_build": disk_build()}


# ------------------------------------------------------------------ checks
def only_wording_differs(a, b):
    return wording.skeleton(a) == wording.skeleton(b)


OUTSIDE = re.compile(r'<(?:script|img|image|iframe|source|video|audio)\b[^>]*\b(?:src|href)="(?:https?:)?//'
                     r'|<link\b(?![^>]*\brel="canonical")[^>]*\bhref="(?:https?:)?//|url\(["\']?(?:https?:)?//|@import', re.I)


def site_checks():
    out = []
    for page, name in pages()[1:]:
        try:
            src = read(page)
            if not all(it["text"].strip() for it in wording.scan(src)):
                out.append("%s: a piece of wording is empty." % name)
            if not only_wording_differs(src, saved_version(page)):
                out.append("%s has changed since the last saved version, not just its wording. That is unfinished work, and this "
                           "editor does not publish it. Ask Claude to finish or set aside that work." % name)
            if OUTSIDE.search(src):
                out.append("%s loads something from another website. The site promises it never does." % name)
        except Problem as p:
            out.append("%s: %s" % (name, p))
    return out


def run_checks(src=None):
    """What is wrong with the app and the pages, in plain words. Empty means they can be published."""
    out = [] if src else site_checks()
    src = read() if src is None else src
    try:
        items = wording.scan(src)
    except Exception as ex:
        return ["The app could not be read: %s" % ex]
    try:
        if not only_wording_differs(src, saved_version()):
            out.append("The app's code has changed since the last saved version, not just its wording. That is unfinished work "
                       "on the app, and this editor does not publish it. Ask Claude to finish or set aside that work.")
    except Problem as p:
        out.append(str(p))
    # the product rules, checked on the file itself
    if src.count('<script type="application/json" id="embedded-data"></script>') != 1:
        out.append("The empty embedded-data tag, which shared pages are built from, is missing or changed.")
    main = src[src.rindex("<script>"):] if "<script>" in src else ""
    code = re.sub(r"/\*.*?\*/", "", main[:1500], flags=re.S)
    if not re.match(r"<script>\s*\(\(\)=>\{\s*'use strict';\s*const SRC_HTML=", code):
        out.append("The script no longer starts by copying its own source, so shared pages would break.")
    if len(re.findall(r"</script", src, re.I)) != len(re.findall(r"^<script\b", src, re.I | re.M)):
        out.append("There is a closing script tag inside the script, which would cut the app short.")
    if OUTSIDE.search(src):
        out.append("Something in the page loads from another website. The app promises it never does.")
    try:
        for r in [wording.sample_data(src).get("photo", {})] + wording.sample_data(src)["regions"]:
            for n in wording.sample_links(src, r.get("note", "")):
                out.append("The sample story links to detail %s, which does not exist." % n)
    except Exception as ex:
        out.append("The sample story could not be read: %s" % ex)
    if any(not it["text"].strip() for it in items):
        out.append("A piece of wording is empty.")
    node = shutil.which("node") or next((p for p in ("/opt/homebrew/bin/node", "/usr/local/bin/node") if os.path.exists(p)), None)
    if node and main:      # a second opinion on the script, where Node is installed
        with tempfile.TemporaryDirectory() as d:
            f = os.path.join(d, "app.js")
            with open(f, "w", encoding="utf-8") as h:
                h.write(main[len("<script>"):main.rindex("</script>")])
            p = subprocess.run([node, "--check", f], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60)
            if p.returncode:
                out.append("The script has an error: " + p.stdout.decode("utf-8", "replace").strip().splitlines()[-1])
    return out


def must_pass():
    problems = run_checks()
    if problems:
        raise Problem("Checks failed; nothing was published.\n\n" + "\n".join("- " + p for p in problems))


# ------------------------------------------------------------------ actions
def public(items):
    return [{k: it[k] for k in ("id", "kind", "text", "place", "tag", "field") if k in it} for it in items]


def need_branch():
    st = git_status()
    if not st["right_branch"]:
        raise Problem("Not saved: " + WHY)
    return st


def api_text(d):
    need_branch()
    page = page_of(d)
    src = read(page)
    out, it, new = wording.change(src, d.get("id"), d.get("old"), str(d.get("new", "")))
    if out == src:
        return {"ok": True, "message": "Nothing to change.", "text": new}
    log = load_log()
    UNDO.append({"page": page, "source": src, "result": out, "log_len": len(log)})
    del UNDO[:-50]
    write(out, page)
    where = it["place"] if page == APP else dict(pages())[page]
    log.append({"time": time.strftime("%H:%M"), "place": where, "old": it["text"].strip(), "new": new.strip()})
    save_log(log)
    return {"ok": True, "message": "Saved.", "text": new}


def api_undo(d):
    if not UNDO:
        raise Problem("Nothing to undo. Undo only covers changes made since the editor was started.")
    if read(UNDO[-1]["page"]) != UNDO[-1]["result"]:
        del UNDO[:]
        raise Problem("That page was changed by something other than this editor, so Undo would lose that work. Nothing was undone.")
    op = UNDO.pop()
    write(op["source"], op["page"])
    save_log(load_log()[:op["log_len"]])
    return {"ok": True, "message": "Undid the last change."}


def api_discard(d):
    need_branch()
    if not all(only_wording_differs(read(p), saved_version(p)) for p in files()):
        raise Problem("There is unfinished work on the site or the app's code in this folder, and discarding would delete it. Ask Claude.")
    code, out = git("checkout", "HEAD", "--", *files())
    if code:
        raise Problem("Could not discard: " + out)
    del UNDO[:]
    save_log([])
    return {"ok": True, "message": "All unpublished wording changes were discarded."}


def bring_in(branch):
    """Merge what is on GitHub but not here: versions of the app Claude has finished go to main without passing through this
    editor. On a conflict nothing is changed."""
    code, out = git("fetch", "origin")
    if code:
        raise Problem("Could not reach GitHub. Check the internet connection and try again.\n\n" + out)
    n = count("HEAD..origin/%s" % branch)
    if not n:
        return ""
    code, out = git("merge", "--no-edit", "-m", "Bring in changes made on GitHub (%s)" % branch, "origin/%s" % branch)
    if code:
        git("merge", "--abort")
        raise Problem("A newer version on GitHub (%s) changes the same lines as the edits on this Mac. Nothing was published. "
                      "Ask Claude to sort this out.\n\n%s" % (branch, out))
    del UNDO[:]        # the file moved on, so older copies of it must not come back
    return "Brought in %d newer version%s from GitHub (%s)." % (n, "" if n == 1 else "s", branch)


def api_publish(d):
    st = git_status()
    if st["branch"] != WORK_BRANCH:
        raise Problem('This folder is on the branch "%s", not "%s". Ask Claude to sort this out.' % (st["branch"], WORK_BRANCH))
    must_pass()
    steps = []
    if st["changed"]:
        code, out = git("commit", "-m", norm(d.get("note")) or "Wording edits", "--", *files())
        steps.append(out)
        if code:
            raise Problem("Could not save a version (git commit failed):\n" + out)
        del UNDO[:]
    elif not st["unpushed"]:
        raise Problem("There is nothing new to publish.")
    for branch in (WORK_BRANCH, LIVE_BRANCH):
        if branch == LIVE_BRANCH or count("origin/" + branch) is not None:
            steps.append(bring_in(branch))
    must_pass()
    code, out = git("push", "origin", WORK_BRANCH)
    steps.append(out)
    if code:
        raise Problem("Your changes are saved as a version on this Mac, but the push to GitHub failed:\n" + out)
    save_log([])
    return {"ok": True, "message": "Published to staging. The live site has not changed.", "detail": "\n".join(filter(None, steps))}


def api_golive(d):
    if d.get("confirm") != "GO LIVE":
        raise Problem("Type GO LIVE exactly to confirm.")
    git("fetch", "origin")
    st = git_status()
    if st["branch"] != WORK_BRANCH or st["changed"] or st["unpushed"]:
        raise Problem("Publish your changes to staging first. Go live only promotes what is already on staging.")
    if count("HEAD..origin/" + LIVE_BRANCH):
        # what goes live must be what was looked at, so stop here instead of mixing in a version nobody has seen with it
        note = bring_in(LIVE_BRANCH)
        must_pass()
        git("push", "origin", WORK_BRANCH)
        raise Problem("Not live yet. %s Reload, look at the app once more, then Go live again." % note)
    if not st["live_behind"]:
        raise Problem("The live site already matches staging.")
    must_pass()
    code, out = git("push", "origin", "%s:%s" % (WORK_BRANCH, LIVE_BRANCH))
    if code:
        raise Problem("Go live failed; the public site did not change. Ask Claude to look at it.\n\n" + out)
    git("fetch", "origin")
    return {"ok": True, "message": "Sent to the live site. 1000wordsworth.com updates in a minute or two."}


ACTIONS = {"text": api_text, "undo": api_undo, "discard": api_discard, "publish": api_publish, "golive": api_golive}


# ------------------------------------------------------------------ server
PROBE = ("<script>window.__errors=[];addEventListener('error',e=>__errors.push(e.message||'A part of the page failed to load'));"
         "addEventListener('unhandledrejection',e=>__errors.push(String(e.reason)))</script>")


class Handler(BaseHTTPRequestHandler):
    server_version = "WordsEditor/1"

    def log_message(self, fmt, *args):
        pass

    def local_only(self):
        return (self.headers.get("Host") or "").split(":")[0] in ("localhost", "127.0.0.1")

    def send(self, code, body, ctype="text/html; charset=utf-8"):
        body = body.encode("utf-8") if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_json(self, obj):
        self.send(200, json.dumps(obj), "application/json")

    def guarded(self, fn):
        try:
            with LOCK:
                self.send_json(fn())
        except Problem as p:
            self.send_json({"ok": False, "message": str(p)})
        except Exception as ex:
            self.send_json({"ok": False, "message": "Unexpected error: %s" % ex})

    def do_GET(self):
        if not self.local_only():
            return self.send(403, "Local use only.")
        path = urlparse(self.path).path
        if path == "/probe/":              # the same with an error catcher, loaded once before publishing
            return self.send(200, re.sub(r"<head>", lambda m: m.group(0) + PROBE, read(), count=1))
        # the front page and the editor share the address "/": the frame gets the front page, the window gets the editor
        framed = self.headers.get("Sec-Fetch-Dest") == "iframe"
        if path.lstrip("/") in OWN_FILES and not (path == "/" and framed):
            name, ctype = OWN_FILES[path.lstrip("/")]
            with open(os.path.join(HERE, name), "rb") as f:
                return self.send(200, f.read(), ctype)
        if path == "/api/status":
            return self.guarded(git_status)
        if path == "/api/wording":
            page = parse_qs(urlparse(self.path).query).get("page", [APP])[0]
            return self.guarded(lambda: {"ok": True, "items": public(wording.scan(read(page_of({"page": page}))))})
        if path == "/api/pages":
            return self.guarded(lambda: {"ok": True, "pages": [{"page": p, "name": n} for p, n in pages()]})
        if path == "/api/check":
            return self.guarded(lambda: {"ok": True, "problems": run_checks()})
        return self.site_file(unquote(path))

    def site_file(self, path):
        """The site's own files, byte for byte, so the app exports here what the public app exports."""
        full = os.path.realpath(os.path.join(ROOT, path.lstrip("/"), "index.html" if path.endswith("/") else ""))
        rel = os.path.relpath(full, os.path.realpath(ROOT))
        ctype = TYPES.get(os.path.splitext(full)[1])
        if not ctype or rel.startswith((".", "_")) or not os.path.isfile(full):
            return self.send(404, "Not found")
        with open(full, "rb") as f:
            return self.send(200, f.read(), ctype)

    do_HEAD = do_GET

    def do_POST(self):
        # the header can't be sent by another website without permission this server never gives
        if not self.local_only() or self.headers.get("X-Words-Editor") != "1":
            return self.send(403, "Forbidden")
        path = urlparse(self.path).path
        action = ACTIONS.get(path[len("/api/"):]) if path.startswith("/api/") else None
        if not action:
            return self.send(404, "Not found")
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        self.guarded(lambda: action(json.loads(body.decode("utf-8") or "{}")))


# ------------------------------------------------------------------ starting
def get_ready():
    """Move to the staging branch, with the newest app in it. Unfinished work in the folder is left exactly where it is."""
    global WHY
    git("fetch", "origin")
    _, branch = git("rev-parse", "--abbrev-ref", "HEAD")
    _, dirty = git("status", "--porcelain", "--untracked-files=no")
    if branch != WORK_BRANCH:
        if dirty:
            WHY = 'there is unfinished work in this folder, on the branch "%s". Ask Claude to sort it out, then open the editor again.' % branch
            return print("You can look but not change anything: " + WHY)
        there = next((r for r in (WORK_BRANCH, "origin/" + WORK_BRANCH, "origin/" + LIVE_BRANCH)
                      if git("rev-parse", "--verify", "-q", r + "^{commit}")[0] == 0), None)
        if not there or git("cat-file", "-e", there + ":_editor/editor.py")[0]:
            WHY = "the Site Editor itself is not on the live branch yet. Merge it first, then open the editor again."
            return print("You can look but not change anything: " + WHY)
        code, out = git("checkout", WORK_BRANCH) if there != "origin/" + LIVE_BRANCH else \
            git("checkout", "--no-track", "-b", WORK_BRANCH, there)
        if code:
            WHY = "the folder could not be moved to the staging branch. " + out
            return print("You can look but not change anything: " + WHY)
    if not dirty:
        for b in (WORK_BRANCH, LIVE_BRANCH):
            if count("origin/" + b) is not None:
                try:
                    print(bring_in(b) or "Up to date with GitHub (%s)." % b)
                except Problem as p:
                    print(p)


def running_build():
    """The build stamp of whatever editor already answers on the port, or None."""
    try:
        from urllib.request import urlopen
        with urlopen("http://127.0.0.1:%d/api/status" % PORT, timeout=20) as r:
            return json.loads(r.read().decode("utf-8")).get("build")
    except Exception:
        return None


def stop_old_editor():
    """Stop an older copy of this editor holding the port. Never touches any other program."""
    out = subprocess.run(["lsof", "-nP", "-tiTCP:%d" % PORT, "-sTCP:LISTEN"], stdout=subprocess.PIPE,
                         stderr=subprocess.DEVNULL, timeout=10).stdout.decode()
    stopped = False
    for pid in [int(x) for x in out.split() if x.isdigit() and int(x) != os.getpid()]:
        cmd = subprocess.run(["ps", "-p", str(pid), "-o", "command="], stdout=subprocess.PIPE, timeout=10).stdout.decode()
        if "_editor/editor.py" in cmd:
            os.kill(pid, signal.SIGTERM)
            stopped = True
        else:
            print("Port %d is in use by another program: %s" % (PORT, cmd.strip()))
    return stopped


def main():
    if "--check" in sys.argv:
        problems = run_checks()
        print("\n".join("PROBLEM: " + p for p in problems) or
              "All checks passed: %d pieces of wording, and no code changed." % len(wording.scan(read())))
        sys.exit(1 if problems else 0)
    url = "http://localhost:%d/" % PORT
    server = None
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        if running_build() == BUILD:
            print("The editor is already running. Opening it.")
            webbrowser.open(url)
            return
        if stop_old_editor():
            print("Replacing an older copy of the editor.")
            for _ in range(20):
                try:
                    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
                    break
                except OSError:
                    time.sleep(0.25)
    if server is None:
        print("Could not start. Close other Terminal windows running the editor, then double-click edit.command again.")
        return
    if SWITCH:
        get_ready()
    print("1000 Words Site Editor\n  Editing: %s\n  Open:    %s\n  Close this window to stop the editor." % (os.path.join(ROOT, APP), url))
    if "--no-open" not in sys.argv:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
