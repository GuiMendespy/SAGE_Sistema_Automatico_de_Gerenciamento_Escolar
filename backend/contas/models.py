from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone
from django.utils.text import slugify


class UsuarioManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email, password, **extra):
        if not email:
            raise ValueError("O e-mail é obrigatório.")
        user = self.model(email=normalizar_email(email), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra["is_staff"] = True
        extra["is_superuser"] = True
        return self._create_user(email, password, **extra)

    def get_by_natural_key(self, email):
        return self.get(email__iexact=normalizar_email(email))


def normalizar_email(email):
    return (email or "").strip().lower()


class Usuario(AbstractBaseUser, PermissionsMixin):
    """Login da plataforma. Superusuários (is_superuser) são os donos da plataforma."""

    email = models.EmailField("e-mail", unique=True)
    nome = models.CharField("nome", max_length=150)
    is_active = models.BooleanField("ativo", default=True)
    is_staff = models.BooleanField("acesso ao /admin", default=False)
    criado_em = models.DateTimeField("criado em", default=timezone.now)

    objects = UsuarioManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS = ["nome"]

    class Meta:
        verbose_name = "usuário"
        verbose_name_plural = "usuários"

    def save(self, *args, **kwargs):
        self.email = normalizar_email(self.email)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.email


class Escola(models.Model):
    nome = models.CharField("nome", max_length=200)
    slug = models.SlugField("slug", max_length=220, unique=True)
    criada_em = models.DateTimeField("criada em", auto_now_add=True)

    class Meta:
        verbose_name = "escola"
        verbose_name_plural = "escolas"

    def __str__(self):
        return self.nome

    @staticmethod
    def gerar_slug(nome):
        base = slugify(nome)[:200] or "escola"
        slug, n = base, 2
        while Escola.objects.filter(slug=slug).exists():
            slug = f"{base}-{n}"
            n += 1
        return slug


class Administrador(models.Model):
    class Papel(models.TextChoices):
        PRINCIPAL = "principal", "Administrador principal"
        COMUM = "comum", "Administrador comum"

    escola = models.ForeignKey(Escola, on_delete=models.CASCADE, related_name="administradores")
    usuario = models.ForeignKey(Usuario, on_delete=models.CASCADE, related_name="administracoes")
    papel = models.CharField("papel", max_length=20, choices=Papel.choices, default=Papel.COMUM)
    criado_em = models.DateTimeField("criado em", auto_now_add=True)

    class Meta:
        verbose_name = "administrador"
        verbose_name_plural = "administradores"
        constraints = [
            models.UniqueConstraint(fields=["escola", "usuario"], name="admin_unico_por_escola"),
            models.UniqueConstraint(
                fields=["escola"],
                condition=models.Q(papel="principal"),
                name="um_principal_por_escola",
            ),
        ]

    def __str__(self):
        return f"{self.usuario} — {self.escola} ({self.get_papel_display()})"


def _novo_token():
    import secrets

    return secrets.token_urlsafe(32)


def _expiracao_convite():
    from datetime import timedelta

    return timezone.now() + timedelta(days=7)


class Convite(models.Model):
    """Link de convite para administrador comum: uso único, expira em 7 dias."""

    escola = models.ForeignKey(Escola, on_delete=models.CASCADE, related_name="convites")
    token = models.CharField(max_length=64, unique=True, default=_novo_token)
    criado_por = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True, related_name="+")
    criado_em = models.DateTimeField(auto_now_add=True)
    expira_em = models.DateTimeField(default=_expiracao_convite)
    usado_em = models.DateTimeField(null=True, blank=True)
    usado_por = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        verbose_name = "convite"
        verbose_name_plural = "convites"
        ordering = ["-criado_em"]

    @property
    def valido(self):
        return self.usado_em is None and self.expira_em > timezone.now()
