"""CLI utility to create an organization and admin user."""

import argparse
from pathlib import Path
import sys

from sqlalchemy import select

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.database.base import Base
from backend.database.session import SessionLocal, engine
from backend.models.organization import Organization, User
from backend.security import hash_password


def create_admin(org_name: str, org_slug: str, email: str, full_name: str, password: str) -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        org = db.scalar(select(Organization).where(Organization.slug == org_slug))
        if not org:
            org = Organization(name=org_name, slug=org_slug, is_active=True)
            db.add(org)
            db.flush()

        existing = db.scalar(select(User).where(User.email == email.lower()))
        if existing:
            print(f"User already exists: {email}")
            return

        user = User(
            organization_id=org.id,
            email=email.lower(),
            full_name=full_name,
            password_hash=hash_password(password),
            role="admin",
            is_active=True,
        )
        db.add(user)
        db.commit()
        print(f"Created admin user {email} in organization '{org.name}' ({org.slug})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Create a TrustChain AI admin user")
    parser.add_argument("--org-name", required=True)
    parser.add_argument("--org-slug", required=True)
    parser.add_argument("--email", required=True)
    parser.add_argument("--full-name", required=True)
    parser.add_argument("--password", required=True)
    args = parser.parse_args()
    create_admin(args.org_name, args.org_slug, args.email, args.full_name, args.password)
