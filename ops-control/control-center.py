#!/usr/bin/env python3
"""Small Tailscale-bound operations dashboard; no external Python dependencies."""
import html
import ipaddress
import json
import os
import secrets
import subprocess
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

HOST = os.environ.get("TAILSCALE_IP", "100.74.43.13")
PORT = 8888
TOKEN = secrets.token_urlsafe(32)
ROOT = Path("/srv/openbot")
OPS = Path("/srv/ops")

AGENT_ROLES = {
    "agent-37bee3e6-bf7c-47ab-82b8-9290f0075351": "PM",
    "agent-e556ab3f-0200-412c-b820-4c0ddba59638": "BA",
    "agent-afe455e5-4e4f-444c-ac78-9ec32481a772": "SA",
    "agent-abeb734a-c9c0-43d6-9ac4-1551c9febc3f": "UI/UX",
    "agent-1f4377dc-b5d9-4aa0-87ae-21b692333b1c": "Developer",
    "agent-f4f7e930-70fd-416b-a36f-113ec6180ed9": "QA/Tester",
    "agent-c7ebf3ee-e73b-452a-85fd-fbed1670208b": "Security",
    "agent-b3c07373-a0ea-4bf4-a0e8-a2aeb1d33e62": "Help-desk",
}
ROLE_ORDER = list(AGENT_ROLES.keys())


def command(args, timeout=5):
    try:
        result = subprocess.run(args, capture_output=True, text=True, timeout=timeout, check=False)
        return (result.stdout.strip() or result.stderr.strip()) if result.returncode == 0 else f"unavailable ({result.returncode})"
    except (OSError, subprocess.TimeoutExpired):
        return "unavailable"


def health():
    try:
        with urllib.request.urlopen("http://127.0.0.1:3000/api/health", timeout=3) as response:
            return f"HTTP {response.status}"
    except Exception:
        return "unavailable"


def count_db_files(*dirs: Path) -> int:
    total = 0
    for base in dirs:
        if not base.is_dir():
            continue
        for root, _, files in os.walk(base):
            for name in files:
                if name.endswith((".sqlite", ".db")):
                    total += 1
    return total


def status():
    memory = Path("/proc/meminfo").read_text()
    values = {}
    for line in memory.splitlines():
        key, _, value = line.partition(":")
        if key in {"MemTotal", "MemAvailable", "SwapTotal", "SwapFree"}:
            values[key] = round(int(value.strip().split()[0]) / 1048576, 2)
    disk = os.statvfs("/")
    containers = {}
    for name in ("memoha-web-1", "memoha-db-1", "memoha-worker-1"):
        containers[name] = command(["docker", "inspect", "-f", "{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}", name])
    raw_agents = sorted(path.name for path in (ROOT / "Agents").glob("agent-*") if path.is_dir()) if (ROOT / "Agents").is_dir() else []
    raw_agents.sort(key=lambda a: (ROLE_ORDER.index(a) if a in AGENT_ROLES else 999, a))
    agents = [
        {"id": a, "role": AGENT_ROLES.get(a, "Agent"), "label": f"{AGENT_ROLES[a]} ({a})" if a in AGENT_ROLES else a}
        for a in raw_agents
    ]
    memory_dbs = count_db_files(ROOT / "Agents", ROOT / "AppData")
    specs = len(list((ROOT / "Shared" / "specs").glob("*.md"))) if (ROOT / "Shared" / "specs").is_dir() else 0
    openbot_gui_url = f"http://{HOST}:6080/vnc.html?autoconnect=true&resize=scale"
    return {"load": [round(x, 2) for x in os.getloadavg()], "memoryGiB": values,
            "diskGiB": {"total": round(disk.f_frsize * disk.f_blocks / 2**30, 2), "free": round(disk.f_frsize * disk.f_bavail / 2**30, 2)},
            "containers": containers, "memohaHealth": health(),
            "hermes": command(["pgrep", "-fc", "hermes"]), "hermesWebUI": command(["ss", "-lnt", "sport", "=", ":8787"]),
            "openbotWebGUI": openbot_gui_url,
            "openbotPort6080": command(["ss", "-lnt", "sport", "=", ":6080"]),
            "agents": agents, "memoryDatabases": memory_dbs, "sharedSpecs": specs,
            "lastSync": (ROOT / "LAST_SYNC_UTC").read_text().strip() if (ROOT / "LAST_SYNC_UTC").exists() else "never",
            "hermesSkills": [p.name for p in Path("/home/ubuntu/.hermes/skills/devops").glob("*") if p.is_dir()],
            "snapshotJob": command(["pgrep", "-fc", "migrate-export.sh"])}


class Handler(BaseHTTPRequestHandler):
    def allowed(self):
        try:
            return ipaddress.ip_address(self.client_address[0]) in ipaddress.ip_network("100.64.0.0/10")
        except ValueError:
            return False

    def send(self, code, body, content_type="text/html; charset=utf-8"):
        payload = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if not self.allowed():
            return self.send(403, "Forbidden")
        path = urlparse(self.path).path
        if path in ("/api/status", "/status.json"):
            return self.send(200, json.dumps(status()), "application/json")
        if path == "/logs":
            name = parse_qs(urlparse(self.path).query).get("service", ["memoha-web-1"])[0]
            if name not in {"memoha-web-1", "memoha-db-1", "memoha-worker-1"}:
                return self.send(400, "Invalid service")
            logs = command(["docker", "logs", "--tail", "100", name], timeout=8)
            return self.send(200, f"<pre>{html.escape(logs)}</pre>")
        if path != "/":
            return self.send(404, "Not found")
        data = status()
        rows = "".join(f"<tr><td>{html.escape(key)}</td><td>{html.escape(str(value))}</td></tr>" for key, value in data["containers"].items())
        agents = "".join(
            f"<li><strong>{html.escape(agent['role'])}</strong>: <code>{html.escape(agent['id'])}</code></li>"
            for agent in data["agents"]
        )
        openbot_gui_url = html.escape(data["openbotWebGUI"])
        body = f"""<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Control Center</title>
<style>body{{font:16px system-ui;background:#101b20;color:#ecf3ed;margin:auto;max-width:1100px;padding:24px}}h1{{font-size:2rem}}h2{{font-size:1.25rem}}main{{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}}section{{background:#203138;border:1px solid #345059;border-radius:14px;padding:18px}}a{{color:#8edcc4}}button{{background:#9adbbf;border:0;border-radius:8px;padding:10px;cursor:pointer;margin:4px 4px 4px 0}}table{{width:100%}}td{{padding:6px;border-bottom:1px solid #345059}}small{{color:#a9c1ba}}code{{word-break:break-all}}</style>
<h1>Memoha · Control Center</h1><p>Chỉ truy cập qua Tailscale · {html.escape(HOST)}:{PORT}</p><main>
<section><h2>System Health</h2><p>CPU load: {data['load']} · RAM: {data['memoryGiB']['MemTotal']} GiB, available {data['memoryGiB']['MemAvailable']} GiB<br>Swap: {data['memoryGiB']['SwapTotal']} GiB · Disk free: {data['diskGiB']['free']} GiB</p><table>{rows}</table><p>Memoha: {data['memohaHealth']} · Hermes processes: {data['hermes']}</p><a href="/api/status">JSON status</a> · <a href="/status.json">status.json</a></section>
<section><h2>OpenBot</h2><p><a href="{openbot_gui_url}">Mở OpenBot Web-GUI qua Tailscale</a></p><p>{len(data['agents'])} agents · {data['memoryDatabases']} memory databases · {data['sharedSpecs']} shared specs</p><small>Last sync: {html.escape(data['lastSync'])}</small><ul>{agents}</ul><p>Đồng bộ từ Windows: <code>python ops-control/sync-openbot.py</code></p></section>
<section><h2>Hermes</h2><p>Skills: {html.escape(', '.join(data['hermesSkills']))}</p><a href="https://ip-172-31-2-58.taild39c51.ts.net/">Mở Hermes WebUI qua Tailscale</a></section>
<section><h2>Quick Actions & Migration</h2><a href="/logs?service=memoha-web-1">Web logs</a> · <a href="/logs?service=memoha-worker-1">Worker logs</a> · <a href="http://{HOST}:3000/api/health">Health</a><form method="post" action="/action/restart"><input type="hidden" name="token" value="{TOKEN}"><button name="service" value="memoha-web-1">Restart Web</button><button name="service" value="memoha-worker-1">Restart Worker</button></form><form method="post" action="/action/snapshot"><input type="hidden" name="token" value="{TOKEN}"><button>Create Full Migration Snapshot</button></form><p><small>Restore: <code>sudo bash migrate-restore.sh BUNDLE.tar.gz</code>. OpenBot Windows runtime needs separate installation.</small></p></section></main></html>"""
        self.send(200, body)

    def do_POST(self):
        if not self.allowed() or self.headers.get("Origin") != f"http://{HOST}:{PORT}":
            return self.send(403, "Forbidden")
        length = int(self.headers.get("Content-Length", "0"))
        if length > 4096:
            return self.send(413, "Too large")
        data = parse_qs(self.rfile.read(length).decode())
        if data.get("token", [""])[0] != TOKEN:
            return self.send(403, "Forbidden")
        if self.path == "/action/restart":
            service = data.get("service", [""])[0]
            if service not in {"memoha-web-1", "memoha-worker-1"}:
                return self.send(400, "Invalid service")
            result = command(["docker", "restart", service], timeout=30)
        elif self.path == "/action/snapshot":
            log = OPS / "last-export.log"
            with log.open("a") as output:
                os.chmod(log, 0o600)
                subprocess.Popen([str(OPS / "migrate-export.sh")], stdout=output, stderr=output, start_new_session=True)
            result = "Snapshot started; check /srv/ops/last-export.log"
        else:
            return self.send(404, "Not found")
        self.send(200, f"<p>{html.escape(result)}</p><a href='/'>Back</a>")


if __name__ == "__main__":
    if ipaddress.ip_address(HOST) not in ipaddress.ip_network("100.64.0.0/10"):
        raise SystemExit("TAILSCALE_IP must be a Tailscale IPv4 address")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()