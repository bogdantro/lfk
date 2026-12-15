from datetime import datetime, timezone as dt_timezone
from pathlib import Path
from unittest import mock
from zoneinfo import ZoneInfo

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings

from .views import PROMOTION_PHOTOS


@mock.patch('apps.core.views.HOMEPAGE_HERO', 'promotion')
class PromotionHeroTests(TestCase):
    def test_switching_back_shows_the_old_hero(self):
        with mock.patch('apps.core.views.HOMEPAGE_HERO', 'default'):
            response = self.client.get('/')
        self.assertContains(response, 'id="coverMainDes"')
        self.assertContains(response, 'images/covers/cover.mov')
        self.assertNotContains(response, 'id="promoHero"')
        self.assertNotContains(response, 'opprykk-herrer-1.webp')

    def test_home_shows_the_promotion_hero(self):
        response = self.client.get('/')
        self.assertContains(response, 'id="promoHero"')
        self.assertContains(response, 'js/promotion-hero.js')

    def test_hero_shows_every_photo_with_both_promoted_teams(self):
        response = self.client.get('/')
        for photo in PROMOTION_PHOTOS:
            self.assertContains(response, f"images/covers/{photo['file']}.webp")
            self.assertContains(response, f"images/covers/{photo['file']}.jpg")
        self.assertContains(response, 'Herrer&nbsp;·&nbsp;2.&nbsp;divisjon')
        self.assertContains(response, 'Kvinner&nbsp;·&nbsp;3.&nbsp;divisjon')

    def test_every_photo_file_exists(self):
        covers = Path(settings.BASE_DIR) / 'static' / 'images' / 'covers'
        for photo in PROMOTION_PHOTOS:
            for ext in ('webp', 'jpg'):
                self.assertTrue((covers / f"{photo['file']}.{ext}").exists(), f"{photo['file']}.{ext}")

    def test_only_the_first_mens_photo_shows_without_the_script(self):
        response = self.client.get('/')
        self.assertContains(response, 'class="promo-photo is-active"', count=1)
        self.assertContains(response, 'class="promo-photo is-active" data-team="herrer"')
        self.assertContains(response, 'class="division-line is-active" data-team="herrer"')
        self.assertContains(response, 'data-team="kvinner" aria-hidden="true">Kvinner')

    def test_photographer_is_credited(self):
        response = self.client.get('/')
        self.assertContains(response, 'Foto: Niklas Lyngfoss')

    def test_congratulate_button_opens_the_thank_you_popup(self):
        response = self.client.get('/')
        self.assertContains(response, 'id="promoCheerOpen"')
        self.assertContains(response, 'Send dine gratulasjoner')
        self.assertContains(response, 'role="dialog"')
        self.assertContains(response, 'Takk for at du heier!')

    def test_congratulate_button_is_visible_without_the_script(self):
        # Hidden-until-JS left it invisible for visitors with an old cached script
        response = self.client.get('/')
        self.assertNotContains(response, 'aria-controls="promoCheer" hidden')

    def test_ticker_band_and_season_link_are_gone(self):
        response = self.client.get('/')
        self.assertNotContains(response, 'class="ticker"')
        self.assertNotContains(response, 'Les om sesongen')



def oslo(*args):
    """A moment in Norwegian time, the way the home view reads the clock."""
    return datetime(*args, tzinfo=ZoneInfo('Europe/Oslo'))


@mock.patch('apps.core.views.HOMEPAGE_HERO', 'winter')
class WinterHeroTests(TestCase):
    def get_home(self, now, url='/'):
        with mock.patch('apps.core.views.timezone.now', return_value=now):
            return self.client.get(url)

    def test_december_says_god_jul(self):
        response = self.get_home(oslo(2026, 12, 11, 12))
        self.assertContains(response, 'id="winterHero"')
        self.assertContains(response, 'data-greeting="jul"')
        self.assertContains(response, '<span class="wh-line">God</span> <span class="wh-line">jul</span>')
        self.assertContains(response, 'js/winter-hero.js')
        self.assertNotContains(response, 'id="promoHero"')

    def test_january_says_godt_nytt_ar(self):
        response = self.get_home(oslo(2027, 1, 1, 0, 5))
        self.assertContains(response, 'data-greeting="nyttar"')
        self.assertContains(response, '<span class="wh-line">Godt nytt</span> <span class="wh-line">fotballår</span>')

    def test_january_shows_this_year_under_the_greeting(self):
        response = self.get_home(oslo(2027, 1, 15, 12))
        self.assertContains(response, '<strong class="wh-year">2027</strong>')

    def test_new_year_follows_norwegian_midnight_not_the_servers_utc(self):
        # 23:30 UTC on 31 December is already 00:30 on 1 January in Norway
        response = self.get_home(datetime(2026, 12, 31, 23, 30, tzinfo=dt_timezone.utc))
        self.assertContains(response, 'data-greeting="nyttar"')

    def test_february_brings_back_the_everyday_hero(self):
        response = self.get_home(oslo(2027, 2, 1, 9))
        self.assertNotContains(response, 'id="winterHero"')
        self.assertContains(response, 'id="coverMainDes"')

    def test_new_years_eve_page_knows_when_midnight_is(self):
        response = self.get_home(oslo(2026, 12, 31, 18))
        midnight = int(oslo(2027, 1, 1).timestamp() * 1000)
        self.assertContains(response, f'data-new-year-at="{midnight}"')
        self.assertContains(response, 'id="whNewYearTitle"')

    def test_other_december_days_have_no_midnight_switch(self):
        response = self.get_home(oslo(2026, 12, 24, 18))
        self.assertNotContains(response, 'data-new-year-at')
        self.assertNotContains(response, 'id="whNewYearTitle"')

    def test_one_photo_is_picked_at_random_and_preloaded(self):
        last = PROMOTION_PHOTOS[-1]
        with mock.patch('apps.core.views.random.choice', side_effect=lambda photos: photos[-1]):
            response = self.get_home(oslo(2026, 12, 11, 12))
        self.assertContains(response, 'class="wh-photo"', count=1)
        self.assertContains(response, f'rel="preload" as="image" type="image/webp" href="/static/images/covers/{last["file"]}.webp"')
        self.assertContains(response, f'images/covers/{last["file"]}.jpg')
        self.assertContains(response, last['alt'])
        self.assertContains(response, 'Foto: Niklas Lyngfoss')

    def test_staff_can_preview_new_year_in_december(self):
        staff = get_user_model().objects.create_user('staff', password='x' * 16, is_staff=True)
        self.client.force_login(staff)
        response = self.get_home(oslo(2026, 12, 11, 12), '/?hilsen=nyttar')
        self.assertContains(response, 'data-greeting="nyttar"')

    def test_visitors_cannot_preview_new_year(self):
        response = self.get_home(oslo(2026, 12, 11, 12), '/?hilsen=nyttar')
        self.assertContains(response, 'data-greeting="jul"')

    def test_unknown_preview_value_is_ignored(self):
        staff = get_user_model().objects.create_user('staff', password='x' * 16, is_staff=True)
        self.client.force_login(staff)
        response = self.get_home(oslo(2026, 12, 11, 12), '/?hilsen=<script>')
        self.assertContains(response, 'data-greeting="jul"')

    def test_greeting_stands_alone_without_hint_or_pause_button(self):
        response = self.get_home(oslo(2026, 12, 11, 12))
        self.assertNotContains(response, 'riste av snøen')
        self.assertNotContains(response, 'id="whPause"')

    def test_signature_sits_last_in_the_row_after_the_partners(self):
        response = self.get_home(oslo(2026, 12, 11, 12)).content.decode()
        row = response[response.index('class="wh-partners"'):]
        self.assertLess(row.index('SpareBank 1'), row.index('Anlegg Øst'))
        self.assertLess(row.index('Anlegg Øst'), row.index('class="wh-signature"'))


class NewYearPreviewTests(TestCase):
    """The test page Jostein can open in December to see the New Year hero."""

    def test_preview_shows_godt_nytt_ar_in_december(self):
        with mock.patch('apps.core.views.timezone.now', return_value=oslo(2026, 12, 12, 12)):
            response = self.client.get('/forhandsvisning/godt-nytt-ar/')
        self.assertContains(response, 'data-greeting="nyttar"')
        self.assertContains(response, 'class="wh-fireworks"')

    def test_preview_in_december_shows_next_year_under_the_greeting(self):
        with mock.patch('apps.core.views.timezone.now', return_value=oslo(2026, 12, 12, 12)):
            response = self.client.get('/forhandsvisning/godt-nytt-ar/')
        self.assertContains(response, '<strong class="wh-year">2027</strong>')

    def test_no_template_comment_leaks_onto_the_page(self):
        # A {# #} comment split over two lines is printed as text instead of hidden
        response = self.client.get('/forhandsvisning/godt-nytt-ar/')
        self.assertNotContains(response, '{#')
        self.assertNotContains(response, '#}')

    def test_preview_is_kept_out_of_google(self):
        response = self.client.get('/forhandsvisning/godt-nytt-ar/')
        self.assertEqual(response['X-Robots-Tag'], 'noindex, nofollow')
        self.assertContains(response, '<meta name="robots" content="noindex, nofollow">')

    def test_countdown_preview_strikes_midnight_in_fifteen_seconds(self):
        response = self.client.get('/forhandsvisning/godt-nytt-ar/?nedtelling=1')
        self.assertContains(response, 'data-greeting="jul"')
        self.assertContains(response, 'data-new-year-in="15000"')
        self.assertContains(response, 'id="whNewYearTitle"')

    def test_preview_is_not_in_the_sitemap(self):
        response = self.client.get('/sitemap.xml')
        self.assertNotContains(response, 'forhandsvisning')


@override_settings(KLAVIYO_COMPANY_ID='RpTQGj')
class CookieBannerTests(TestCase):
    def test_klaviyo_script_is_not_in_the_page_before_consent(self):
        # Only js/cookie-banner.js may load it, after «Godta alle»
        response = self.client.get('/')
        self.assertNotRegex(response.content.decode(), r'<script[^>]*klaviyo\.js')
        self.assertContains(response, 'data-klaviyo-src="https://static.klaviyo.com/onsite/js/RpTQGj/klaviyo.js')

    def test_banner_and_script_are_on_every_page(self):
        for url in ('/', '/om-klubben/medlemskap/'):
            response = self.client.get(url)
            self.assertContains(response, 'id="cookieBanner"')
            self.assertContains(response, 'js/cookie-banner.js')
            self.assertContains(response, 'scss/cookie-banner.css')

    def test_banner_is_hidden_without_javascript(self):
        response = self.client.get('/')
        self.assertRegex(response.content.decode(), r'<section id="cookieBanner"[^>]*\shidden>')

    def test_footer_can_reopen_the_banner(self):
        response = self.client.get('/')
        self.assertContains(response, 'data-cookie-settings aria-controls="cookieBanner">Informasjonskapsler</button>')


class KlaviyoSwitchedOffTests(TestCase):
    """KLAVIYO_COMPANY_ID is empty in settings.py for now: no newsletter popup, no tracking."""

    @override_settings(KLAVIYO_COMPANY_ID='')
    def test_no_klaviyo_banner_or_script_anywhere(self):
        for url in ('/', '/personvern/'):
            response = self.client.get(url)
            self.assertNotContains(response, 'klaviyo', msg_prefix=url)
            self.assertNotContains(response, 'Klaviyo', msg_prefix=url)
            self.assertNotContains(response, 'id="cookieBanner"', msg_prefix=url)
            self.assertNotContains(response, 'js/cookie-banner.js', msg_prefix=url)
            self.assertNotContains(response, 'data-cookie-settings', msg_prefix=url)

    @override_settings(KLAVIYO_COMPANY_ID='')
    def test_privacy_page_lists_only_the_cookies_still_set(self):
        response = self.client.get('/personvern/')
        self.assertContains(response, 'csrftoken')
        self.assertContains(response, 'sessionid')
        self.assertNotContains(response, '__kla_id')
        self.assertNotContains(response, 'lfk_cookie_consent')


@override_settings(KLAVIYO_COMPANY_ID='RpTQGj')
class PrivacyPageTests(TestCase):
    def test_privacy_page_explains_klaviyo_and_the_cookies_we_set(self):
        response = self.client.get('/personvern/')
        self.assertEqual(response.status_code, 200)
        for text in ('Klaviyo', 'lfk_cookie_consent', '__kla_id', 'Datatilsynet', 'dagligleder@lillehammerfk.no'):
            self.assertContains(response, text)

    def test_privacy_page_can_reopen_the_cookie_choice(self):
        response = self.client.get('/personvern/')
        self.assertContains(response, 'class="cookie-settings-link" data-cookie-settings')

    def test_footer_and_banner_link_to_the_privacy_page(self):
        response = self.client.get('/')
        self.assertContains(response, '<a href="/personvern/">Personvernerklæring</a>')
        self.assertContains(response, '<a href="/personvern/">Les personvernerklæringen</a>')

    def test_privacy_page_is_in_the_sitemap(self):
        self.assertContains(self.client.get('/sitemap.xml'), '/personvern/</loc>')
