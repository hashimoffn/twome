#!/usr/bin/env python3
"""
TwoMe — Paralel Universe Qərar Simulyatoru
Full-Stack Lokal Server (Statik fayllar + /api/status + /api/ai proxy)
"""

import json
import os
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent


def load_dotenv(env_path: Path) -> None:
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


load_dotenv(BASE_DIR / ".env")

GEMINI_FALLBACK_MODELS = [
    "gemini-3.5-flash",
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-3.1-flash-lite",
]


def call_gemini(api_key: str, system_prompt: str, user_prompt: str, expect_json: bool = False, history=None) -> str:
    contents = []
    if isinstance(history, list):
        for msg in history[-8:]:
            role = "model" if msg.get("role") in ("assistant", "model") else "user"
            text = str(msg.get("text", "")).strip()
            if text:
                contents.append({"role": role, "parts": [{"text": text[:8000]}]})

    contents.append({"role": "user", "parts": [{"text": user_prompt}]})

    gen_config = {
        "temperature": 0.72 if not expect_json else 0.6,
        "maxOutputTokens": 8192,
        "thinkingConfig": {"thinkingBudget": 0},
    }
    if expect_json:
        gen_config["responseMimeType"] = "application/json"

    payload = json.dumps(
        {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": gen_config,
        }
    ).encode("utf-8")

    last_error = "Gemini API cavab vermədi."
    for model_name in GEMINI_FALLBACK_MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
        req = urllib.request.Request(
            url,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=32) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
                text_chunks = [
                    p.get("text", "")
                    for p in parts
                    if not p.get("thought") and isinstance(p.get("text"), str)
                ]
                answer = "\n".join(text_chunks).strip()
                if answer:
                    return answer
                last_error = f"{model_name} boş cavab qaytardı."
        except urllib.error.HTTPError as http_err:
            err_raw = http_err.read().decode("utf-8", errors="replace")
            try:
                err_json = json.loads(err_raw)
                msg = err_json.get("error", {}).get("message", err_raw[:200])
            except Exception:
                msg = err_raw[:200]
            last_error = f"HTTP {http_err.code} ({model_name}): {msg}"
            # Açar yanlışdırsa (400/401/403 API key invalid), digər modelləri yoxlamağa ehtiyac yoxdur
            if http_err.code in (400, 401) and "key" in msg.lower():
                break
            continue
        except Exception as exc:
            last_error = f"{model_name} şəbəkə xətası: {exc}"
            continue

    raise RuntimeError(last_error)


def call_openai(api_key: str, system_prompt: str, user_prompt: str, expect_json: bool = False, history=None) -> str:
    messages = [{"role": "system", "content": system_prompt}]
    if isinstance(history, list):
        for msg in history[-8:]:
            role = "assistant" if msg.get("role") in ("assistant", "model") else "user"
            text = str(msg.get("text", "")).strip()
            if text:
                messages.append({"role": role, "content": text[:8000]})
    messages.append({"role": "user", "content": user_prompt})

    body_dict = {
        "model": "gpt-4o-mini",
        "messages": messages,
        "temperature": 0.7,
    }
    if expect_json:
        body_dict["response_format"] = {"type": "json_object"}

    req = urllib.request.Request(
        "https://api.openai.com/v1/chat/completions",
        data=json.dumps(body_dict).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=32) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return data["choices"][0]["message"]["content"].strip()
    except urllib.error.HTTPError as http_err:
        err_raw = http_err.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"OpenAI HTTP {http_err.code}: {err_raw[:240]}") from http_err


class TwoMeHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, format, *args):
        try:
            super().log_message(format, *args)
        except Exception:
            pass

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def _send_json(self, status_code: int, payload: dict):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path.startswith("/api/status"):
            server_key = os.environ.get("GEMINI_API_KEY", "").strip()
            self._send_json(
                200,
                {
                    "ok": True,
                    "app": "TwoMe Parallel Universe",
                    "hasServerKey": bool(server_key),
                    "provider": "gemini",
                    "models": GEMINI_FALLBACK_MODELS,
                },
            )
            return

        # Təhlükəsizlik: .env faylına birbaşa HTTP girişini blokla
        if self.path.split("?")[0] in ("/.env", "/server.py"):
            self._send_json(403, {"ok": False, "error": "Giriş qadağandır."})
            return

        super().do_GET()

    def do_POST(self):
        if not self.path.startswith("/api/ai"):
            self._send_json(404, {"ok": False, "error": "Endpoint tapılmadı."})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            self._send_json(400, {"ok": False, "error": "Yanlış JSON formatı."})
            return

        provider = str(body.get("provider") or "gemini").lower()
        custom_key = str(body.get("apiKey") or "").strip()
        system_prompt = str(body.get("systemPrompt") or "").strip()
        user_prompt = str(body.get("userPrompt") or "").strip()
        expect_json = bool(body.get("expectJson", False))
        history = body.get("history") or []

        if not user_prompt:
            self._send_json(400, {"ok": False, "error": "Sorğu mətni boşdur."})
            return

        api_key = custom_key or os.environ.get("GEMINI_API_KEY", "").strip()
        if not api_key:
            self._send_json(
                401,
                {
                    "ok": False,
                    "error": "API açarı təyin edilməyib. Tənzimləmələrdən açar əlavə edin və ya Demo rejimini seçin.",
                },
            )
            return

        try:
            if provider == "openai" and custom_key:
                output = call_openai(api_key, system_prompt, user_prompt, expect_json, history)
            else:
                output = call_gemini(api_key, system_prompt, user_prompt, expect_json, history)

            if expect_json:
                cleaned = output.strip()
                if cleaned.startswith("```"):
                    cleaned = cleaned.split("\n", 1)[-1]
                    if cleaned.endswith("```"):
                        cleaned = cleaned[:-3]
                parsed = json.loads(cleaned.strip())
                self._send_json(200, {"ok": True, "data": parsed})
            else:
                self._send_json(200, {"ok": True, "text": output})
        except Exception as exc:
            self._send_json(502, {"ok": False, "error": str(exc)})


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8765"))
    server = ReusableThreadingHTTPServer(("0.0.0.0", port), TwoMeHandler)
    print(f"TwoMe Parallel Universe serveri aktivdir: http://localhost:{port}")
    server.serve_forever()
