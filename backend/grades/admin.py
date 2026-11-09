from django.contrib import admin

from .models import Grade, Local


@admin.register(Grade)
class GradeAdmin(admin.ModelAdmin):
    list_display = ["nome", "escola", "estado", "data_publicacao", "publicada_em", "criada_em"]
    list_filter = ["estado"]
    search_fields = ["nome", "escola__nome"]


@admin.register(Local)
class LocalAdmin(admin.ModelAdmin):
    list_display = ["nome", "escola"]
    search_fields = ["nome", "escola__nome"]
