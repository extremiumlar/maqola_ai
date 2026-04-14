from django.db import models


class Topic(models.Model):
    name = models.CharField(max_length=255, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Article(models.Model):
    STATUS_DRAFT = "draft"
    STATUS_SUBMITTED = "submitted"
    STATUS_PUBLISHED = "published"
    STATUS_CHOICES = [
        (STATUS_DRAFT, "Draft"),
        (STATUS_SUBMITTED, "Submitted"),
        (STATUS_PUBLISHED, "Published"),
    ]

    topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name="articles")
    title = models.CharField(max_length=255)
    content = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title


class AnnotationSuggestion(models.Model):
    article = models.ForeignKey(
        Article, on_delete=models.CASCADE, related_name="annotation_suggestions"
    )
    content = models.TextField()
    is_selected = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)


class AISource(models.Model):
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="ai_sources")
    title = models.CharField(max_length=255)
    url = models.URLField(blank=True)
    year = models.CharField(max_length=10, blank=True)
    snippet = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class IMRADReview(models.Model):
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="imrad_reviews")
    introduction = models.TextField(blank=True)
    methods = models.TextField(blank=True)
    results = models.TextField(blank=True)
    discussion = models.TextField(blank=True)
    revised_content = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class Keyword(models.Model):
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="keywords")
    value = models.CharField(max_length=120)
    created_at = models.DateTimeField(auto_now_add=True)
