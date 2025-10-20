from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
import httpx
import secrets
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# ============= MODELS =============

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    phone: Optional[str] = None
    full_name: Optional[str] = None
    kyc_status: str = "PENDING"  # PENDING, SUBMITTED, APPROVED, REJECTED
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True

class AdminUser(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    role: str = "ADMIN"  # SUPERADMIN, ADMIN, FINANCE, SUPPORT
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True

class Wallet(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    network: str = "TRC20"
    address: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Order(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    order_number: str
    usdt_amount: float
    inr_amount: float
    rate: float
    fee: float
    status: str  # CREATED, AWAITING_DEPOSIT, DEPOSIT_RECEIVED, CONFIRMED, PROCESSING_PAYOUT, PAID, COMPLETED, REJECTED, CANCELLED
    deposit_address: str
    bank_account: Optional[str] = None
    upi_id: Optional[str] = None
    payment_method: str  # BANK, UPI
    tx_hash: Optional[str] = None
    payout_reference: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Settings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = "global_settings"
    usdt_to_inr_rate: float = 90.5
    fee_percentage: float = 1.0
    min_usdt_amount: float = 10.0
    max_usdt_amount: float = 50000.0
    required_confirmations: int = 6
    hot_wallet_address: str = "TMockHotWalletAddress123456789"
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AuditLog(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    admin_id: str
    action: str
    resource: str
    resource_id: str
    details: Dict[str, Any]
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============= REQUEST/RESPONSE MODELS =============

class SignupRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    phone: Optional[str] = None

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Optional[Dict] = None

class CreateOrderRequest(BaseModel):
    usdt_amount: Optional[float] = None
    inr_amount: Optional[float] = None
    payment_method: str  # BANK or UPI
    bank_account: Optional[str] = None
    upi_id: Optional[str] = None

class UpdateOrderStatusRequest(BaseModel):
    status: str
    notes: Optional[str] = None
    tx_hash: Optional[str] = None

class KYCUploadRequest(BaseModel):
    document_type: str  # PAN, AADHAAR, etc
    document_number: str
    full_name: str

class UpdateSettingsRequest(BaseModel):
    usdt_to_inr_rate: Optional[float] = None
    fee_percentage: Optional[float] = None
    min_usdt_amount: Optional[float] = None
    max_usdt_amount: Optional[float] = None
    hot_wallet_address: Optional[str] = None

# ============= HELPER FUNCTIONS =============

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        user_type: str = payload.get("type", "user")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        if user_type == "admin":
            user_data = await db.admin_users.find_one({"id": user_id}, {"_id": 0})
        else:
            user_data = await db.users.find_one({"id": user_id}, {"_id": 0})
        
        if not user_data:
            raise HTTPException(status_code=401, detail="User not found")
        
        return user_data
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    user = await get_current_user(credentials)
    if "role" not in user:
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

def generate_trc20_address():
    # Mock TRC20 address generation
    return f"T{secrets.token_hex(16).upper()}"

def generate_order_number():
    return f"ORD{datetime.now().strftime('%Y%m%d')}{random.randint(10000, 99999)}"

async def get_settings():
    settings = await db.settings.find_one({"id": "global_settings"}, {"_id": 0})
    if not settings:
        # Create default settings
        default_settings = Settings()
        doc = default_settings.model_dump()
        doc['updated_at'] = doc['updated_at'].isoformat()
        await db.settings.insert_one(doc)
        return default_settings.model_dump()
    return settings

async def log_admin_action(admin_id: str, action: str, resource: str, resource_id: str, details: Dict):
    log = AuditLog(
        admin_id=admin_id,
        action=action,
        resource=resource,
        resource_id=resource_id,
        details=details
    )
    doc = log.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.audit_logs.insert_one(doc)

# ============= AUTH ROUTES =============

@api_router.post("/auth/signup", response_model=TokenResponse)
async def signup(req: SignupRequest):
    # Check if user exists
    existing = await db.users.find_one({"email": req.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Check for admin password
    existing_pwd = await db.user_passwords.find_one({"email": req.email}, {"_id": 0})
    if existing_pwd:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = User(email=req.email, full_name=req.full_name, phone=req.phone)
    user_doc = user.model_dump()
    user_doc['created_at'] = user_doc['created_at'].isoformat()
    await db.users.insert_one(user_doc)
    
    # Store password
    await db.user_passwords.insert_one({
        "user_id": user.id,
        "email": req.email,
        "password": hash_password(req.password)
    })
    
    # Create wallet
    wallet = Wallet(user_id=user.id, address=generate_trc20_address())
    wallet_doc = wallet.model_dump()
    wallet_doc['created_at'] = wallet_doc['created_at'].isoformat()
    await db.wallets.insert_one(wallet_doc)
    
    # Generate token
    token = create_access_token(data={"sub": user.id, "type": "user"})
    
    return TokenResponse(
        access_token=token,
        user=user.model_dump()
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(req: LoginRequest):
    # Try user login
    user_pwd = await db.user_passwords.find_one({"email": req.email}, {"_id": 0})
    if user_pwd and verify_password(req.password, user_pwd["password"]):
        user = await db.users.find_one({"id": user_pwd["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Invalid credentials")
        token = create_access_token(data={"sub": user["id"], "type": "user"})
        return TokenResponse(access_token=token, user=user)
    
    # Try admin login
    admin_pwd = await db.admin_passwords.find_one({"email": req.email}, {"_id": 0})
    if admin_pwd and verify_password(req.password, admin_pwd["password"]):
        admin = await db.admin_users.find_one({"id": admin_pwd["admin_id"]}, {"_id": 0})
        if not admin:
            raise HTTPException(status_code=401, detail="Invalid credentials")
        token = create_access_token(data={"sub": admin["id"], "type": "admin"})
        return TokenResponse(access_token=token, user=admin)
    
    raise HTTPException(status_code=401, detail="Invalid credentials")

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user

# ============= USER ROUTES =============

@api_router.get("/user/wallet")
async def get_user_wallet(current_user: dict = Depends(get_current_user)):
    wallet = await db.wallets.find_one({"user_id": current_user["id"]}, {"_id": 0})
    if not wallet:
        raise HTTPException(status_code=404, detail="Wallet not found")
    return wallet

@api_router.post("/user/kyc")
async def upload_kyc(req: KYCUploadRequest, current_user: dict = Depends(get_current_user)):
    # Mock KYC upload
    kyc_doc = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "document_type": req.document_type,
        "document_number": req.document_number,
        "full_name": req.full_name,
        "status": "SUBMITTED",
        "submitted_at": datetime.now(timezone.utc).isoformat()
    }
    await db.kyc_documents.insert_one(kyc_doc)
    
    # Update user KYC status
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"kyc_status": "SUBMITTED"}}
    )
    
    return {"message": "KYC submitted successfully", "status": "SUBMITTED"}

@api_router.get("/user/orders")
async def get_user_orders(current_user: dict = Depends(get_current_user)):
    orders = await db.orders.find({"user_id": current_user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return orders

@api_router.get("/user/profile")
async def get_user_profile(current_user: dict = Depends(get_current_user)):
    # Get KYC status
    kyc = await db.kyc_documents.find_one({"user_id": current_user["id"]}, {"_id": 0})
    
    return {
        **current_user,
        "kyc_document": kyc
    }

# ============= ORDER ROUTES =============

@api_router.get("/orders/rates")
async def get_rates():
    settings = await get_settings()
    return {
        "usdt_to_inr": settings["usdt_to_inr_rate"],
        "fee_percentage": settings["fee_percentage"],
        "min_usdt": settings["min_usdt_amount"],
        "max_usdt": settings["max_usdt_amount"]
    }

@api_router.post("/orders/create")
async def create_order(req: CreateOrderRequest, current_user: dict = Depends(get_current_user)):
    settings = await get_settings()
    
    # Calculate amounts
    if req.usdt_amount:
        usdt_amount = req.usdt_amount
        inr_before_fee = usdt_amount * settings["usdt_to_inr_rate"]
        fee = inr_before_fee * (settings["fee_percentage"] / 100)
        inr_amount = inr_before_fee - fee
    elif req.inr_amount:
        inr_amount = req.inr_amount
        inr_before_fee = inr_amount / (1 - settings["fee_percentage"] / 100)
        fee = inr_before_fee - inr_amount
        usdt_amount = inr_before_fee / settings["usdt_to_inr_rate"]
    else:
        raise HTTPException(status_code=400, detail="Either usdt_amount or inr_amount required")
    
    # Validate limits
    if usdt_amount < settings["min_usdt_amount"]:
        raise HTTPException(status_code=400, detail=f"Minimum USDT amount is {settings['min_usdt_amount']}")
    if usdt_amount > settings["max_usdt_amount"]:
        raise HTTPException(status_code=400, detail=f"Maximum USDT amount is {settings['max_usdt_amount']}")
    
    # Validate payment details
    if req.payment_method == "BANK" and not req.bank_account:
        raise HTTPException(status_code=400, detail="Bank account required")
    if req.payment_method == "UPI" and not req.upi_id:
        raise HTTPException(status_code=400, detail="UPI ID required")
    
    # Create order
    order = Order(
        user_id=current_user["id"],
        order_number=generate_order_number(),
        usdt_amount=usdt_amount,
        inr_amount=inr_amount,
        rate=settings["usdt_to_inr_rate"],
        fee=fee,
        status="CREATED",
        deposit_address=generate_trc20_address(),
        bank_account=req.bank_account,
        upi_id=req.upi_id,
        payment_method=req.payment_method
    )
    
    order_doc = order.model_dump()
    order_doc['created_at'] = order_doc['created_at'].isoformat()
    order_doc['updated_at'] = order_doc['updated_at'].isoformat()
    await db.orders.insert_one(order_doc)
    
    # Return clean order data without MongoDB ObjectId
    return_data = order.model_dump()
    return_data['created_at'] = return_data['created_at'].isoformat()
    return_data['updated_at'] = return_data['updated_at'].isoformat()
    return return_data

@api_router.get("/orders/{order_id}")
async def get_order(order_id: str, current_user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # Check if user owns this order or is admin
    if order["user_id"] != current_user["id"] and "role" not in current_user:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return order

# ============= ADMIN ROUTES =============

@api_router.get("/admin/dashboard")
async def admin_dashboard(current_admin: dict = Depends(get_current_admin)):
    # Get stats
    total_orders = await db.orders.count_documents({})
    pending_orders = await db.orders.count_documents({"status": {"$in": ["CREATED", "AWAITING_DEPOSIT", "DEPOSIT_RECEIVED", "CONFIRMED"]}})
    completed_orders = await db.orders.count_documents({"status": "COMPLETED"})
    total_users = await db.users.count_documents({})
    pending_kyc = await db.users.count_documents({"kyc_status": "SUBMITTED"})
    
    # Get recent orders
    recent_orders = await db.orders.find({}, {"_id": 0}).sort("created_at", -1).limit(10).to_list(10)
    
    # Calculate total volume
    pipeline = [
        {"$match": {"status": "COMPLETED"}},
        {"$group": {"_id": None, "total_usdt": {"$sum": "$usdt_amount"}, "total_inr": {"$sum": "$inr_amount"}}}
    ]
    volume = await db.orders.aggregate(pipeline).to_list(1)
    
    return {
        "stats": {
            "total_orders": total_orders,
            "pending_orders": pending_orders,
            "completed_orders": completed_orders,
            "total_users": total_users,
            "pending_kyc": pending_kyc,
            "total_volume_usdt": volume[0]["total_usdt"] if volume else 0,
            "total_volume_inr": volume[0]["total_inr"] if volume else 0
        },
        "recent_orders": recent_orders
    }

@api_router.get("/admin/orders")
async def admin_get_orders(
    status: Optional[str] = None,
    current_admin: dict = Depends(get_current_admin)
):
    query = {}
    if status:
        query["status"] = status
    
    orders = await db.orders.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    # Enrich with user info
    for order in orders:
        user = await db.users.find_one({"id": order["user_id"]}, {"_id": 0, "email": 1, "full_name": 1})
        order["user"] = user
    
    return orders

@api_router.patch("/admin/orders/{order_id}/status")
async def admin_update_order_status(
    order_id: str,
    req: UpdateOrderStatusRequest,
    current_admin: dict = Depends(get_current_admin)
):
    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    update_data = {
        "status": req.status,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    if req.tx_hash:
        update_data["tx_hash"] = req.tx_hash
    
    await db.orders.update_one(
        {"id": order_id},
        {"$set": update_data}
    )
    
    # Log action
    await log_admin_action(
        admin_id=current_admin["id"],
        action="UPDATE_ORDER_STATUS",
        resource="order",
        resource_id=order_id,
        details={"old_status": order["status"], "new_status": req.status, "notes": req.notes}
    )
    
    return {"message": "Order status updated", "order_id": order_id, "status": req.status}

@api_router.get("/admin/users")
async def admin_get_users(current_admin: dict = Depends(get_current_admin)):
    users = await db.users.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    # Enrich with order count
    for user in users:
        order_count = await db.orders.count_documents({"user_id": user["id"]})
        user["order_count"] = order_count
    
    return users

@api_router.get("/admin/kyc/{user_id}")
async def admin_get_kyc(user_id: str, current_admin: dict = Depends(get_current_admin)):
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    kyc = await db.kyc_documents.find_one({"user_id": user_id}, {"_id": 0})
    
    return {
        "user": user,
        "kyc": kyc
    }

@api_router.patch("/admin/kyc/{user_id}/approve")
async def admin_approve_kyc(user_id: str, current_admin: dict = Depends(get_current_admin)):
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"kyc_status": "APPROVED"}}
    )
    
    await db.kyc_documents.update_one(
        {"user_id": user_id},
        {"$set": {"status": "APPROVED"}}
    )
    
    await log_admin_action(
        admin_id=current_admin["id"],
        action="APPROVE_KYC",
        resource="user",
        resource_id=user_id,
        details={}
    )
    
    return {"message": "KYC approved"}

@api_router.get("/admin/settings")
async def admin_get_settings(current_admin: dict = Depends(get_current_admin)):
    return await get_settings()

@api_router.post("/admin/settings")
async def admin_update_settings(
    req: UpdateSettingsRequest,
    current_admin: dict = Depends(get_current_admin)
):
    update_data = {"updated_at": datetime.now(timezone.utc).isoformat()}
    
    if req.usdt_to_inr_rate is not None:
        update_data["usdt_to_inr_rate"] = req.usdt_to_inr_rate
    if req.fee_percentage is not None:
        update_data["fee_percentage"] = req.fee_percentage
    if req.min_usdt_amount is not None:
        update_data["min_usdt_amount"] = req.min_usdt_amount
    if req.max_usdt_amount is not None:
        update_data["max_usdt_amount"] = req.max_usdt_amount
    if req.hot_wallet_address is not None:
        update_data["hot_wallet_address"] = req.hot_wallet_address
    
    await db.settings.update_one(
        {"id": "global_settings"},
        {"$set": update_data},
        upsert=True
    )
    
    await log_admin_action(
        admin_id=current_admin["id"],
        action="UPDATE_SETTINGS",
        resource="settings",
        resource_id="global_settings",
        details=update_data
    )
    
    return {"message": "Settings updated"}

@api_router.get("/admin/audit-logs")
async def admin_get_audit_logs(current_admin: dict = Depends(get_current_admin)):
    logs = await db.audit_logs.find({}, {"_id": 0}).sort("timestamp", -1).limit(100).to_list(100)
    
    # Enrich with admin info
    for log in logs:
        admin = await db.admin_users.find_one({"id": log["admin_id"]}, {"_id": 0, "email": 1})
        log["admin_email"] = admin["email"] if admin else "Unknown"
    
    return logs

# ============= INIT ROUTES =============

@api_router.post("/init/admin")
async def init_admin():
    """Initialize default admin user - remove in production"""
    existing = await db.admin_users.find_one({"email": "admin@cryptopayout.com"}, {"_id": 0})
    if existing:
        return {"message": "Admin already exists"}
    
    admin = AdminUser(email="admin@cryptopayout.com", role="SUPERADMIN")
    admin_doc = admin.model_dump()
    admin_doc['created_at'] = admin_doc['created_at'].isoformat()
    await db.admin_users.insert_one(admin_doc)
    
    await db.admin_passwords.insert_one({
        "admin_id": admin.id,
        "email": "admin@cryptopayout.com",
        "password": hash_password("admin123")
    })
    
    return {"message": "Admin created", "email": "admin@cryptopayout.com", "password": "admin123"}

@api_router.get("/")
async def root():
    return {"message": "CryptoPayout API", "version": "1.0.0"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
