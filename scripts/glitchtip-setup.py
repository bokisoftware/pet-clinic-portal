import os
import secrets

from apps.organizations_ext.models import Organization, OrganizationUserRole
from apps.projects.models import Project, ProjectKey
from apps.users.models import User

email = os.environ.get("GLITCHTIP_ADMIN_EMAIL", "admin@petportal.test")
user = User.objects.filter(email=email).first()
if user is None:
    password = os.environ.get("GLITCHTIP_ADMIN_PASSWORD") or secrets.token_urlsafe(18)
    user = User.objects.create_superuser(email=email, password=password)
    print(f"GLITCHTIP_ADMIN {email} {password}")
organization, _ = Organization.objects.get_or_create(slug="pet-portal", defaults={"name": "Pet Portal"})
if not organization.users.filter(pk=user.pk).exists():
    organization.add_user(user, role=OrganizationUserRole.OWNER)
for name, platform in (("api", "node"), ("web", "javascript-react")):
    project, _ = Project.objects.get_or_create(
        organization=organization, slug=name, defaults={"name": name, "platform": platform}
    )
    key, _ = ProjectKey.objects.get_or_create(project=project)
    print(f"GLITCHTIP_PROJECT {name} {project.id} {key.public_key_hex}")
