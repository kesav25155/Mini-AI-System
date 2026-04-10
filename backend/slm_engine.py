"""
SLM Engine – Small Language Model integration via the HuggingFace Inference API.

Model: google/flan-t5-small (~300M params, instruction-tuned, CPU-friendly)
Free to call at low rate without authentication; faster with HF_TOKEN env var.

Falls back gracefully to None when:
  - The model is loading (cold start)
  - The API is unreachable
  - A timeout occurs

The caller is always responsible for falling back to template-generated text.
"""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from typing import Optional

HF_MODEL   = "google/flan-t5-small"
HF_API_URL = f"https://api-inference.huggingface.co/models/{HF_MODEL}"
HF_TOKEN   = os.environ.get("HF_TOKEN", "")

_status: dict = {"available": None, "checked_at": 0.0}
_CHECK_TTL    = 120


def _post(prompt: str, max_new_tokens: int = 120, timeout: int = 10) -> Optional[str]:
    headers = {"Content-Type": "application/json"}
    if HF_TOKEN:
        headers["Authorization"] = f"Bearer {HF_TOKEN}"
    payload = json.dumps({
        "inputs": prompt,
        "parameters": {
            "max_new_tokens": max_new_tokens,
            "temperature": 0.3,
            "do_sample": False,
        },
        "options": {"wait_for_model": True},
    }).encode()
    req = urllib.request.Request(HF_API_URL, data=payload, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read())
            if isinstance(data, list) and data:
                text = data[0].get("generated_text", "").strip()
                return text if text else None
    except Exception:
        return None


def is_available() -> bool:
    now = time.time()
    if _status["available"] is not None and (now - _status["checked_at"]) < _CHECK_TTL:
        return bool(_status["available"])
    probe = _post("Respond with yes or no: is 10 greater than 5?", max_new_tokens=5, timeout=8)
    _status["available"] = probe is not None
    _status["checked_at"] = now
    return bool(_status["available"])


def get_status() -> dict:
    available = is_available()
    return {
        "available": available,
        "model": HF_MODEL,
        "model_type": "Small Language Model (SLM)",
        "provider": "HuggingFace Inference API",
        "fallback": "Template-based response generator",
        "token_configured": bool(HF_TOKEN),
        "checked_at": _status["checked_at"],
    }


def enhance_chat_reply(user_query: str, problem: str, root_cause: str, suggestion: str) -> Optional[str]:
    """
    Use the SLM to generate a concise, natural-sounding explanation to accompany
    the template-generated structured response.
    Returns None if the SLM is unavailable — caller should use the template reply.
    """
    if not is_available():
        return None
    prompt = (
        f"You are a database performance expert for an insurance system.\n"
        f"User question: {user_query[:180]}\n"
        f"Identified problem: {problem}\n"
        f"Root cause: {root_cause[:220]}\n"
        f"In one clear sentence, explain the core issue to the user:"
    )
    return _post(prompt, max_new_tokens=100)


def suggest_system_action(category: str, problem: str) -> Optional[str]:
    """
    Use the SLM to generate a system-level architectural recommendation
    for the matched performance category.
    Returns None if the SLM is unavailable.
    """
    if not is_available():
        return None
    prompt = (
        f"Database performance category: {category}.\n"
        f"Problem: {problem}\n"
        f"Suggest one system-level architectural improvement in one sentence:"
    )
    return _post(prompt, max_new_tokens=80)
