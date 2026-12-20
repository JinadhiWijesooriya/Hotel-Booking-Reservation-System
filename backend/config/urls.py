from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_check(_request):
    return JsonResponse({"status": "ok", "service": "LuminaStay Django API"})


def root_info(_request):
    return JsonResponse(
        {
            "service": "LuminaStay API",
            "status": "running",
            "endpoints": {
                "health": "/api/health/",
                "hotels": "/api/hotels/",
                "ai_planner": "/api/ai/plan/",
                "admin": "/admin/",
            },
        }
    )


urlpatterns = [
    path("", root_info, name="root"),
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health"),
    path("api/", include("bookings.urls")),
]
