"""
Secure local utility to set or update the production password for admin@gmail.com
in the configured database (TiDB Cloud) without hardcoding or logging secrets.
"""
import getpass
from app.database import SessionLocal
from app.models import User
from app.auth import hash_password


def main():
    print("=== Farm To Home — Set Admin Password ===")
    pw1 = getpass.getpass("Enter new password for admin@gmail.com (min 6 chars): ")
    if len(pw1.strip()) < 6:
        raise SystemExit("Password must be at least 6 characters.")
    pw2 = getpass.getpass("Confirm new password: ")
    if pw1 != pw2:
        raise SystemExit("Passwords do not match.")

    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.email == "admin@gmail.com").first()
        if not admin:
            admin = User(
                name="Prince Mishra (Admin)",
                email="admin@gmail.com",
                password_hash=hash_password(pw1),
                role="admin",
                is_active=True,
            )
            db.add(admin)
        else:
            admin.role = "admin"
            admin.is_active = True
            admin.password_hash = hash_password(pw1)
        db.commit()
        print("Admin password updated securely for admin@gmail.com.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
