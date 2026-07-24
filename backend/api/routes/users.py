from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from services.database import get_db
from models.models import User
from core.auth import verify_token, create_access_token
import uuid

router = APIRouter()

class UserCreate(BaseModel):
    name:      str
    email:     str
    phone:     str = ""
    city:      str
    avg_spend: float = 10000.0
    balance:   float = 100000.0

class LoginRequest(BaseModel):
    email:    str
    password: str
    role:     str = "analyst"  # "admin" | "analyst"

@router.post("/login")
def login(data: LoginRequest):
    # Demo login — replace with real hashed password check
    if data.email and data.password:
        token = create_access_token({"sub": data.email, "role": data.role})
        return {"access_token": token, "token_type": "bearer", "role": data.role}
    raise HTTPException(status_code=401, detail="Invalid credentials")

@router.post("/")
def create_user(data: UserCreate, db: Session = Depends(get_db), _: dict = Depends(verify_token)):
    user = User(id=f"U{uuid.uuid4().hex[:6].upper()}", **data.dict())
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@router.get("/")
def list_users(db: Session = Depends(get_db), _: dict = Depends(verify_token)):
    return db.query(User).all()

@router.get("/{user_id}")
def get_user(user_id: str, db: Session = Depends(get_db), _: dict = Depends(verify_token)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user
