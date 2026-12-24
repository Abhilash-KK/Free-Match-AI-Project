import hashlib
from django.contrib.auth.models import User
from django.core import signing
from django.utils import timezone
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import BasePermission

AUTH_TOKEN_SALT = 'freematch-auth-v1'
AUTH_TOKEN_MAX_AGE_SECONDS = 7 * 24 * 60 * 60  # 7 days


def _password_fingerprint(user):
    raw = (user.password or '').encode('utf-8')
    return hashlib.sha256(raw).hexdigest()[:16]


def issue_auth_token(user):
    """Issue a signed, time-limited Bearer token bound to user ID and password hash."""
    payload = {
        'uid': user.id,
        'pv': _password_fingerprint(user),
    }
    return signing.dumps(payload, salt=AUTH_TOKEN_SALT)


def get_user_role(user):
    """Resolve canonical lowercase role strictly from database User / UserProfile."""
    if not user or not getattr(user, 'is_authenticated', False):
        return None
    if user.is_superuser or user.is_staff:
        return 'admin'
    profile = getattr(user, 'profile', None)
    raw_role = (profile.role if profile and profile.role else 'client').strip().lower()
    raw_role = raw_role.replace('-', '_').replace(' ', '_')
    if raw_role in ('admin', 'administrator', 'super_admin', 'superuser'):
        return 'admin'
    if raw_role == 'scrum_master':
        return 'scrum_master'
    if raw_role in ('client', 'freelancer'):
        return raw_role
    return raw_role


class SignedBearerAuthentication(BaseAuthentication):
    """Authenticate requests via signed Authorization: Bearer <token> header."""

    def authenticate(self, request):
        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        if not auth_header:
            return None

        parts = auth_header.split(' ', 1)
        if len(parts) != 2 or parts[0].lower() != 'bearer':
            raise AuthenticationFailed('Invalid authorization header format.')

        token = parts[1].strip()
        if not token:
            raise AuthenticationFailed('Empty authentication token.')

        try:
            data = signing.loads(
                token,
                salt=AUTH_TOKEN_SALT,
                max_age=AUTH_TOKEN_MAX_AGE_SECONDS,
            )
        except signing.SignatureExpired:
            raise AuthenticationFailed('Authentication token has expired. Please sign in again.')
        except signing.BadSignature:
            raise AuthenticationFailed('Invalid authentication token.')

        uid = data.get('uid')
        pv = data.get('pv')
        user = User.objects.select_related('profile').filter(id=uid).first()
        if not user or _password_fingerprint(user) != pv:
            raise AuthenticationFailed('Authentication token is no longer valid.')

        profile = getattr(user, 'profile', None)
        is_suspended = (not user.is_active) or (profile and profile.deactivation_period == 'Suspended by Admin')
        if is_suspended:
            raise AuthenticationFailed('Account has been suspended by the administrator.')

        if profile and profile.is_deactivated:
            if profile.deactivation_until and profile.deactivation_until <= timezone.now():
                profile.is_deactivated = False
                profile.deactivated_at = None
                profile.deactivation_until = None
                profile.deactivation_period = ''
                profile.save(update_fields=['is_deactivated', 'deactivated_at', 'deactivation_until', 'deactivation_period'])
            else:
                raise AuthenticationFailed('Account is currently deactivated.')

        return (user, token)


class IsAdminRole(BasePermission):
    """Allow access only to authenticated Admin users."""
    message = 'Administrator privileges are required for this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and get_user_role(request.user) == 'admin'
        )


class IsScrumMasterRole(BasePermission):
    """Allow access only to authenticated Scrum Master users."""
    message = 'Scrum Master privileges are required for this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and get_user_role(request.user) == 'scrum_master'
        )


class IsFreelancerRole(BasePermission):
    """Allow access only to authenticated Freelancer users."""
    message = 'Freelancer privileges are required for this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and get_user_role(request.user) == 'freelancer'
        )


class IsClientRole(BasePermission):
    """Allow access only to authenticated Client users."""
    message = 'Client privileges are required for this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and get_user_role(request.user) == 'client'
        )


def get_active_scrum_assignment(user, project):
    """
    Return the active ScrumAssignment if `user` is currently assigned as the Scrum Master
    for `project` (with released_at is None); otherwise return None.
    """
    if not user or not getattr(user, 'is_authenticated', False) or project is None:
        return None
    if get_user_role(user) != 'scrum_master':
        return None
    from .models import ScrumAssignment
    return (
        ScrumAssignment.objects
        .select_related('project', 'project__client', 'project__client__profile', 'scrum_master', 'scrum_master__profile', 'assigned_by')
        .filter(project=project, scrum_master=user, released_at__isnull=True)
        .first()
    )
