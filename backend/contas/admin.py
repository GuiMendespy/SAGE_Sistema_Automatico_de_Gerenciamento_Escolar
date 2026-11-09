from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Administrador, Convite, Escola, Usuario


@admin.register(Usuario)
class UsuarioAdmin(UserAdmin):
    ordering = ["email"]
    list_display = ["email", "nome", "is_active", "is_staff", "criado_em"]
    search_fields = ["email", "nome"]
    fieldsets = [
        (None, {"fields": ["email", "nome", "password"]}),
        ("Permissões", {"fields": ["is_active", "is_staff", "is_superuser", "groups", "user_permissions"]}),
        ("Datas", {"fields": ["last_login", "criado_em"]}),
    ]
    add_fieldsets = [(None, {"classes": ["wide"], "fields": ["email", "nome", "password1", "password2"]})]


class AdministradorInline(admin.TabularInline):
    model = Administrador
    extra = 0
    autocomplete_fields = ["usuario"]


@admin.register(Escola)
class EscolaAdmin(admin.ModelAdmin):
    list_display = ["nome", "slug", "criada_em"]
    search_fields = ["nome", "slug"]
    inlines = [AdministradorInline]


@admin.register(Convite)
class ConviteAdmin(admin.ModelAdmin):
    list_display = ["escola", "criado_em", "expira_em", "usado_em", "usado_por"]
    list_filter = ["escola"]
