from django.contrib import admin
from django.urls import include, path

from contas import administradores as adm

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("contas.urls")),
    path("api/administradores", adm.AdministradoresView.as_view()),
    path("api/administradores/<int:pk>", adm.AdministradorView.as_view()),
    path("api/administradores/<int:pk>/transferir", adm.TransferirView.as_view()),
    path("api/convites", adm.ConvitesView.as_view()),
    path("api/convites/<int:pk>", adm.ConviteView.as_view()),
    path("api/convites/aceitar/<str:token>", adm.AceitarConviteView.as_view()),
    path("api/", include("grades.urls")),
]
