from fastapi import FastAPI, APIRouter, HTTPException, status
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from bson import ObjectId
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Helper function to convert ObjectId to string
def serialize_doc(doc):
    if doc and '_id' in doc:
        doc['_id'] = str(doc['_id'])
    return doc

# ===================== MODELS =====================

class UserRegistration(BaseModel):
    phone: str
    role: str  # 'farmer' or 'buyer'
    name: str
    location: Optional[str] = None

class OTPRequest(BaseModel):
    phone: str

class OTPVerify(BaseModel):
    phone: str
    otp: str

class UserProfile(BaseModel):
    phone: str
    role: str
    name: str
    location: Optional[str] = None
    verified: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)

class OfferCreate(BaseModel):
    product: str
    quantity: float
    unit: str  # 'kg', 'tonnes', 'sacs'
    price_per_unit: float
    location: Dict[str, Any]  # {latitude, longitude, address}
    photos: List[str]  # base64 encoded images
    available_from: str
    available_until: str
    description: Optional[str] = None

class OfferUpdate(BaseModel):
    product: Optional[str] = None
    quantity: Optional[float] = None
    price_per_unit: Optional[float] = None
    status: Optional[str] = None

class OrderCreate(BaseModel):
    offer_id: str
    quantity: float
    delivery_address: str

class OrderStatusUpdate(BaseModel):
    status: str
    note: Optional[str] = None

class DisputeCreate(BaseModel):
    order_id: str
    reason: str
    photos: Optional[List[str]] = None

class ProfileVerification(BaseModel):
    user_id: str
    verified: bool
    note: Optional[str] = None

# ===================== AUTH ENDPOINTS =====================

@api_router.post("/auth/request-otp")
async def request_otp(request: OTPRequest):
    """Request OTP for login/registration"""
    # Generate 6-digit OTP
    otp = str(random.randint(100000, 999999))
    
    # Store OTP in database with expiry
    await db.otps.update_one(
        {"phone": request.phone},
        {
            "$set": {
                "otp": otp,
                "expires_at": datetime.utcnow() + timedelta(minutes=10),
                "created_at": datetime.utcnow()
            }
        },
        upsert=True
    )
    
    # In production, send SMS here
    # For MVP, return OTP in response (remove in production)
    return {
        "message": "OTP sent successfully",
        "otp": otp,  # Remove this in production
        "expires_in": 600
    }

@api_router.post("/auth/verify-otp")
async def verify_otp(request: OTPVerify):
    """Verify OTP and return user token"""
    # Check OTP
    otp_doc = await db.otps.find_one({"phone": request.phone})
    
    if not otp_doc:
        raise HTTPException(status_code=400, detail="No OTP found for this phone")
    
    if otp_doc['otp'] != request.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
    
    if otp_doc['expires_at'] < datetime.utcnow():
        raise HTTPException(status_code=400, detail="OTP expired")
    
    # Check if user exists
    user = await db.users.find_one({"phone": request.phone})
    
    if user:
        # Delete used OTP
        await db.otps.delete_one({"phone": request.phone})
        return {
            "token": str(user['_id']),
            "user": serialize_doc(user),
            "is_new_user": False
        }
    else:
        # New user - needs to complete registration
        return {
            "token": None,
            "user": None,
            "is_new_user": True
        }

@api_router.post("/auth/register")
async def register_user(user_data: UserRegistration):
    """Complete user registration"""
    # Check if user already exists
    existing_user = await db.users.find_one({"phone": user_data.phone})
    if existing_user:
        raise HTTPException(status_code=400, detail="User already exists")
    
    # Create user
    user_dict = user_data.dict()
    user_dict['verified'] = False
    user_dict['created_at'] = datetime.utcnow()
    
    result = await db.users.insert_one(user_dict)
    
    # Get created user
    user = await db.users.find_one({"_id": result.inserted_id})
    
    return {
        "token": str(user['_id']),
        "user": serialize_doc(user)
    }

@api_router.get("/auth/me/{user_id}")
async def get_current_user(user_id: str):
    """Get current user profile"""
    try:
        user = await db.users.find_one({"_id": ObjectId(user_id)})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return serialize_doc(user)
    except:
        raise HTTPException(status_code=400, detail="Invalid user ID")

# ===================== OFFER ENDPOINTS =====================

@api_router.post("/offers")
async def create_offer(offer_data: OfferCreate, user_id: str):
    """Create a new offer (farmers only)"""
    # Verify user is a farmer
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user or user['role'] != 'farmer':
        raise HTTPException(status_code=403, detail="Only farmers can create offers")
    
    offer_dict = offer_data.dict()
    offer_dict['farmer_id'] = user_id
    offer_dict['farmer_name'] = user['name']
    offer_dict['status'] = 'active'
    offer_dict['created_at'] = datetime.utcnow()
    
    result = await db.offers.insert_one(offer_dict)
    offer = await db.offers.find_one({"_id": result.inserted_id})
    
    return serialize_doc(offer)

@api_router.get("/offers")
async def get_offers(
    status: Optional[str] = 'active',
    product: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None
):
    """Get all offers with optional filters"""
    query = {}
    
    if status:
        query['status'] = status
    if product:
        query['product'] = {'$regex': product, '$options': 'i'}
    if min_price is not None or max_price is not None:
        query['price_per_unit'] = {}
        if min_price is not None:
            query['price_per_unit']['$gte'] = min_price
        if max_price is not None:
            query['price_per_unit']['$lte'] = max_price
    
    offers = await db.offers.find(query).sort('created_at', -1).to_list(100)
    return [serialize_doc(offer) for offer in offers]

@api_router.get("/offers/my/{user_id}")
async def get_my_offers(user_id: str):
    """Get offers created by current farmer"""
    offers = await db.offers.find({"farmer_id": user_id}).sort('created_at', -1).to_list(100)
    return [serialize_doc(offer) for offer in offers]

@api_router.get("/offers/{offer_id}")
async def get_offer(offer_id: str):
    """Get single offer details"""
    try:
        offer = await db.offers.find_one({"_id": ObjectId(offer_id)})
        if not offer:
            raise HTTPException(status_code=404, detail="Offer not found")
        return serialize_doc(offer)
    except:
        raise HTTPException(status_code=400, detail="Invalid offer ID")

@api_router.put("/offers/{offer_id}")
async def update_offer(offer_id: str, update_data: OfferUpdate, user_id: str):
    """Update an offer"""
    # Verify ownership
    offer = await db.offers.find_one({"_id": ObjectId(offer_id)})
    if not offer or offer['farmer_id'] != user_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    update_dict = {k: v for k, v in update_data.dict().items() if v is not None}
    update_dict['updated_at'] = datetime.utcnow()
    
    await db.offers.update_one(
        {"_id": ObjectId(offer_id)},
        {"$set": update_dict}
    )
    
    updated_offer = await db.offers.find_one({"_id": ObjectId(offer_id)})
    return serialize_doc(updated_offer)

# ===================== ORDER ENDPOINTS =====================

@api_router.post("/orders")
async def create_order(order_data: OrderCreate, user_id: str):
    """Create a new order (buyers only)"""
    # Verify user is a buyer
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user or user['role'] != 'buyer':
        raise HTTPException(status_code=403, detail="Only buyers can create orders")
    
    # Get offer details
    offer = await db.offers.find_one({"_id": ObjectId(order_data.offer_id)})
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
    
    if offer['status'] != 'active':
        raise HTTPException(status_code=400, detail="Offer is not available")
    
    # Calculate total
    total = order_data.quantity * offer['price_per_unit']
    
    # Create order
    order_dict = {
        "offer_id": order_data.offer_id,
        "buyer_id": user_id,
        "buyer_name": user['name'],
        "farmer_id": offer['farmer_id'],
        "farmer_name": offer['farmer_name'],
        "product": offer['product'],
        "quantity": order_data.quantity,
        "unit": offer['unit'],
        "price_per_unit": offer['price_per_unit'],
        "total": total,
        "delivery_address": order_data.delivery_address,
        "status": "pending",
        "payment_status": "pending",
        "timeline": [
            {
                "status": "pending",
                "timestamp": datetime.utcnow(),
                "note": "Order created"
            }
        ],
        "created_at": datetime.utcnow()
    }
    
    result = await db.orders.insert_one(order_dict)
    
    # Update offer status
    await db.offers.update_one(
        {"_id": ObjectId(order_data.offer_id)},
        {"$set": {"status": "reserved"}}
    )
    
    order = await db.orders.find_one({"_id": result.inserted_id})
    return serialize_doc(order)

@api_router.get("/orders/my/{user_id}")
async def get_my_orders(user_id: str):
    """Get orders for current user (buyer or farmer)"""
    # Get user to determine role
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user['role'] == 'buyer':
        orders = await db.orders.find({"buyer_id": user_id}).sort('created_at', -1).to_list(100)
    else:
        orders = await db.orders.find({"farmer_id": user_id}).sort('created_at', -1).to_list(100)
    
    return [serialize_doc(order) for order in orders]

@api_router.get("/orders/{order_id}")
async def get_order(order_id: str):
    """Get order details"""
    try:
        order = await db.orders.find_one({"_id": ObjectId(order_id)})
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        return serialize_doc(order)
    except:
        raise HTTPException(status_code=400, detail="Invalid order ID")

@api_router.put("/orders/{order_id}/status")
async def update_order_status(order_id: str, status_update: OrderStatusUpdate, user_id: str):
    """Update order status"""
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # Verify authorization
    if order['buyer_id'] != user_id and order['farmer_id'] != user_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    # Add timeline entry
    timeline_entry = {
        "status": status_update.status,
        "timestamp": datetime.utcnow(),
        "note": status_update.note or f"Status changed to {status_update.status}"
    }
    
    await db.orders.update_one(
        {"_id": ObjectId(order_id)},
        {
            "$set": {"status": status_update.status, "updated_at": datetime.utcnow()},
            "$push": {"timeline": timeline_entry}
        }
    )
    
    # If delivered, release escrow
    if status_update.status == "delivered":
        await db.orders.update_one(
            {"_id": ObjectId(order_id)},
            {"$set": {"payment_status": "released"}}
        )
    
    updated_order = await db.orders.find_one({"_id": ObjectId(order_id)})
    return serialize_doc(updated_order)

# ===================== ADMIN ENDPOINTS =====================

@api_router.get("/admin/dashboard")
async def get_admin_dashboard():
    """Get admin dashboard metrics"""
    # Total users
    total_users = await db.users.count_documents({})
    farmers = await db.users.count_documents({"role": "farmer"})
    buyers = await db.users.count_documents({"role": "buyer"})
    
    # Total offers
    total_offers = await db.offers.count_documents({})
    active_offers = await db.offers.count_documents({"status": "active"})
    
    # Total orders and GMV
    orders = await db.orders.find().to_list(1000)
    total_orders = len(orders)
    gmv = sum(order['total'] for order in orders)
    
    # Pending verifications
    pending_verifications = await db.users.count_documents({"verified": False})
    
    return {
        "users": {
            "total": total_users,
            "farmers": farmers,
            "buyers": buyers
        },
        "offers": {
            "total": total_offers,
            "active": active_offers
        },
        "orders": {
            "total": total_orders,
            "gmv": gmv
        },
        "pending_verifications": pending_verifications
    }

@api_router.get("/admin/users/pending")
async def get_pending_users():
    """Get users pending verification"""
    users = await db.users.find({"verified": False}).to_list(100)
    return [serialize_doc(user) for user in users]

@api_router.put("/admin/users/verify")
async def verify_user(verification: ProfileVerification):
    """Verify a user profile"""
    await db.users.update_one(
        {"_id": ObjectId(verification.user_id)},
        {
            "$set": {
                "verified": verification.verified,
                "verified_at": datetime.utcnow(),
                "verification_note": verification.note
            }
        }
    )
    
    user = await db.users.find_one({"_id": ObjectId(verification.user_id)})
    return serialize_doc(user)

@api_router.get("/admin/disputes")
async def get_disputes():
    """Get all disputes"""
    disputes = await db.disputes.find().sort('created_at', -1).to_list(100)
    return [serialize_doc(dispute) for dispute in disputes]

@api_router.post("/disputes")
async def create_dispute(dispute_data: DisputeCreate, user_id: str):
    """Create a dispute for an order"""
    order = await db.orders.find_one({"_id": ObjectId(dispute_data.order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # Verify user is part of the order
    if order['buyer_id'] != user_id and order['farmer_id'] != user_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    dispute_dict = dispute_data.dict()
    dispute_dict['raised_by'] = user_id
    dispute_dict['status'] = 'open'
    dispute_dict['created_at'] = datetime.utcnow()
    
    result = await db.disputes.insert_one(dispute_dict)
    dispute = await db.disputes.find_one({"_id": result.inserted_id})
    
    return serialize_doc(dispute)

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
