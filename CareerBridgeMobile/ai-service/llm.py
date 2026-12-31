"""Thin client for an external LLM API (Anthropic, OpenAI or Google Gemini) using plain HTTPS.

Configure in ai-service/.env (see .env.example). Nothing here pretends to be an AI: when no key is
configured the endpoints that need it return a clear 503 and the app says so.
"""
import json
import os
import re
import time
from pathlib import Path
from typing import Dict, List, Optional

import httpx

try:  # optional: read ai-service/.env
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).parent / ".env")
except ImportError:  # pragma: no cover
    pass

DEFAULT_MODELS = {
    "anthropic": "claude-haiku-5-5",
    "openai": "gpt-4o-mini",
    "gemini": "gemini-2.5-flash",
}
KEY_VARS = {"anthropic": "ANTHROPIC_API_KEY", "openai": "OPENAI_API_KEY", "gemini": "GEMINI_API_KEY"}
BASE_URLS = {
    "anthropic": "https://api.anthropic.com",
    "openai": "https://api.openai.com",
    "gemini": "https://generativelanguage.googleapis.com",
}
TIMEOUT = float(os.getenv("LLM_TIMEOUT", "60"))
RETRIES = int(os.getenv("LLM_RETRIES", "3"))  # extra attempts on 429/503 (provider busy)
GEMINI_MIN_OUTPUT_TOKENS = int(os.getenv("GEMINI_MIN_OUTPUT_TOKENS", "4096"))


class LLMError(Exception):
    """Raised for any problem talking to the LLM. `status` is the HTTP status we should answer with."""

    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


def provider() -> Optional[str]:
    explicit = os.getenv("LLM_PROVIDER", "").strip().lower()
    if explicit:
        return explicit if explicit in KEY_VARS else None
    return next((p for p, var in KEY_VARS.items() if os.getenv(var)), None)


def model(p: Optional[str] = None) -> Optional[str]:
    p = p or provider()
    return (os.getenv("LLM_MODEL") or DEFAULT_MODELS.get(p)) if p else None


def configured() -> bool:
    p = provider()
    return bool(p and os.getenv(KEY_VARS[p]))


def status() -> dict:
    p = provider()
    return {"configured": configured(), "provider": p, "model": model(p) if configured() else None}


def _require() -> str:
    p = provider()
    if not p:
        raise LLMError("No LLM provider set. Put ANTHROPIC_API_KEY (or OPENAI_API_KEY / GEMINI_API_KEY) in ai-service/.env and restart the AI service.", 503)
    if not os.getenv(KEY_VARS[p]):
        raise LLMError(f"{KEY_VARS[p]} is missing in ai-service/.env. Add it and restart the AI service.", 503)
    return p


def _post(url: str, headers: dict, payload: dict) -> dict:
    r = None
    for attempt in range(RETRIES + 1):
        try:
            r = httpx.post(url, headers=headers, json=payload, timeout=TIMEOUT)
        except httpx.TimeoutException:
            raise LLMError("The AI provider took too long to answer. Try again.", 504)
        except httpx.HTTPError:
            raise LLMError("Could not reach the AI provider. Check the internet connection of the computer running the AI service.", 502)
        if r.status_code in (429, 503) and attempt < RETRIES:
            time.sleep(2 * (attempt + 1))  # provider busy: wait 2s, 4s, 6s and try again
            continue
        break
    if r.status_code in (401, 403):
        raise LLMError("The AI provider rejected the API key. Check the key in ai-service/.env.", 502)
    if r.status_code == 429:
        raise LLMError("The AI provider rate limit or quota was hit. Wait a bit or check your plan.", 429)
    if r.status_code >= 400:
        try:
            detail = r.json()
            detail = (detail.get("error") or detail) if isinstance(detail, dict) else detail
            detail = detail.get("message", detail) if isinstance(detail, dict) else detail
        except ValueError:
            detail = r.text
        raise LLMError(f"AI provider error ({r.status_code}): {str(detail)[:200]}", 502)
    try:
        return r.json()
    except ValueError:
        raise LLMError("The AI provider sent an unreadable response.", 502)


def _complete_with(m: str, system: str, messages: List[Dict[str, str]], max_tokens: int, json_mode: bool, temperature: float) -> str:
    p = _require()
    key = os.getenv(KEY_VARS[p])
    base = os.getenv("LLM_BASE_URL", BASE_URLS[p]).rstrip("/")

    if p == "anthropic":
        data = _post(
            f"{base}/v1/messages",
            {"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
            {"model": m, "max_tokens": max_tokens, "system": system, "messages": messages},  # no temperature: some newer Claude models reject it
        )
        text = "".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text")
    elif p == "openai":
        payload = {
            "model": m, "max_completion_tokens": max_tokens, "temperature": temperature,
            "messages": [{"role": "system", "content": system}, *messages],
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}
        data = _post(f"{base}/v1/chat/completions", {"Authorization": f"Bearer {key}"}, payload)
        text = ((data.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
    else:  # gemini
        # Gemini counts its internal "thinking" tokens inside maxOutputTokens, so a small limit
        # cuts the JSON answer off half way. Give it more room, and switch thinking off on 2.5 Flash.
        cfg = {"maxOutputTokens": max(max_tokens, GEMINI_MIN_OUTPUT_TOKENS), "temperature": temperature}
        if m.startswith("gemini-2.5") and "pro" not in m:
            cfg["thinkingConfig"] = {"thinkingBudget": 0}
        if json_mode:
            cfg["responseMimeType"] = "application/json"
        data = _post(
            f"{base}/v1beta/models/{m}:generateContent",
            {"x-goog-api-key": key},
            {
                "systemInstruction": {"parts": [{"text": system}]},
                "contents": [{"role": "user" if x["role"] == "user" else "model", "parts": [{"text": x["content"]}]} for x in messages],
                "generationConfig": cfg,
            },
        )
        parts = (((data.get("candidates") or [{}])[0].get("content") or {}).get("parts")) or []
        text = "".join(x.get("text", "") for x in parts)

    text = text.strip()
    if not text:
        raise LLMError("The AI provider returned an empty answer. Try again.", 502)
    return text


def complete(system: str, messages: List[Dict[str, str]], max_tokens: int = 900, json_mode: bool = False, temperature: float = 0.4) -> str:
    """messages: [{"role": "user"|"assistant", "content": str}, ...] (must start with a user message).

    Tries LLM_MODEL first. If that fails and LLM_FALLBACK_MODEL is set, tries the fallback once."""
    p = _require()
    primary = model(p)
    fallback = os.getenv("LLM_FALLBACK_MODEL", "").strip()
    try:
        return _complete_with(primary, system, messages, max_tokens, json_mode, temperature)
    except LLMError as e:
        if fallback and fallback != primary and e.status in (429, 502, 503, 504):
            return _complete_with(fallback, system, messages, max_tokens, json_mode, temperature)
        raise


def parse_json(text: str) -> dict:
    """Pull the first JSON object out of a model answer (handles ```json fences and chatter around it)."""
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.I)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end <= start:
        raise ValueError("no JSON object")
    obj = json.loads(text[start:end + 1])
    if not isinstance(obj, dict):
        raise ValueError("JSON is not an object")
    return obj


def complete_json(system: str, user: str, max_tokens: int = 1400) -> dict:
    """Ask for a JSON object; retry once if the answer cannot be parsed."""
    msgs = [{"role": "user", "content": user}]
    text = complete(system, msgs, max_tokens=max_tokens, json_mode=True, temperature=0.3)
    try:
        return parse_json(text)
    except ValueError:
        print("RAW AI REPLY (unparseable):", repr(text)[:1500])  # visible in the AI service terminal for debugging
        msgs += [{"role": "assistant", "content": text[:2000]},
                 {"role": "user", "content": "That was not valid JSON. Reply again with ONLY the JSON object, no other text."}]
        text = complete(system, msgs, max_tokens=max_tokens, json_mode=True, temperature=0.0)
        try:
            return parse_json(text)
        except ValueError:
            print("RAW AI REPLY (retry, unparseable):", repr(text)[:1500])
            raise LLMError("The AI answer was not in the expected format. Try again.", 502)