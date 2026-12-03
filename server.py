#!/usr/bin/env python3
"""Étiquettes CLP — serveur local de Bougies des Dunes.

Sert l'application (dossier ./app) sur http://localhost:8732 et fait le lien
avec Odoo (XML-RPC). La clé API Odoo reste sur ce Mac, dans
~/Library/Application Support/Etiquettes CLP/config.json (lisible par vous seule).

Aucune dépendance : uniquement la bibliothèque standard de Python 3.
"""
import base64
import json
import os
import re
import subprocess
import sys
import threading
import time
import xmlrpc.client
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

VERSION = "2026.12.03d"  # à changer à chaque mise à jour : relance le serveur
PORT = int(os.environ.get("ETIQ_PORT", "8732"))
HERE = os.path.dirname(os.path.abspath(__file__))
APP_DIR = os.path.join(HERE, "app")
DATA_DIR = os.path.expanduser("~/Library/Application Support/Etiquettes CLP")
CONFIG_PATH = os.path.join(DATA_DIR, "config.json")
STORE_PATH = os.path.join(DATA_DIR, "donnees.json")
LOCAL_DIR = os.path.join(DATA_DIR, "fiches")  # fiches PDF importées à la main
ALLOWED_HOSTS = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}

DEFAULT_CONFIG = {
    "url": "https://bougiesdesdunes.com",
    "db": "bougiesdesdunes",
    "login": "",
    "api_key": "",
    "category": "Fragrances",
}

_lock = threading.Lock()
_last_page = 0.0  # dernière ouverture de la page (pour vérifier que la fenêtre s'est ouverte)


# --------------------------------------------------------------------------- stockage
def _ensure_dir():
    os.makedirs(DATA_DIR, exist_ok=True)
    os.chmod(DATA_DIR, 0o700)


def _read_json(path, default):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def _write_json(path, data):
    _ensure_dir()
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.chmod(tmp, 0o600)
    os.replace(tmp, path)


def load_config():
    cfg = dict(DEFAULT_CONFIG)
    cfg.update(_read_json(CONFIG_PATH, {}))
    return cfg


# --------------------------------------------------------------------------- fiches importées
_LOCAL_ID = re.compile(r"^L[0-9a-f]{8,40}$")


def local_path(lid):
    if not _LOCAL_ID.match(lid):
        raise ValueError("Identifiant de fiche invalide")
    return os.path.join(LOCAL_DIR, lid + ".pdf")


def save_local(lid, data):
    if not data.startswith(b"%PDF"):
        raise ValueError("Ce fichier n'est pas un PDF.")
    _ensure_dir()
    os.makedirs(LOCAL_DIR, exist_ok=True)
    path = local_path(lid)
    tmp = path + ".tmp"
    with open(tmp, "wb") as f:
        f.write(data)
    os.chmod(tmp, 0o600)
    os.replace(tmp, path)


# --------------------------------------------------------------------------- Odoo
class OdooError(Exception):
    pass


class Odoo:
    def __init__(self, cfg):
        if not (cfg.get("url") and cfg.get("db") and cfg.get("login") and cfg.get("api_key")):
            raise OdooError("Connexion Odoo non configurée (Réglages → Odoo).")
        self.url = cfg["url"].rstrip("/")
        self.db = cfg["db"]
        self.login = cfg["login"]
        self.key = cfg["api_key"]
        self.lang = None
        common = xmlrpc.client.ServerProxy(f"{self.url}/xmlrpc/2/common", allow_none=True)
        try:
            self.uid = common.authenticate(self.db, self.login, self.key, {})
        except Exception as e:  # réseau, URL…
            raise OdooError(f"Odoo injoignable : {e}")
        if not self.uid:
            raise OdooError("Identifiant ou clé API Odoo refusés.")
        self.models = xmlrpc.client.ServerProxy(f"{self.url}/xmlrpc/2/object", allow_none=True)

    def call(self, model, method, args, kw=None):
        kw = dict(kw or {})
        if self.lang:
            ctx = dict(kw.get("context") or {})
            ctx.setdefault("lang", self.lang)
            kw["context"] = ctx
        try:
            return self.models.execute_kw(self.db, self.uid, self.key, model, method, args, kw)
        except xmlrpc.client.Fault as e:
            raise OdooError(e.faultString.strip().splitlines()[-1])

    def detect_lang(self):
        langs = self.call("res.lang", "search_read", [[["active", "=", True]]], {"fields": ["code"]})
        codes = [l["code"] for l in langs]
        self.lang = next((c for c in codes if c.startswith("fr")), None)


_odoo_cache = {"key": None, "client": None}


def odoo():
    cfg = load_config()
    key = (cfg["url"], cfg["db"], cfg["login"], cfg["api_key"])
    with _lock:
        if _odoo_cache["key"] != key or _odoo_cache["client"] is None:
            client = Odoo(cfg)
            client.detect_lang()
            _odoo_cache.update(key=key, client=client)
        return _odoo_cache["client"]


def fragrances():
    o = odoo()
    cfg = load_config()
    cat = cfg.get("category") or "Fragrances"
    tmpls = o.call(
        "product.template",
        "search_read",
        [[["categ_id.complete_name", "ilike", cat], ["active", "=", True]]],
        {"fields": ["name", "is_published", "categ_id", "write_date"], "order": "name"},
    )
    ids = [t["id"] for t in tmpls]
    docs = o.call(
        "product.document",
        "search_read",
        [[["res_model", "=", "product.template"], ["res_id", "in", ids], ["mimetype", "=", "application/pdf"]]],
        {"fields": ["name", "res_id", "ir_attachment_id", "write_date"]},
    ) if ids else []
    by_tmpl = {}
    for d in docs:
        by_tmpl.setdefault(d["res_id"], []).append({
            "att_id": d["ir_attachment_id"][0] if d["ir_attachment_id"] else None,
            "name": d["name"],
            "write_date": d["write_date"],
        })
    company = o.call("res.company", "search_read", [[]],
                     {"fields": ["name", "street", "street2", "zip", "city", "country_id", "phone", "email", "website"], "limit": 1})
    out = []
    for t in tmpls:
        out.append({
            "id": t["id"],
            "name": t["name"],
            "published": t["is_published"],
            "category": t["categ_id"][1] if t["categ_id"] else "",
            "sds": sorted(by_tmpl.get(t["id"], []), key=lambda d: d["write_date"] or "", reverse=True),
        })
    return {"products": out, "company": company[0] if company else None}


def sds_pdf(att_id):
    o = odoo()
    rows = o.call("ir.attachment", "search_read",
                  [[["id", "=", att_id], ["res_model", "=", "product.template"]]],
                  {"fields": ["datas", "name", "mimetype"]})
    if not rows or not rows[0].get("datas"):
        raise OdooError("Fiche de sécurité introuvable dans Odoo.")
    return base64.b64decode(rows[0]["datas"]), rows[0]["name"]


# --------------------------------------------------------------------------- HTTP
class Handler(SimpleHTTPRequestHandler):
    server_version = "EtiquettesCLP/1.0"

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=APP_DIR, **kw)

    def log_message(self, fmt, *args):  # discret
        if os.environ.get("ETIQ_DEBUG"):
            super().log_message(fmt, *args)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    # Protection : seul le navigateur local, sur cette adresse, peut parler au serveur.
    def _guard(self, write=False):
        if self.headers.get("Host", "") not in ALLOWED_HOSTS:
            self.send_error(403, "Hôte refusé")
            return False
        origin = self.headers.get("Origin")
        if origin and urlparse(origin).netloc not in ALLOWED_HOSTS:
            self.send_error(403, "Origine refusée")
            return False
        if write and self.headers.get("X-Etiquettes") != "1":
            self.send_error(403, "En-tête manquant")
            return False
        return True

    def _json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _pdf(self, data):
        self.send_response(200)
        self.send_header("Content-Type", "application/pdf")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Content-Disposition", "inline")
        self.end_headers()
        self.wfile.write(data)

    def _raw(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 30_000_000:
            raise ValueError("Fichier trop gros (30 Mo maximum)")
        return self.rfile.read(n)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 20_000_000:
            raise ValueError("Requête trop grosse")
        return json.loads(self.rfile.read(n) or b"{}")

    def do_GET(self):
        global _last_page
        if not self._guard():
            return
        path = urlparse(self.path).path
        try:
            if path == "/api/ping":
                return self._json({"ok": True, "app": "etiquettes-clp", "version": VERSION, "page": _last_page})
            if path == "/api/config":
                cfg = load_config()
                return self._json({k: cfg.get(k, "") for k in ("url", "db", "login", "category")} |
                                  {"has_key": bool(cfg.get("api_key"))})
            if path == "/api/store":
                return self._json(_read_json(STORE_PATH, {}))
            if path == "/api/odoo/fragrances":
                return self._json(fragrances())
            if path.startswith("/api/odoo/sds/"):
                att_id = int(path.rsplit("/", 1)[1])
                data, name = sds_pdf(att_id)
                return self._pdf(data)
            if path.startswith("/api/local/sds/"):
                try:
                    with open(local_path(path.rsplit("/", 1)[1]), "rb") as f:
                        return self._pdf(f.read())
                except FileNotFoundError:
                    return self._json({"error": "Fiche importée introuvable sur ce Mac."}, 404)
        except OdooError as e:
            return self._json({"error": str(e)}, 502)
        except Exception as e:  # noqa
            return self._json({"error": f"{type(e).__name__}: {e}"}, 500)
        if path.startswith("/api/"):
            return self._json({"error": "inconnu"}, 404)
        if path in ("/", "/index.html"):
            _last_page = time.time()
            print(time.strftime("%Y-%m-%d %H:%M:%S"), "fenêtre ouverte", flush=True)
        return super().do_GET()

    def do_PUT(self):
        if not self._guard(write=True):
            return
        path = urlparse(self.path).path
        try:
            if path == "/api/store":
                data = self._body()
                with _lock:
                    _write_json(STORE_PATH, data)
                return self._json({"ok": True})
            if path.startswith("/api/local/sds/"):
                save_local(path.rsplit("/", 1)[1], self._raw())
                return self._json({"ok": True})
            if path == "/api/config":
                body = self._body()
                cfg = load_config()
                for k in ("url", "db", "login", "category"):
                    if k in body and isinstance(body[k], str):
                        cfg[k] = body[k].strip()
                if body.get("api_key"):
                    cfg["api_key"] = body["api_key"].strip()
                with _lock:
                    _write_json(CONFIG_PATH, cfg)
                    _odoo_cache.update(key=None, client=None)
                o = odoo()
                user = o.call("res.users", "read", [[o.uid], ["name"]])[0]["name"]
                return self._json({"ok": True, "user": user})
        except OdooError as e:
            return self._json({"error": str(e)}, 502)
        except ValueError as e:
            return self._json({"error": str(e)}, 400)
        except Exception as e:  # noqa
            return self._json({"error": f"{type(e).__name__}: {e}"}, 500)
        return self._json({"error": "inconnu"}, 404)

    def do_POST(self):
        if not self._guard(write=True):
            return
        if urlparse(self.path).path == "/api/quit":
            self._json({"ok": True})
            threading.Thread(target=self.server.shutdown, daemon=True).start()
            return
        return self._json({"error": "inconnu"}, 404)

    def do_DELETE(self):
        if not self._guard(write=True):
            return
        path = urlparse(self.path).path
        try:
            if path.startswith("/api/local/sds/"):
                try:
                    os.remove(local_path(path.rsplit("/", 1)[1]))
                except FileNotFoundError:
                    pass
                return self._json({"ok": True})
        except Exception as e:  # noqa
            return self._json({"error": f"{type(e).__name__}: {e}"}, 500)
        return self._json({"error": "inconnu"}, 404)


def ping():
    import urllib.request
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/api/ping", timeout=1) as r:
            return json.load(r)
    except Exception:
        return None


def running_version():
    """Version du serveur déjà lancé sur le port, None s'il n'y en a pas, "" si c'est un autre programme."""
    info = ping()
    if info is None:
        return None
    return str(info.get("version")) if info.get("app") == "etiquettes-clp" else ""


def stop_old_server():
    import time
    import urllib.request
    req = urllib.request.Request(f"http://127.0.0.1:{PORT}/api/quit", data=b"", method="POST",
                                 headers={"X-Etiquettes": "1"})
    try:
        urllib.request.urlopen(req, timeout=2).read()
    except Exception:
        pass
    for _ in range(30):
        if running_version() is None:
            return True
        time.sleep(0.1)
    return False


def alert(message):
    subprocess.call(["osascript", "-e",
                     f'display alert "Étiquettes CLP" message {json.dumps(message)} as critical'])


def open_chrome():
    url = f"http://localhost:{PORT}/"
    # WebHID (USB) et Web Bluetooth ne fonctionnent que dans Chrome / Edge.
    # --app : l'étiquette s'ouvre dans sa propre fenêtre, sans onglets ni barre d'adresse.
    quiet = {"stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL}
    for app in ("Google Chrome", "Microsoft Edge"):
        t0 = time.time()
        if subprocess.call(["open", "-na", app, "--args", f"--app={url}"], **quiet) != 0:
            continue
        # Vérifie que la fenêtre a bien chargé la page ; sinon, ouvre un onglet classique.
        for _ in range(40):
            time.sleep(0.2)
            if ((ping() or {}).get("page") or 0) >= t0 - 0.5:
                return
        print(time.strftime("%Y-%m-%d %H:%M:%S"), "fenêtre --app non ouverte : onglet classique", flush=True)
        subprocess.call(["open", "-a", app, url], **quiet)
        return
    alert("Google Chrome est nécessaire pour parler à l'imprimante. Installez-le, puis relancez l'app.")


def trim_log():
    """Garde le journal sous 1 Mo (le lanceur y écrit à chaque démarrage)."""
    log = os.path.join(DATA_DIR, "serveur.log")
    try:
        if os.path.getsize(log) > 1_000_000:
            with open(log, "rb") as f:
                f.seek(-200_000, os.SEEK_END)
                tail = f.read()
            with open(log, "wb") as f:
                f.write(tail)
    except OSError:
        pass


def main():
    no_browser = "--no-browser" in sys.argv
    current = running_version()
    if current == VERSION:
        if not no_browser:
            open_chrome()
        return
    if current is not None:
        if current == "" or not stop_old_server():
            alert(f"Le port {PORT} est déjà utilisé par un autre programme. Redémarrez le Mac, puis relancez l'app.")
            return
    _ensure_dir()
    trim_log()
    try:
        httpd = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError as e:
        alert(f"Impossible de démarrer (port {PORT}) : {e}")
        return
    print(f"Étiquettes CLP {VERSION} : http://localhost:{PORT}/  (Ctrl+C pour arrêter)", flush=True)
    if not no_browser:
        threading.Timer(0.6, open_chrome).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
