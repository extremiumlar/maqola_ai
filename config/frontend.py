"""Vite build (frontend/dist) ni xizmat qilish va React Router uchun index.html."""
from pathlib import Path

from django.conf import settings
from django.http import FileResponse, HttpResponse


def _frontend_dist():
    return Path(settings.BASE_DIR) / "frontend" / "dist"


def _safe_under_root(candidate: Path, root: Path) -> bool:
    try:
        candidate.resolve().relative_to(root.resolve())
    except ValueError:
        return False
    return candidate.is_file()


def serve_frontend(request):
    """
    /api/ va /admin/ bundan tashqari:
    - dist ichidagi mavjud fayl (assets/, vite.svg, ...)
    - aks holda SPA index.html (React Router)
    """
    root = _frontend_dist()
    rel = request.path.lstrip("/")
    if rel:
        candidate = (root / rel).resolve()
        if _safe_under_root(candidate, root):
            return FileResponse(open(candidate, "rb"))

    index = root / "index.html"
    if not index.is_file():
        return HttpResponse(
            "Frontend build topilmadi. Loyiha ildizida: cd frontend && npm install && npm run build\n"
            "Keyin: python manage.py runserver",
            status=503,
            content_type="text/plain; charset=utf-8",
        )
    return FileResponse(open(index, "rb"), content_type="text/html; charset=utf-8")
