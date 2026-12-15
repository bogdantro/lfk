"""Template variables every page needs (registered in TEMPLATES in settings.py)."""

from django.conf import settings


def klaviyo(request):
    """Klaviyo's account id for the cookie banner and privacy page, or '' when it is switched off."""
    return {'klaviyo_company_id': getattr(settings, 'KLAVIYO_COMPANY_ID', '')}
