from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import ConsignaViewSet, ParaleloViewSet, EnsayoViewSet, TraducirAPIView

router = DefaultRouter()
router.register("consignas", ConsignaViewSet, basename="consigna")
router.register("paralelos", ParaleloViewSet, basename="paralelo")
router.register("grupos", ParaleloViewSet, basename="grupo")  # Alias compatibilidad
router.register("ensayos", EnsayoViewSet, basename="ensayo")

urlpatterns = [
    path("traduccion/", TraducirAPIView.as_view(), name="traduccion"),
] + router.urls

