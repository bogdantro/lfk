from django.urls import path, include
from apps.core.views import *
from django.conf.urls.static import *
from django.conf import *
from django.contrib import admin
from django.contrib.auth import views
from apps.blog.views import *
from apps.core.views import *
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.contrib.auth import views
from django.contrib.sitemaps.views import sitemap
from django.views.generic import RedirectView

from apps.userprofile.urls import *
from apps.core.sitemaps import StaticViewSitemap, BlogSitemap


sitemaps = {
    "static": StaticViewSitemap,
    "blog": BlogSitemap,
}


urlpatterns = [
    path('lfk/admin/login/', admin.site.urls),
    path('', home, name='home'),
    # Test page for the New Year hero – not in the sitemap, and marked noindex
    path('forhandsvisning/godt-nytt-ar/', forhandsvisning_nyttar, name='forhandsvisning_nyttar'),
    path("", include("apps.userprofile.urls")),
    path('', include('apps.blog.urls')),

    path("sitemap.xml", sitemap, {"sitemaps": sitemaps}, name="django.contrib.sitemaps.views.sitemap"),

    path("dashboard/spiller/ny/", player_create, name="player_create"),

    path('fotball-extra-vgs/', xtravgs, name='xtravgs'),

    # Sport
    path('lag/senior/', senior, name='senior'),
    path('lag/senior/herrer/', senior_herrer, name='senior_herrer'),
    path('lag/senior/kvinner/', senior_kvinner, name='senior_kvinner'),

    path('lag/wednesday-united/', wednesday_united, name='wednesday_united'),
    path('lag/ungdom/', ungdom, name='ungdom'),
    path('lag/barn/', barn, name='barn'),

    path('uefa-playmakers/', uefa_playmakers, name='uefa_playmakers'),
    path('landslagsskolen/', landslagsskolen, name='landslagsskolen'),
    path('fair-play/', fair_play, name='fair_play'),
    path('fotball-extra/', fotballextra, name='fotballextra'),


    # Marked
    path('partnere/', vare_samarbeidspartnere, name='vare_samarbeidspartnere'),
    path('baerekraft/', baerekraft, name='baerekraft'),
    path('medlemsfordeler/', medlemsfordeler, name='medlemsfordeler'),
    path('grasrotandelen/', grasrotandelen, name='grasrotandelen'),
    path('la-stampa-magasin/', la_stampa_magasin, name='la_stampa_magasin'),
    path('stampapodden/', stampapodden, name='stampapodden'),

    # Arrangement
    path('tine-fotballskole/', tine_fotballskole, name='tine_fotballskole'),
    path('thallaug-cup/', thallaug_cup, name='thallaug_cup'),
    path('kiwi-cup/', kiwi_cup, name='kiwi_cup'),

    # Om klubben
    path('om-klubben/historie/', historie, name='historie'),
    path('om-klubben/klubbhandbok/', klubbhandbok, name='klubbhandbok'),
    path('om-klubben/klubbkolleksjon/', klubbkolleksjon, name='klubbkolleksjon'),
    path('om-klubben/medlemskap/', medlemskap, name='medlemskap'),
    path('om-klubben/kontakt/', kontakt, name='kontakt'),
    path('om-klubben/varsling/', varsling, name='varsling'),
    path('om-klubben/forsikring/', forsikring, name='forsikring'),
    path('om-klubben/dommere/', dommere, name='dommere'),
    path('om-klubben/politiattest/', politiattest, name='politiattest'),
    path('om-klubben/minibuss/', minibuss, name='minibuss'),
    path('om-klubben/fotballfondet/', fotballfondet, name='fotballfondet'),

    # Legal
    path('personvern/', personvern, name='personvern'),

    # Pages that were never built but were listed in the sitemap – permanent
    # redirects so Google and old links land somewhere useful instead of an error page.
    path('om-klubben/styret/', RedirectView.as_view(pattern_name='kontakt', permanent=True)),
    path('om-klubben/frivillighetsbanken/', RedirectView.as_view(url='https://frivillighetsbanken.no/', permanent=True)),


    
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)