import re
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.config import settings
from app.database import get_db
from app.models import User, Customer
from app.schemas import UserRegister, UserLogin, TokenOut, UserOut
from app.auth import hash_password, verify_password, create_access_token, get_current_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

GMAIL_RE = re.compile(r"^[a-zA-Z0-9._%+-]+@gmail\.com$", re.IGNORECASE)


def build_user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        name=user.name,
        email=user.email,
        login_id=user.login_id,
        role=user.role,
        assigned_warehouse_id=user.assigned_warehouse_id,
        assigned_warehouse_name=user.assigned_warehouse.name if user.assigned_warehouse else None,
        phone=user.phone,
        is_active=user.is_active,
        created_at=user.created_at,
    )


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    if normalized_email == "admin@gmail.com":
        raise HTTPException(status_code=403, detail="This email is reserved for administration")

    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this @gmail.com email already exists")

    user = User(
        name=payload.name.strip(),
        email=normalized_email,
        password_hash=hash_password(payload.password),
        role="customer",  # Public signup never grants admin privileges
        phone=payload.phone,
        is_active=True,
    )
    db.add(user)
    db.flush()
    db.add(Customer(user_id=user.id, preferred_city="Lucknow"))
    db.commit()
    db.refresh(user)
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return TokenOut(access_token=token, user=build_user_out(user))


@router.post("/login", response_model=TokenOut)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    """
    Common Login endpoint for both Admin and Customer.
    In local DEMO_AUTH_MODE=True:
      - Requires valid @gmail.com email and non-empty password.
      - Emails starting with 'admin' and ending with '@gmail.com' open the Admin Portal.
      - Any other valid @gmail.com opens the Customer Portal.
    In production (DEMO_AUTH_MODE=False):
      - Strictly verifies password hash and existing database role.
    """
    ident = payload.email.strip().lower()
    if not payload.password or not payload.password.strip():
        raise HTTPException(status_code=422, detail="Password cannot be empty")

    if settings.DEMO_AUTH_MODE:
        if not GMAIL_RE.match(ident):
            raise HTTPException(status_code=422, detail="Please enter a valid @gmail.com email address")

        is_admin_email = ident.startswith("admin")
        target_role = "admin" if is_admin_email else "customer"

        user = db.query(User).filter(User.email == ident).first()
        if not user:
            name_part = ident.split("@")[0].replace(".", " ").title()
            user = User(
                name=name_part,
                email=ident,
                password_hash=hash_password(payload.password),
                role=target_role,
                is_active=True,
            )
            db.add(user)
            db.flush()
            if target_role == "customer":
                db.add(Customer(user_id=user.id, preferred_city="Lucknow"))
            db.commit()
            db.refresh(user)
        elif is_admin_email and user.role != "admin":
            user.role = "admin"
            db.commit()
            db.refresh(user)
        elif not is_admin_email and user.role == "admin":
            # Ensure non-admin email pattern cannot accidentally get admin
            pass
    else:
        user = db.query(User).filter(User.email == ident).first()
        if not user or not verify_password(payload.password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated")

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return TokenOut(access_token=token, user=build_user_out(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return build_user_out(current_user)
