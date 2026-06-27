from fastapi import APIRouter, HTTPException, status, Depends
from pydantic import BaseModel, EmailStr
from datetime import datetime
from bson import ObjectId

from core.database import students_col
from core.security import hash_password, verify_password, create_access_token, get_current_user

router = APIRouter()


# ── Schemas ───────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    student_class: str = "10"
    language_preference: str = "tamil"  # tamil | english | bilingual


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class PasswordResetRequest(BaseModel):
    email: EmailStr
    new_password: str


class ProfileUpdateRequest(BaseModel):
    name: str | None = None
    student_class: str | None = None
    language_preference: str | None = None


# ── Routes ────────────────────────────────────────────────────────────────────

@router.post("/register", status_code=201)
async def register(data: RegisterRequest):
    existing = await students_col().find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    student = {
        "name": data.name,
        "email": data.email,
        "password_hash": hash_password(data.password),
        "student_class": data.student_class,
        "language_preference": data.language_preference,
        "xp_points": 0,
        "daily_streak": 0,
        "badges": [],
        "last_login": None,
        "created_at": datetime.utcnow(),
    }
    result = await students_col().insert_one(student)
    token = create_access_token({"sub": data.email})

    return {
        "message": "Registration successful",
        "token": token,
        "student_id": str(result.inserted_id),
        "name": data.name,
    }


@router.post("/login")
async def login(data: LoginRequest):
    user = await students_col().find_one({"email": data.email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    # Update last login and streak
    now = datetime.utcnow()
    last = user.get("last_login")
    streak = user.get("daily_streak", 0)
    if last:
        diff = (now.date() - last.date()).days
        streak = streak + 1 if diff == 1 else (streak if diff == 0 else 0)

    await students_col().update_one(
        {"_id": user["_id"]},
        {"$set": {"last_login": now, "daily_streak": streak}},
    )

    token = create_access_token({"sub": data.email})
    return {
        "token": token,
        "student_id": str(user["_id"]),
        "name": user["name"],
        "language_preference": user.get("language_preference", "tamil"),
        "xp_points": user.get("xp_points", 0),
        "daily_streak": streak,
    }


@router.get("/me")
async def get_profile(current_user: dict = Depends(get_current_user)):
    current_user.pop("password_hash", None)
    return current_user


@router.put("/profile")
async def update_profile(
    data: ProfileUpdateRequest,
    current_user: dict = Depends(get_current_user),
):
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")

    await students_col().update_one(
        {"email": current_user["email"]},
        {"$set": update_data},
    )
    return {"message": "Profile updated successfully"}


@router.post("/reset-password")
async def reset_password(data: PasswordResetRequest):
    user = await students_col().find_one({"email": data.email})
    if not user:
        raise HTTPException(status_code=404, detail="Email not found")

    await students_col().update_one(
        {"email": data.email},
        {"$set": {"password_hash": hash_password(data.new_password)}},
    )
    return {"message": "Password reset successful"}
