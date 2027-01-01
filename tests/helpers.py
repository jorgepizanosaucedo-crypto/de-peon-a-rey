"""Ayudas para las pruebas de punta a punta con Playwright (la app real servida desde docs/).

Uso: python -m http.server 8000 --directory docs   (en otra terminal)
     python tests/e2e.py
"""

import json
import os
import time

BASE = os.environ.get("APP_URL", "http://localhost:8000/")


# estado mínimo de una persona que ya hizo su perfil y el tutorial (sin cuenta)
def base_state(**extra):
    st = {
        "v": 1,
        "lives": 5,
        "livesTs": int(time.time() * 1000),
        "levels": {},
        "rating": 900,
        "ratingN": 30,
        "ratingHist": [],
        "themeStats": {},
        "review": [],
        "mine": [],
        "games": [],
        "streak": {"last": None, "days": 0},
        "solved": 0,
        "settings": {
            "platform": "chesscom",
            "user": "",
            "depth": 18,
            "music": False,
            "sound": True,
            "mascot": True,
        },
        "lessonsOpen": {},
        "savedAt": 0,
        "rankMax": 0,
        "daily": {},
        "school": {"done": {}, "needBasics": False, "skip": True, "titles": []},
        "profile": {
            "name": "Prueba",
            "platform": "none",
            "chessUser": "",
            "level": "600",
            "createdAt": 1,
            "tutorialDone": True,
        },
        "account": {"provider": "local"},
        "mascotDay": time.strftime("%Y-%m-%d"),
    }
    st.update(extra)
    return st


INIT = """
window.__errors = []; window.__csp = [];
addEventListener('error', e => window.__errors.push(String(e.message || e)));
addEventListener('unhandledrejection', e => window.__errors.push('promesa: ' + String(e.reason && e.reason.message || e.reason)));
document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
"""


def open_app(
    browser,
    state=None,
    viewport=(390, 844),
    dark=False,
    mobile=False,
    extra_init="",
    url=None,
    block_firebase=True,
):
    ctx = browser.new_context(
        viewport={"width": viewport[0], "height": viewport[1]},
        color_scheme="dark" if dark else "light",
        is_mobile=mobile,
        has_touch=mobile,
        service_workers="block",
    )
    if block_firebase:
        # sin cuentas en las pruebas: la configuración de Firebase queda vacía
        ctx.route(
            "**/firebase-config.js",
            lambda r: r.fulfill(
                status=200, content_type="text/javascript", body="window.FIREBASE_CONFIG = null;"
            ),
        )
    init = INIT
    if state is not None:
        init += (
            "if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('peonarey.v1', %s); sessionStorage.setItem('__seeded', '1'); }\n"
            % json.dumps(json.dumps(state))
        )
    init += extra_init
    ctx.add_init_script(init)
    page = ctx.new_page()
    page.on(
        "console",
        lambda m: (m.type == "error") and page.__dict__.setdefault("console_errors", []).append(m.text),
    )
    page.goto(url or BASE)
    page.wait_for_selector("#view-home .plan, .gate, #view-home", timeout=15000)
    page.wait_for_timeout(300)
    return ctx, page


def poll(page, js, timeout=20.0, step=0.15):
    """Espera a que una expresión sea verdadera (sondeo desde Python: wait_for_function choca con la CSP)."""
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            if page.evaluate(js):
                return True
        except Exception:
            pass
        time.sleep(step)
    raise AssertionError("tiempo agotado esperando: " + js)


def errors(page):
    return page.evaluate("window.__errors.concat(window.__csp.map(x => 'CSP ' + x))") + [
        e
        for e in page.__dict__.get("console_errors", [])
        if "ERR_" not in e and "Failed to load resource" not in e
    ]


class Checks:
    def __init__(self):
        self.ok, self.fail = 0, []

    def __call__(self, cond, name):
        if cond:
            self.ok += 1
            print("  ✓", name)
        else:
            self.fail.append(name)
            print("  ✗", name)

    def done(self):
        print(f"\n{self.ok} bien, {len(self.fail)} mal")
        for f in self.fail:
            print("   -", f)
        return 0 if not self.fail else 1
