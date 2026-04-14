from django.urls import path

from . import views

urlpatterns = [
    path("media/upload/", views.upload_article_image, name="upload_article_image"),
    path("auth/register/", views.auth_register, name="auth_register"),
    path("auth/login/", views.auth_login_view, name="auth_login"),
    path("auth/logout/", views.auth_logout_view, name="auth_logout"),
    path("auth/me/", views.auth_me, name="auth_me"),
    path("auth/profile/", views.auth_profile_update, name="auth_profile_update"),
    path("auth/password/", views.auth_password_change, name="auth_password_change"),
    path(
        "auth/password-reset/request/",
        views.auth_password_reset_request,
        name="auth_password_reset_request",
    ),
    path(
        "auth/password-reset/verify-code/",
        views.auth_password_reset_verify_code,
        name="auth_password_reset_verify_code",
    ),
    path(
        "auth/password-reset/confirm/",
        views.auth_password_reset_confirm,
        name="auth_password_reset_confirm",
    ),
    path("ai/annotations/", views.ai_annotations, name="ai_annotations"),
    path("ai/topic-opinion/", views.ai_topic_opinion, name="ai_topic_opinion"),
    path("articles/", views.create_article, name="create_article"),
    path("ai/imrad-edit/", views.ai_imrad_edit, name="ai_imrad_edit"),
    path("ai/keywords/", views.ai_keywords, name="ai_keywords"),
    path("ai/health/", views.ai_health, name="ai_health"),
    path("articles/<int:article_id>/", views.article_detail, name="article_detail"),
]
