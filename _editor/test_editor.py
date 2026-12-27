#!/usr/bin/env python3
"""Tests for the Site Editor, in a throwaway copy of this repository with a throwaway "GitHub" beside it.

  python3 _editor/test_editor.py          (add --all to try an edit on every piece of wording; takes a few minutes)
"""
import json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.dont_write_bytecode = True
sys.path.insert(0, HERE)
import wording  # noqa: E402

done = failed = 0


def ok(cond, what):
    global done, failed
    done += 1
    failed += not cond
    print(("PASS " if cond else "FAIL ") + what)


def refused(fn, words):
    try:
        fn()
    except wording.Problem as p:
        return words in str(p)
    return False


src = open(os.path.join(REPO, "app/index.html"), encoding="utf-8", newline="").read()
items = wording.scan(src)
kinds = {k: [i for i in items if i["kind"] == k] for k in ("html", "attr", "js", "tpl", "sample")}


def tweak(it, new):
    return wording.change(src, it["id"], it["text"], new)[0]


print("# finding and changing wording")
ok(all(len(v) > 10 for v in kinds.values()), "finds wording of every kind: " + ", ".join("%s %d" % (k, len(v)) for k, v in kinds.items()))
prompts = src[src.index("/* ---------- prompts ---------- */"):]
prompts = src.index(prompts), src.index(prompts) + re.search(r"/\* -{6,} (?!prompts )", prompts).start()
ok(not any(prompts[0] < i["s"] < prompts[1] for i in items), "the AI prompts are locked")
ok(not any("data:image" in i["text"] or "{" in i["text"] for i in items if i["kind"] != "sample"), "no pictures or code among the wording")
tried = items if "--all" in sys.argv else items[::40] + kinds["sample"]
bad = []
for it in tried:
    new = it["text"].rstrip() + " & “it’s” \"fine\" isn't it" + it["text"][len(it["text"].rstrip()):]
    out = tweak(it, new)
    back = wording.change(out, it["id"], wording.scan(out)[it["id"]]["text"], it["text"])[0]
    a, b = wording.scan(out), wording.scan(back)
    if out == src or wording.skeleton(out) != wording.skeleton(src) or [x["text"] for x in b] != [x["text"] for x in items]:
        bad.append(it["id"])
ok(not bad, "quotes and ampersands survive in %d pieces, code untouched, and back again %s" % (len(tried), bad or ""))
js, tpl, note = kinds["js"][0], kinds["tpl"][1], next(i for i in kinds["sample"] if i["field"] == "note")
for nasty in ("</script><script>alert(1)", "a ${b} c", "back`tick here", "a \\ slash"):
    ok(refused(lambda: tweak(js, nasty), "can't contain") and refused(lambda: tweak(tpl, nasty), "can't contain"), "refused in code: " + nasty)
out = tweak(note, "He said </script> & [[2]]\n\nnew paragraph")
ok(wording.sample_data(out)["photo"]["note"] == "He said </script> & [[2]]\n\nnew paragraph" and
   len(re.findall("</script", out)) == len(re.findall("</script", src)), "a sample note can hold anything, safely")
ok(refused(lambda: tweak(note, "See [[99]]"), "no detail 99"), "a sample link to nowhere is refused")
ok(refused(lambda: tweak(js, "  "), "can't be left empty"), "empty wording is refused")
ok(refused(lambda: wording.change(src, js["id"], "something else", "x y"), "changed on disk"), "a stale list is refused")

print("# the whole round, with a pretend GitHub")
tmp = tempfile.mkdtemp(prefix="words-editor-")
server = None


def git(*a, cwd=None, check=True):
    p = subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid"] + list(a), cwd=cwd or work,
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    if check and p.returncode:
        raise SystemExit(p.stdout.decode())
    return p.stdout.decode().strip()


try:
    hub, work, other = (os.path.join(tmp, n) for n in ("hub.git", "work", "other"))
    os.mkdir(work)
    for f in ("index.html", "index.xml", "README.md", ".gitignore"):
        shutil.copy(os.path.join(REPO, f), work)
    for d in ("app", "assets", "instructions", "moments"):
        shutil.copytree(os.path.join(REPO, d), os.path.join(work, d))
    shutil.copytree(HERE, os.path.join(work, "_editor"), ignore=shutil.ignore_patterns("__pycache__"))
    git("init", "-q", "--bare", hub, cwd=tmp)
    git("init", "-q", "-b", "main")
    git("config", "user.name", "Test"), git("config", "user.email", "test@example.invalid")
    git("add", "-A"), git("commit", "-qm", "start"), git("remote", "add", "origin", hub), git("push", "-q", "origin", "main")
    git("clone", "-q", "-b", "main", hub, other, cwd=tmp)
    port = "8049"

    def start():
        global server
        server = subprocess.Popen([sys.executable, "_editor/editor.py", "--no-open"], cwd=work, stdout=subprocess.DEVNULL,
                                  env=dict(os.environ, WORDS_EDITOR_PORT=port))
        for _ in range(60):
            try:
                return call("status")
            except OSError:
                time.sleep(0.25)
        raise SystemExit("the editor did not start")

    def stop():
        server.terminate(), server.wait()

    def call(name, body=None, headers=None):
        h = {"X-Words-Editor": "1"} if headers is None else headers
        req = urllib.request.Request("http://127.0.0.1:%s/api/%s" % (port, name), None if body is None else json.dumps(body).encode(), h)
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read())

    def forbidden(**h):
        try:
            call("undo", {}, h)
        except urllib.error.HTTPError as e:
            return e.code == 403

    page = os.path.join(work, "app/index.html")
    disk = lambda: open(page, encoding="utf-8", newline="").read()  # noqa: E731
    save = lambda it, new: call("text", {"id": it["id"], "old": it["text"], "new": new})  # noqa: E731
    share = next(i for i in kinds["html"] if i["text"] == "Share")

    s = start()
    ok(s["branch"] == "staging" and s["right_branch"], "starts on staging, made from main")
    ok(forbidden() and forbidden(**{"X-Words-Editor": "1", "Host": "evil.example"}), "other websites can't reach it")
    with urllib.request.urlopen("http://127.0.0.1:%s/app/" % port) as r:
        ok(r.read() == open(page, "rb").read(), "the app is shown byte for byte")
    ok(save(share, "Send")["ok"] and disk() == src[:share["s"]] + "Send" + src[share["e"]:], "a save changes those words and not one other byte")
    ok(call("undo", {})["ok"] and disk() == src, "Undo puts the file back exactly")
    save(share, "Send")
    ok(call("discard", {})["ok"] and disk() == src, "Discard does too")
    ok("Publish your changes" in (save(share, "Send") and call("golive", {"confirm": "GO LIVE"})["message"]), "Go live waits for staging")

    print("# the pages around the app")
    names = [p["page"] for p in call("pages")["pages"]]
    ok(names[:4] == ["app/index.html", "index.html", "instructions/index.html", "moments/index.html"] and len(names) > 4, "lists the app, the pages and the posts")
    for name in names[1:]:
        old = open(os.path.join(work, name), encoding="utf-8", newline="").read()
        it = next(i for i in call("wording?page=" + name)["items"] if i["place"] == "This page" and i["kind"] == "html")
        r = call("text", {"page": name, "id": it["id"], "old": it["text"], "new": "Words & “more” <b>"})
        now = open(os.path.join(work, name), encoding="utf-8", newline="").read()
        ok(r["ok"] and "Words &amp; “more” &lt;b&gt;" in now and wording.skeleton(now) == wording.skeleton(old), "a save changes only words: " + name)
        ok(not any(i["text"] == "Instructions" for i in wording.scan(old)) or name == "instructions/index.html" or name == "index.html", "the shared top is left out: " + name)
        call("undo", {})
        ok(open(os.path.join(work, name), encoding="utf-8", newline="").read() == old, "and Undo puts it back: " + name)
    ok(not call("text", {"page": "../README.md", "id": 0, "old": "", "new": "x"})["ok"], "only the site's pages can be changed")

    def fetch(path, **h):
        try:
            with urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:%s%s" % (port, path), None, h)) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            return e.code
    ok(b"Site Editor" in fetch("/") and b"What story" in fetch("/", **{"Sec-Fetch-Dest": "iframe"}), "the front page shows in the frame, the editor in the window")
    ok(fetch("/_editor/editor.py") == fetch("/.git/config") == fetch("/assets/../../../../etc/hosts") == fetch("/README.md") == 404, "nothing but the site is served")
    ok(len(fetch("/assets/site.css")) > 1000 and fetch("/moments/%s" % names[4].split("/")[1] + "/photo.webp")[:4] == b"RIFF", "with its styles and pictures")
    front = open(os.path.join(work, "index.html"), encoding="utf-8", newline="").read()
    it = next(i for i in call("wording?page=index.html")["items"] if i["text"] == "Apps")
    call("text", {"page": "index.html", "id": it["id"], "old": it["text"], "new": "Our apps"})

    git("commit", "-q", "--allow-empty", "-m", "new app version", cwd=other), git("push", "-q", "origin", "main", cwd=other)
    r = call("publish", {"note": "Share is Send"})
    ok(r["ok"] and "Send" in git("show", "staging:app/index.html", cwd=hub)[share["s"] - 50:share["e"] + 50], "publishes to staging " + ("" if r["ok"] else r["message"]))
    ok("Our apps" in git("show", "staging:index.html", cwd=hub), "with the page changed beside it")
    ok(git("show", "main:app/index.html", cwd=hub) == src.strip(), "and the live branch has not changed")
    ok("new app version" in git("log", "--format=%s", "staging", cwd=hub), "with the newest app from main brought in")
    ok(not call("golive", {"confirm": "go live"})["ok"], "Go live needs the exact words")
    r = call("golive", {"confirm": "GO LIVE"})
    ok(r["ok"] and git("rev-parse", "main", cwd=hub) == git("rev-parse", "staging", cwd=hub), "then goes live " + ("" if r["ok"] else r["message"]))

    with open(page, "w", encoding="utf-8", newline="") as f:
        f.write(git("show", "HEAD:app/index.html").replace("const SRC_HTML=", "let x=1;const SRC_HTML=", 1) + "\n")
    broken = disk()
    ok(not call("publish", {})["ok"], "changed code is never published")
    ok(not call("discard", {})["ok"] and disk() == broken, "and never thrown away")
    stop()
    git("stash"), git("checkout", "-q", "main"), git("stash", "pop")
    broken = disk()
    s = start()
    ok(s["branch"] == "main" and not s["right_branch"] and disk() == broken, "unfinished work on another branch is left alone")
    it = call("wording")["items"][0]
    ok("unfinished work" in save(it, "Anything at all")["message"] and disk() == broken, "and nothing can be changed then")
finally:
    if server and server.poll() is None:
        server.terminate()
        server.wait()
    shutil.rmtree(tmp, ignore_errors=True)
print("%d checks, %s" % (done, "ALL PASS" if not failed else "%d FAILED" % failed))
sys.exit(1 if failed else 0)
