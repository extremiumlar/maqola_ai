import json
import os
import re
import secrets
import threading
import uuid
from datetime import timedelta
from pathlib import Path
import time
import urllib.error
import urllib.parse
import urllib.request

from django.contrib.auth import (
    authenticate,
    login as auth_login,
    logout as auth_logout,
    update_session_auth_hash,
)
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.conf import settings
from django.http import HttpResponseBadRequest, JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .models import AISource, AnnotationSuggestion, Article, IMRADReview, Keyword, Topic
from .password_uz import translate_password_messages_to_uz

_last_gemini_error: str | None = None

_reset_lock = threading.Lock()
_reset_codes: dict[str, dict] = {}
_reset_sessions: dict[str, dict] = {}
_RESET_CODE_TTL_SEC = 15 * 60
_RESET_SESSION_TTL_SEC = 15 * 60


def _purge_expired_password_reset_stores() -> None:
    now = time.monotonic()
    for k, v in list(_reset_codes.items()):
        if v["exp"] < now:
            _reset_codes.pop(k, None)
    for k, v in list(_reset_sessions.items()):
        if v["exp"] < now:
            _reset_sessions.pop(k, None)


def _normalize_reset_code(raw) -> str | None:
    """Faqat raqamlar; 6 tadan kam bo'lsa chapdan 0 bilan to'ldiriladi (konsoldagi 001234 = 1234)."""
    if raw is None:
        return None
    digits = "".join(c for c in str(raw).strip() if c.isdigit())
    if not digits:
        return None
    if len(digits) > 6:
        return None
    return digits.zfill(6)


def ai_provider():
    """Har chaqiruvda o'qiladi (.env settings yuklangach to'g'ri bo'ladi). Standart: gemini."""
    explicit = os.getenv("AI_PROVIDER", "").strip().lower()
    if explicit == "ollama":
        return "ollama"
    return "gemini"


def gemini_model_id():
    return os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()


def gemini_api_base_url():
    return os.getenv(
        "GEMINI_API_BASE", "https://generativelanguage.googleapis.com/v1beta"
    ).rstrip("/")


def _gemini_model_chain():
    """Birinchi — asosiy model, keyin 503/UNAVAILABLE uchun zaxiralar."""
    primary = gemini_model_id()
    raw = os.getenv("GEMINI_FALLBACK_MODELS", "").strip()
    if raw:
        fallbacks = [x.strip() for x in raw.split(",") if x.strip()]
    else:
        fallbacks = [
            "gemini-2.5-flash-lite",
            "gemini-flash-latest",
            "gemini-2.0-flash-lite",
        ]
    seen = set()
    chain = []
    for m in [primary] + fallbacks:
        if m and m not in seen:
            seen.add(m)
            chain.append(m)
    return chain


def _gemini_http_timeout():
    try:
        return max(15.0, float(os.getenv("GEMINI_HTTP_TIMEOUT_SEC", "50")))
    except ValueError:
        return 50.0


def _gemini_max_chain_models():
    try:
        return max(1, min(6, int(os.getenv("GEMINI_MAX_CHAIN", "3"))))
    except ValueError:
        return 3


def _gemini_max_output_tokens():
    """Javob hajmini cheklash ko'pincha vaqtni qisqartiradi. IMRAD uchun kerak bo'lsa .env da oshiring."""
    raw = os.getenv("GEMINI_MAX_OUTPUT_TOKENS", "8192").strip()
    try:
        v = int(raw)
        return max(256, min(v, 32768))
    except ValueError:
        return 8192


def _gemini_http_should_try_other_model(status_code, err_body: str) -> bool:
    if status_code in (503, 429, 502, 408):
        return True
    if not err_body:
        return False
    low = err_body.lower()
    return (
        "unavailable" in low
        or "high demand" in low
        or "overloaded" in low
        or "resource_exhausted" in low
    )


def _gemini_post_model(mid, api_key, prompt_text, temperature, json_mime):
    """Bitta modelga bitta so'rov. (matn, None) yoki (None, (status, body))."""
    url = (
        f"{gemini_api_base_url()}/models/{mid}:generateContent"
        f"?key={urllib.parse.quote_plus(api_key)}"
    )
    gen_cfg = {
        "temperature": temperature,
        "maxOutputTokens": _gemini_max_output_tokens(),
    }
    if json_mime:
        gen_cfg["responseMimeType"] = "application/json"
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt_text}]}],
        "generationConfig": gen_cfg,
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=_gemini_http_timeout()) as response:
            data = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        try:
            err_body = exc.read().decode("utf-8", errors="replace")
        except OSError:
            err_body = str(exc)
        return None, (exc.code, err_body)
    except TimeoutError as exc:
        return None, (408, f"timeout: {exc}")
    except (urllib.error.URLError, ValueError, json.JSONDecodeError) as exc:
        msg = str(exc)
        if "timed out" in msg.lower() or "time out" in msg.lower():
            return None, (408, msg)
        return None, (None, msg)

    candidates = data.get("candidates") or []
    if not candidates:
        return None, (200, "empty candidates")
    parts = (candidates[0].get("content") or {}).get("parts") or []
    texts = []
    for p in parts:
        t = (p or {}).get("text")
        if t:
            texts.append(str(t))
    out = "\n".join(texts).strip() or None
    if out:
        return out, None
    return None, (200, "empty text parts")


def _gemini_api_key():
    return (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()


def home(request):
    return render(request, "maqola/home.html")


def write_page(request):
    return render(
        request,
        "maqola/write.html",
        {
            "ai_provider": ai_provider(),
            "ai_model_label": gemini_model_id() if ai_provider() == "gemini" else OLLAMA_MODEL,
        },
    )


def _parse_json(request):
    try:
        return json.loads(request.body.decode("utf-8") or "{}")
    except json.JSONDecodeError:
        return None


def _serialize_user(user: User):
    full_name = user.get_full_name().strip() or user.username
    return {
        "id": user.id,
        "fullName": full_name,
        "email": user.email,
        "joinedAt": user.date_joined.isoformat(),
    }


def _password_validation_error_response(exc: ValidationError):
    msgs = []
    if hasattr(exc, "messages"):
        msgs = list(exc.messages)
    elif getattr(exc, "error_list", None):
        msgs = [str(e) for e in exc.error_list]
    elif getattr(exc, "message", None):
        msgs = [str(exc.message)] if not isinstance(exc.message, list) else [str(m) for m in exc.message]
    if not msgs:
        msgs = [str(exc)]
    msgs = translate_password_messages_to_uz(msgs)
    return JsonResponse(
        {"error": msgs[0], "password_errors": msgs},
        status=400,
    )


def _strip_html(raw):
    if not raw:
        return ""
    text = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", raw)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _extract_json_object(text):
    if not text:
        raise ValueError("empty")
    t = text.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", t, re.IGNORECASE)
    if fence:
        t = fence.group(1).strip()
    return json.loads(t)


def _gemini_generate(prompt_text, temperature=0.5):
    global _last_gemini_error
    _last_gemini_error = None
    api_key = _gemini_api_key()
    if not api_key:
        _last_gemini_error = (
            "API kalit topilmadi. Loyiha ildizida .env yarating: GEMINI_API_KEY=... "
            "(fayl: maqola_ai/.env)"
        )
        return None

    chain = _gemini_model_chain()[: _gemini_max_chain_models()]
    notes = []
    t_budget = time.monotonic()
    try:
        budget_sec = max(30.0, float(os.getenv("GEMINI_TOTAL_BUDGET_SEC", "140")))
    except ValueError:
        budget_sec = 140.0

    for idx, mid in enumerate(chain):
        if time.monotonic() - t_budget > budget_sec:
            _last_gemini_error = (
                f"Umumiy vaqt cheklovi ({int(budget_sec)}s) tugadi. "
                "GEMINI_HTTP_TIMEOUT_SEC yoki GEMINI_MAX_CHAIN ni .env da tekshiring."
            )
            return None
        text, err = _gemini_post_model(mid, api_key, prompt_text, temperature, json_mime=True)
        if text:
            return text

        status, body = err if err else (None, "")
        body = body or ""
        notes.append(f"{mid}: HTTP {status} {body[:200]}")

        if status == 400 and "responseMimeType" in body:
            text, err2 = _gemini_post_model(mid, api_key, prompt_text, temperature, json_mime=False)
            if text:
                return text
            if err2:
                status, body = err2
                body = body or ""

        if status == 503 and idx == 0:
            time.sleep(float(os.getenv("GEMINI_RETRY_SLEEP_SEC", "1.0")))
            text, err = _gemini_post_model(mid, api_key, prompt_text, temperature, json_mime=True)
            if text:
                return text
            if err:
                status, body = err
                body = body or ""

        if _gemini_http_should_try_other_model(status, body):
            continue
        if status in (401, 403):
            _last_gemini_error = body[:900] if body else str(status)
            return None
        if idx + 1 < len(chain):
            continue
        _last_gemini_error = body[:900] if body else str(status)
        return None

    _last_gemini_error = " | ".join(notes)[:900]
    return None


def _ollama_generate(prompt_text, temperature=0.5):
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt_text,
        "stream": False,
        "options": {"temperature": temperature},
    }
    req = urllib.request.Request(
        "http://127.0.0.1:11434/api/generate",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=180) as response:
            data = json.loads(response.read().decode("utf-8"))
            return data.get("response", "")
    except (urllib.error.HTTPError, urllib.error.URLError, ValueError, KeyError):
        return None


def _ai_unavailable_detail(provider):
    if provider == "gemini":
        if _last_gemini_error:
            return _last_gemini_error
        return "Gemini javob bermadi. GEMINI_API_KEY tekshiring yoki /api/ai/health/ oching."
    return "Ollama ishlamayapti yoki model yo'q."


def _ai_generate(prompt_text, temperature=0.55):
    prov = ai_provider()
    if prov == "gemini":
        raw = _gemini_generate(prompt_text, temperature=temperature)
        if raw:
            return raw, "gemini"
        return None, "gemini"
    if prov == "ollama":
        raw = _ollama_generate(prompt_text, temperature=temperature)
        if raw:
            return raw, "ollama"
        return None, "ollama"
    return None, prov


def _extract_keywords(content, limit=15):
    plain = _strip_html(content)
    words = re.findall(r"[A-Za-zА-Яа-я0-9']+", plain.lower())
    stop_words = {
        "the",
        "and",
        "for",
        "with",
        "that",
        "this",
        "from",
        "have",
        "were",
        "which",
        "there",
        "about",
        "into",
        "ham",
        "uchun",
        "bilan",
        "yoki",
        "emas",
        "kabi",
        "va",
        "bu",
    }
    freq = {}
    for word in words:
        if len(word) < 4 or word in stop_words:
            continue
        freq[word] = freq.get(word, 0) + 1
    return [w for w, _ in sorted(freq.items(), key=lambda x: x[1], reverse=True)[:limit]]


@csrf_exempt
@require_POST
def ai_annotations(request):
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")
    topic_name = (payload.get("topic") or "").strip()
    if not topic_name:
        return HttpResponseBadRequest("topic is required")

    prompt = f"""Mavzu: {topic_name}
Ilmiy maqola uchun o'zbek tilida 4 ta mukammal annotatsiya yozing.
Har biri 6-8 jumla bo'lsin va mavzuni to'liq ochsin.
Faqat JSON qaytaring:
{{"annotatsiyalar": ["...", "...", "...", "..."]}}
"""
    raw, provider = _ai_generate(prompt, temperature=0.6)
    if not raw:
        return JsonResponse(
            {"error": "AI service unavailable", "detail": _ai_unavailable_detail(provider)},
            status=503,
        )
    try:
        obj = _extract_json_object(raw)
        suggestions = [str(x).strip() for x in obj.get("annotatsiyalar", []) if str(x).strip()]
    except (json.JSONDecodeError, ValueError, TypeError, KeyError):
        return JsonResponse(
            {"error": "AI response parse error", "detail": "AI JSON formatda qaytarmadi.", "raw": raw[:800]},
            status=502,
        )
    if len(suggestions) < 3:
        return JsonResponse(
            {"error": "AI insufficient content", "detail": "AI kamida 3 ta annotatsiya qaytarmadi.", "raw": raw[:800]},
            status=502,
        )
    return JsonResponse({"topic": topic_name, "suggestions": suggestions[:5], "source": provider})


@csrf_exempt
@require_POST
def ai_topic_opinion(request):
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")
    topic_name = (payload.get("topic") or "").strip()
    if not topic_name:
        return HttpResponseBadRequest("topic is required")

    prompt = f"""Mavzu: {topic_name}
Qisqa ilmiy fikr yozing (o'zbek tilida):
- 1 yoki 2 ta paragraf bo'lsin, jami matn taxminan 350-600 so'zdan oshmasin, juda uzun yozmang.
- Aynan 5 ta adabiyot qaytaring (ko'p emas, kam emas). Ulardan kamida 2 tasi o'zbek tilidagi manbalar bo'lsin.

Faqat JSON:
{{
  "fikr": "...",
  "adabiyotlar": [
    {{
      "sarlavha": "",
      "mualliflar": "",
      "nashr_yili": "",
      "nashriyot_yoki_jurnal": "",
      "til": "o'zbek",
      "url": "",
      "eslatma": ""
    }}
  ]
}}
adabiyotlar ro'yxati aynan 5 ta elementdan iborat bo'lsin.
"""
    raw, provider = _ai_generate(prompt, temperature=0.55)
    if not raw:
        return JsonResponse(
            {"error": "AI service unavailable", "detail": _ai_unavailable_detail(provider)},
            status=503,
        )
    try:
        obj = _extract_json_object(raw)
        opinion = (obj.get("fikr") or "").strip()
        sources = []
        for row in obj.get("adabiyotlar") or []:
            if not isinstance(row, dict):
                continue
            title = (row.get("sarlavha") or row.get("title") or "").strip()
            if not title:
                continue
            sources.append(
                {
                    "title": title,
                    "author": (row.get("mualliflar") or row.get("author") or "").strip(),
                    "year": str(row.get("nashr_yili") or row.get("year") or "").strip(),
                    "publisher": (row.get("nashriyot_yoki_jurnal") or row.get("publisher") or "").strip(),
                    "language": (row.get("til") or row.get("language") or "").strip(),
                    "url": (row.get("url") or "").strip(),
                    "note": (row.get("eslatma") or row.get("note") or "").strip(),
                }
            )
        sources = sources[:5]
        try:
            max_fikr_chars = int(os.getenv("OPINION_MAX_CHARS", "2200"))
        except ValueError:
            max_fikr_chars = 2200
        max_fikr_chars = max(500, min(max_fikr_chars, 8000))
        if len(opinion) > max_fikr_chars:
            opinion = opinion[: max_fikr_chars - 3].rstrip() + "..."
    except (json.JSONDecodeError, ValueError, TypeError, KeyError):
        return JsonResponse(
            {"error": "AI response parse error", "detail": "AI JSON formatda qaytarmadi.", "raw": raw[:1200]},
            status=502,
        )
    if not opinion or len(sources) < 3:
        return JsonResponse(
            {"error": "AI insufficient content", "detail": "AI yetarli fikr yoki kamida 3 ta adabiyot qaytarmadi.", "raw": raw[:1200]},
            status=502,
        )
    return JsonResponse({"topic": topic_name, "opinion": opinion, "sources": sources[:5], "source": provider})


@csrf_exempt
@require_POST
def create_article(request):
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")

    topic_name = (payload.get("topic") or "").strip()
    title = (payload.get("title") or "").strip()
    content = (payload.get("content") or "").strip()
    status = (payload.get("status") or Article.STATUS_DRAFT).strip()
    if not topic_name or not title or not content:
        return HttpResponseBadRequest("topic, title, content are required")

    topic, _ = Topic.objects.get_or_create(name=topic_name)
    article = Article.objects.create(topic=topic, title=title, content=content, status=status)

    for suggestion in (payload.get("annotations") or [])[:5]:
        AnnotationSuggestion.objects.create(article=article, content=str(suggestion))

    for source in payload.get("sources") or []:
        if not isinstance(source, dict):
            continue
        title_line = (source.get("title") or source.get("sarlavha") or "").strip()
        if not title_line:
            continue
        AISource.objects.create(
            article=article,
            title=title_line[:255],
            url=str(source.get("url", ""))[:500],
            year=str(source.get("year") or source.get("nashr_yili") or "")[:10],
            snippet=str(source.get("note") or source.get("eslatma") or "")[:4000],
        )

    return JsonResponse({"id": article.id, "status": article.status}, status=201)


@csrf_exempt
@require_POST
def auth_register(request):
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")

    full_name = (payload.get("fullName") or "").strip()
    email = (payload.get("email") or "").strip().lower()
    password = payload.get("password") or ""
    if not full_name or not email or not password:
        return HttpResponseBadRequest("fullName, email, password are required")
    if User.objects.filter(username=email).exists():
        return JsonResponse({"error": "Bu email bilan foydalanuvchi allaqachon mavjud."}, status=409)

    first_name, _, last_name = full_name.partition(" ")
    provisional = User(
        username=email,
        email=email,
        first_name=first_name.strip(),
        last_name=last_name.strip(),
    )
    try:
        validate_password(password, user=provisional)
    except ValidationError as exc:
        return _password_validation_error_response(exc)

    user = User.objects.create_user(
        username=email,
        email=email,
        password=password,
        first_name=first_name.strip(),
        last_name=last_name.strip(),
    )
    auth_login(request, user)
    return JsonResponse({"user": _serialize_user(user)}, status=201)


@csrf_exempt
@require_POST
def auth_login_view(request):
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")

    email = (payload.get("email") or "").strip().lower()
    password = payload.get("password") or ""
    if not email or not password:
        return HttpResponseBadRequest("email and password are required")

    user = authenticate(request, username=email, password=password)
    if not user:
        return JsonResponse({"error": "Email yoki parol noto'g'ri."}, status=401)
    auth_login(request, user)
    return JsonResponse({"user": _serialize_user(user)})


@csrf_exempt
@require_POST
def auth_logout_view(request):
    auth_logout(request)
    return JsonResponse({"ok": True})


@require_GET
def auth_me(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Unauthorized"}, status=401)
    return JsonResponse({"user": _serialize_user(request.user)})


@csrf_exempt
@require_POST
def auth_profile_update(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Unauthorized"}, status=401)
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")

    user = request.user
    full_name = (payload.get("fullName") or "").strip()
    email = (payload.get("email") or "").strip().lower()

    if not full_name and not email:
        return HttpResponseBadRequest("At least one of fullName or email is required")

    if full_name:
        fn, _, ln = full_name.partition(" ")
        user.first_name = fn.strip()
        user.last_name = ln.strip()

    if email:
        if User.objects.filter(username=email).exclude(pk=user.pk).exists():
            return JsonResponse({"error": "Bu email bilan boshqa akkaunt allaqachon mavjud."}, status=409)
        user.email = email
        user.username = email

    user.save()
    return JsonResponse({"user": _serialize_user(user)})


@csrf_exempt
@require_POST
def auth_password_change(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Unauthorized"}, status=401)
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")

    old_password = payload.get("oldPassword") or ""
    new_password = payload.get("newPassword") or ""
    if not old_password or not new_password:
        return HttpResponseBadRequest("oldPassword and newPassword are required")

    user = request.user
    if not user.check_password(old_password):
        return JsonResponse({"error": "Joriy parol noto'g'ri."}, status=400)

    try:
        validate_password(new_password, user=user)
    except ValidationError as exc:
        return _password_validation_error_response(exc)

    user.set_password(new_password)
    user.save()
    update_session_auth_hash(request, user)
    return JsonResponse({"user": _serialize_user(user)})


@csrf_exempt
@require_POST
def auth_password_reset_request(request):
    """Email bo'yicha tiklash: DEBUG da 6 xonali kod server konsoliga chiqadi."""
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")
    email = (payload.get("email") or "").strip().lower()
    if not email:
        return HttpResponseBadRequest("email is required")

    user = User.objects.filter(username=email).first()
    if user and settings.DEBUG:
        code = f"{secrets.randbelow(1_000_000):06d}"
        with _reset_lock:
            _purge_expired_password_reset_stores()
            _reset_codes[email] = {
                "code": code,
                "user_id": user.pk,
                "exp": time.monotonic() + _RESET_CODE_TTL_SEC,
            }
        expires_wall = timezone.now() + timedelta(seconds=_RESET_CODE_TTL_SEC)
        expires_str = expires_wall.strftime("%Y-%m-%d %H:%M:%S %Z")
        print(
            f"\n{'=' * 56}\n"
            f"[Parol tiklash]  email: {email}\n"
            f"                 kod:  {code}\n"
            f"                 yaroqlilik: {_RESET_CODE_TTL_SEC // 60} daqiqa "
            f"(tugash vaqti: {expires_str})\n"
            f"{'=' * 56}\n",
            flush=True,
        )
    return JsonResponse({"ok": True})


@csrf_exempt
@require_POST
def auth_password_reset_verify_code(request):
    """Konsoldagi kodni tekshiradi, bir martalik resetToken beradi."""
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")
    email = (payload.get("email") or "").strip().lower()
    code_norm = _normalize_reset_code(payload.get("code"))
    if not email or not code_norm:
        return HttpResponseBadRequest("email and a valid 6-digit code are required")

    err = JsonResponse(
        {"error": "Kod noto'g'ri yoki muddati o'tgan. Qayta urinib ko'ring."},
        status=400,
    )

    with _reset_lock:
        _purge_expired_password_reset_stores()
        entry = _reset_codes.get(email)
        if not entry:
            return err
        if entry["exp"] < time.monotonic():
            _reset_codes.pop(email, None)
            return err
        if entry["code"] != code_norm:
            return err
        _reset_codes.pop(email, None)
        reset_token = secrets.token_urlsafe(32)
        _reset_sessions[reset_token] = {
            "user_id": entry["user_id"],
            "exp": time.monotonic() + _RESET_SESSION_TTL_SEC,
        }

    return JsonResponse({"resetToken": reset_token})


@csrf_exempt
@require_POST
def auth_password_reset_confirm(request):
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")
    new_password = payload.get("newPassword") or ""
    reset_token = (payload.get("resetToken") or "").strip()

    if reset_token:
        if not new_password:
            return HttpResponseBadRequest("newPassword is required")
        with _reset_lock:
            _purge_expired_password_reset_stores()
            sess = _reset_sessions.get(reset_token)
            if not sess or sess["exp"] < time.monotonic():
                if sess:
                    _reset_sessions.pop(reset_token, None)
                return JsonResponse(
                    {"error": "Tiklash muddati o'tgan. Parolni tiklashni boshidan boshlang."},
                    status=400,
                )
            user_id = sess["user_id"]
            _reset_sessions.pop(reset_token, None)
        try:
            user = User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return JsonResponse(
                {"error": "Tiklash havolasi yaroqsiz yoki muddati o'tgan."},
                status=400,
            )
        try:
            validate_password(new_password, user=user)
        except ValidationError as exc:
            return _password_validation_error_response(exc)
        user.set_password(new_password)
        user.save()
        return JsonResponse({"ok": True})

    uid_b64 = (payload.get("uid") or "").strip()
    token = (payload.get("token") or "").strip()
    if not uid_b64 or not token or not new_password:
        return HttpResponseBadRequest(
            "Provide resetToken and newPassword, or uid, token, and newPassword"
        )

    try:
        pk = int(force_str(urlsafe_base64_decode(uid_b64)))
        user = User.objects.get(pk=pk)
    except (ValueError, TypeError, OverflowError, User.DoesNotExist):
        return JsonResponse(
            {"error": "Tiklash havolasi yaroqsiz yoki muddati o'tgan."},
            status=400,
        )

    if not default_token_generator.check_token(user, token):
        return JsonResponse(
            {"error": "Tiklash havolasi yaroqsiz yoki muddati o'tgan."},
            status=400,
        )

    try:
        validate_password(new_password, user=user)
    except ValidationError as exc:
        return _password_validation_error_response(exc)

    user.set_password(new_password)
    user.save()
    return JsonResponse({"ok": True})


_MAX_IMAGE_BYTES = 5 * 1024 * 1024
_ALLOWED_IMAGE_EXT = {".png", ".jpg", ".jpeg", ".gif", ".webp"}


@csrf_exempt
@require_POST
def upload_article_image(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Unauthorized"}, status=401)
    f = request.FILES.get("file")
    if not f:
        return JsonResponse({"error": "file is required"}, status=400)
    if f.size > _MAX_IMAGE_BYTES:
        return JsonResponse({"error": "Rasm 5 MB dan katta bo'lmasligi kerak."}, status=400)

    name_lower = (f.name or "").lower()
    ext = ""
    if "." in name_lower:
        ext = "." + name_lower.rsplit(".", 1)[-1]
    if ext not in _ALLOWED_IMAGE_EXT:
        ct = (getattr(f, "content_type", None) or "").lower()
        if "png" in ct:
            ext = ".png"
        elif "jpeg" in ct or "jpg" in ct:
            ext = ".jpg"
        elif "gif" in ct:
            ext = ".gif"
        elif "webp" in ct:
            ext = ".webp"
        else:
            return JsonResponse({"error": "Faqat rasm (png, jpg, gif, webp)."}, status=400)

    uploads = Path(settings.MEDIA_ROOT) / "uploads"
    uploads.mkdir(parents=True, exist_ok=True)
    fname = f"{uuid.uuid4().hex}{ext}"
    dest = uploads / fname
    with dest.open("wb") as out:
        for chunk in f.chunks():
            out.write(chunk)

    media_url = settings.MEDIA_URL
    if not media_url.endswith("/"):
        media_url += "/"
    path = f"{media_url}uploads/{fname}"
    url = request.build_absolute_uri(path)
    return JsonResponse({"url": url})


@csrf_exempt
@require_POST
def ai_imrad_edit(request):
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")
    article_id = payload.get("article_id")
    if not article_id:
        return HttpResponseBadRequest("article_id is required")

    try:
        article = Article.objects.get(id=article_id)
    except Article.DoesNotExist:
        return HttpResponseBadRequest("article not found")

    intro = "Kirish bo'limida muammo bayoni va dolzarblikni yanada aniqroq oching."
    methods = "Metodlar bo'limida namuna, vosita va tahlil ketma-ketligini aniq yozing."
    results = "Natijalarni jadval yoki sonli ko'rsatkichlar bilan mustahkamlang."
    discussion = "Muhokamada natijalarni boshqa adabiyotlar bilan taqqoslang."
    revised = article.content
    provider_used = "static"

    plain = _strip_html(article.content)
    if len(plain) > 14000:
        plain = plain[:14000] + "\n\n[Matn qisqartirildi — to'liq matn saqlangan]"

    prompt = f"""Sarlavha: {article.title}
Mavzu (topic): {article.topic.name}

Quyidagi ilmiy maqola matnini IMRAD (Introduction, Methods, Results, Discussion) bo'yicha tahlil qiling.
O'zbek tilida javob bering. revised_content maydonida maqolani CKEditor uchun HTML shaklida yaxshilangan versiyasini yozing (sarlavha darajasidagi teglardan foydalanmang, faqat <p>, <ul>, <li>, <strong>, <em>).

Faqat JSON qaytaring:
{{
  "introduction": "Kirish bo'limi bo'yicha aniq tavsiyalar (4-7 jumla)",
  "methods": "Metodlar bo'limi bo'yicha tavsiyalar",
  "results": "Natijalar bo'limi bo'yicha tavsiyalar",
  "discussion": "Muhokama bo'limi bo'yicha tavsiyalar",
  "revised_content": "<p>...</p>"
}}

Maqola matni:
{plain}
"""
    raw, provider = _ai_generate(prompt, temperature=0.45)
    if raw:
        try:
            obj = _extract_json_object(raw)
            intro = (obj.get("introduction") or intro).strip() or intro
            methods = (obj.get("methods") or methods).strip() or methods
            results = (obj.get("results") or results).strip() or results
            discussion = (obj.get("discussion") or discussion).strip() or discussion
            rev = (obj.get("revised_content") or "").strip()
            if rev:
                revised = rev
            provider_used = provider
        except (json.JSONDecodeError, ValueError, TypeError, KeyError):
            provider_used = "static"

    review = IMRADReview.objects.create(
        article=article,
        introduction=intro,
        methods=methods,
        results=results,
        discussion=discussion,
        revised_content=revised,
    )
    return JsonResponse(
        {
            "review_id": review.id,
            "introduction": review.introduction,
            "methods": review.methods,
            "results": review.results,
            "discussion": review.discussion,
            "revised_content": review.revised_content,
            "source": provider_used,
        }
    )


@csrf_exempt
@require_POST
def ai_keywords(request):
    payload = _parse_json(request)
    if payload is None:
        return HttpResponseBadRequest("Invalid JSON")
    article_id = payload.get("article_id")
    if not article_id:
        return HttpResponseBadRequest("article_id is required")
    try:
        article = Article.objects.get(id=article_id)
    except Article.DoesNotExist:
        return HttpResponseBadRequest("article not found")

    plain = _strip_html(article.content)
    if len(plain) > 9000:
        plain = plain[:9000] + "\n[qisqartirildi]"

    words = []
    source = "freq"
    if ai_provider() == "gemini" and _gemini_api_key():
        kw_prompt = f"""Quyidagi ilmiy maqola matnidan 12-18 ta kalit so'z yoki 2-3 so'zli ibora ajrating.
O'zbek va kerak bo'lsa ingliz terminlarini qo'shing. Takrorlamang. Faqat JSON:
{{"kalit_sozlar": ["...", "..."]}}

Maqola:
{plain}
"""
        raw, provider = _ai_generate(kw_prompt, temperature=0.35)
        if raw:
            try:
                obj = _extract_json_object(raw)
                words = [
                    str(x).strip()
                    for x in (obj.get("kalit_sozlar") or obj.get("keywords") or [])
                    if str(x).strip()
                ]
                words = [w[:120] for w in words][:20]
                source = provider
            except (json.JSONDecodeError, ValueError, TypeError, KeyError):
                words = []

    if len(words) < 5:
        words = _extract_keywords(article.content)
        source = "freq"

    Keyword.objects.filter(article=article).delete()
    for word in words:
        Keyword.objects.create(article=article, value=word[:120])
    return JsonResponse({"article_id": article.id, "keywords": words, "source": source})


@require_GET
def ai_health(request):
    """Brauzerda ochib tekshirish: kalit va provider holati."""
    key_ok = bool(_gemini_api_key())
    return JsonResponse(
        {
            "ai_provider": ai_provider(),
            "gemini_model": gemini_model_id(),
            "gemini_api_key_configured": key_ok,
            "env_file_hint": str(settings.BASE_DIR / ".env"),
            "raw_AI_PROVIDER_env": os.getenv("AI_PROVIDER", ""),
            "fix": None
            if key_ok
            else "Loyiha ildizida .env yarating: GEMINI_API_KEY=sizning_kalitingiz",
        }
    )


@require_GET
def article_detail(request, article_id):
    try:
        article = Article.objects.get(id=article_id)
    except Article.DoesNotExist:
        return HttpResponseBadRequest("article not found")

    annotations = list(article.annotation_suggestions.values("id", "content", "is_selected"))
    sources = list(article.ai_sources.values("title", "url", "year", "snippet"))
    imrad = list(
        article.imrad_reviews.values(
            "id", "introduction", "methods", "results", "discussion", "revised_content"
        )
    )
    keywords = list(article.keywords.values_list("value", flat=True))
    return JsonResponse(
        {
            "id": article.id,
            "topic": article.topic.name,
            "title": article.title,
            "content": article.content,
            "status": article.status,
            "annotations": annotations,
            "sources": sources,
            "imrad_reviews": imrad,
            "keywords": keywords,
        }
    )
