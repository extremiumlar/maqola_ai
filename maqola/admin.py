from django.contrib import admin

from .models import AISource, AnnotationSuggestion, Article, IMRADReview, Keyword, Topic

admin.site.register(Topic)
admin.site.register(Article)
admin.site.register(AnnotationSuggestion)
admin.site.register(AISource)
admin.site.register(IMRADReview)
admin.site.register(Keyword)
