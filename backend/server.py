from fastapi import FastAPI, APIRouter, HTTPException, status, WebSocket, WebSocketDisconnect
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import logging
import asyncio
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any, Set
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

# ===================== WEBSOCKET MANAGER =====================

class ConnectionManager:
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)

    async def broadcast(self, message: dict):
        """Broadcast a message to all connected admin clients"""
        disconnected = set()
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception:
                disconnected.add(connection)
        # Clean up dead connections
        for conn in disconnected:
            self.active_connections.discard(conn)

manager = ConnectionManager()

# Helper function to convert ObjectId to string
def serialize_doc(doc):
    if doc and '_id' in doc:
        doc['_id'] = str(doc['_id'])
    return doc

# ===================== CATEGORIES =====================

CATEGORIES = [
    {"id": "fruits", "name": "Fruits", "icon": "🍌", "subcategories": ["Bananes", "Ananas", "Mangues", "Papayes", "Oranges", "Avocats"]},
    {"id": "legumes", "name": "Légumes", "icon": "🥬", "subcategories": ["Tomates", "Oignons", "Piments", "Aubergines", "Gombo", "Choux"]},
    {"id": "cereales", "name": "Céréales", "icon": "🌾", "subcategories": ["Maïs", "Riz", "Mil", "Sorgho"]},
    {"id": "tubercules", "name": "Tubercules", "icon": "🥔", "subcategories": ["Manioc", "Igname", "Patate douce", "Taro"]},
    {"id": "legumineuses", "name": "Légumineuses", "icon": "🥜", "subcategories": ["Arachides", "Haricots", "Soja", "Niébé"]},
    {"id": "cultures_rente", "name": "Cultures de rente", "icon": "☕", "subcategories": ["Cacao", "Café", "Anacarde", "Coton", "Hévéa"]},
]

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
    category: str  # Category ID from CATEGORIES list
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
    category: Optional[str] = None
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

class AdminRoleUpdate(BaseModel):
    user_id: str
    admin_role: str  # 'super_admin' or 'operator'

# ===================== NOTIFICATION HELPERS =====================

async def create_notification(
    type: str,
    title: str,
    message: str,
    priority: str = "info",  # 'info', 'warning', 'critical'
    entity_id: Optional[str] = None,
    entity_type: Optional[str] = None,
    icon: str = "📌"
):
    """Create an admin notification and broadcast via WebSocket"""
    notification = {
        "type": type,
        "title": title,
        "message": message,
        "priority": priority,
        "entity_id": entity_id,
        "entity_type": entity_type,
        "icon": icon,
        "read": False,
        "created_at": datetime.utcnow()
    }
    result = await db.notifications.insert_one(notification)
    
    # Broadcast to connected admins
    broadcast_data = {
        "event": "new_notification",
        "notification": {
            **notification,
            "_id": str(result.inserted_id),
            "created_at": notification["created_at"].isoformat()
        }
    }
    await manager.broadcast(broadcast_data)

def require_super_admin(user: dict):
    """Check if user has super admin permissions"""
    if user.get('admin_role') != 'super_admin':
        raise HTTPException(status_code=403, detail="Super Admin access required")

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
    
    # Create notification for new user registration
    await create_notification(
        type="new_user",
        title="Nouvel utilisateur",
        message=f"{user_data.name} ({user_data.role}) attend une vérification",
        priority="info",
        entity_id=str(user['_id']),
        entity_type="user",
        icon="👤"
    )
    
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

# ===================== CATEGORY ENDPOINTS =====================

@api_router.get("/categories")
async def get_categories():
    """Get all product categories"""
    return CATEGORIES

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
    category: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    min_quantity: Optional[float] = None,
    sort_by: Optional[str] = 'date',  # 'date', 'price_low', 'price_high', 'quantity'
    location: Optional[str] = None
):
    """Get all offers with advanced filters"""
    query = {}
    
    if status:
        query['status'] = status
    if product:
        query['product'] = {'$regex': product, '$options': 'i'}
    if category:
        query['category'] = category
    if min_price is not None or max_price is not None:
        query['price_per_unit'] = {}
        if min_price is not None:
            query['price_per_unit']['$gte'] = min_price
        if max_price is not None:
            query['price_per_unit']['$lte'] = max_price
    if min_quantity is not None:
        query['quantity'] = {'$gte': min_quantity}
    if location:
        query['location.address'] = {'$regex': location, '$options': 'i'}
    
    # Determine sort order
    sort_field = 'created_at'
    sort_direction = -1  # descending
    
    if sort_by == 'price_low':
        sort_field = 'price_per_unit'
        sort_direction = 1
    elif sort_by == 'price_high':
        sort_field = 'price_per_unit'
        sort_direction = -1
    elif sort_by == 'quantity':
        sort_field = 'quantity'
        sort_direction = -1
    
    offers = await db.offers.find(query).sort(sort_field, sort_direction).to_list(100)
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
    
    # Create notification for new order
    await create_notification(
        type="new_order",
        title="Nouvelle commande",
        message=f"{user['name']} a commandé {order_data.quantity} {offer['unit']} de {offer['product']} ({int(total)} FCFA)",
        priority="info",
        entity_id=str(result.inserted_id),
        entity_type="order",
        icon="📦"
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
async def get_admin_dashboard(days: int = 7):
    """Get admin dashboard metrics with detailed data. `days` = period length for chart (7, 30, 90, 365)"""
    # Validate days parameter
    if days not in [7, 14, 30, 90, 365]:
        days = 7
    
    # Total users
    total_users = await db.users.count_documents({})
    farmers = await db.users.count_documents({"role": "farmer"})
    buyers = await db.users.count_documents({"role": "buyer"})
    verified_users = await db.users.count_documents({"verified": True})
    
    # Total offers
    total_offers = await db.offers.count_documents({})
    active_offers = await db.offers.count_documents({"status": "active"})
    
    # Total orders and GMV
    orders = await db.orders.find().to_list(1000)
    total_orders = len(orders)
    gmv = sum(order['total'] for order in orders)
    
    # Orders by status
    orders_in_progress = len([o for o in orders if o['status'] in ['pending', 'confirmed', 'paid', 'in_transit']])
    orders_completed = len([o for o in orders if o['status'] in ['delivered', 'completed']])
    
    # Delivery rate
    delivered = len([o for o in orders if o['status'] in ['delivered', 'completed']])
    delivery_rate = (delivered / total_orders * 100) if total_orders > 0 else 0
    
    # GMV chart data based on selected period
    now = datetime.utcnow()
    gmv_period = []
    
    # Determine grouping: hourly for 1 day, daily for 7-30 days, weekly for 90+ days
    if days <= 7:
        # Daily breakdown
        for i in range(days - 1, -1, -1):
            period_start = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
            period_end = period_start + timedelta(days=1)
            period_orders = [o for o in orders if isinstance(o.get('created_at'), datetime) 
                            and period_start <= o['created_at'] < period_end]
            gmv_period.append({
                "date": period_start.strftime("%d/%m"),
                "gmv": sum(o['total'] for o in period_orders),
                "orders": len(period_orders)
            })
    elif days <= 30:
        # Daily breakdown for 14-30 days
        for i in range(days - 1, -1, -1):
            period_start = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
            period_end = period_start + timedelta(days=1)
            period_orders = [o for o in orders if isinstance(o.get('created_at'), datetime) 
                            and period_start <= o['created_at'] < period_end]
            gmv_period.append({
                "date": period_start.strftime("%d/%m"),
                "gmv": sum(o['total'] for o in period_orders),
                "orders": len(period_orders)
            })
    else:
        # Weekly breakdown for longer periods
        weeks = days // 7
        for i in range(weeks - 1, -1, -1):
            period_start = (now - timedelta(days=(i+1)*7)).replace(hour=0, minute=0, second=0, microsecond=0)
            period_end = period_start + timedelta(days=7)
            period_orders = [o for o in orders if isinstance(o.get('created_at'), datetime) 
                            and period_start <= o['created_at'] < period_end]
            gmv_period.append({
                "date": period_start.strftime("S%V"),  # Week number
                "gmv": sum(o['total'] for o in period_orders),
                "orders": len(period_orders)
            })
    
    # Period totals
    period_start_date = now - timedelta(days=days)
    period_orders = [o for o in orders if isinstance(o.get('created_at'), datetime) 
                     and o['created_at'] >= period_start_date]
    period_gmv = sum(o['total'] for o in period_orders)
    period_orders_count = len(period_orders)
    
    # Previous period comparison (same length)
    prev_period_start = now - timedelta(days=days * 2)
    prev_period_end = period_start_date
    prev_orders = [o for o in orders if isinstance(o.get('created_at'), datetime) 
                   and prev_period_start <= o['created_at'] < prev_period_end]
    prev_gmv = sum(o['total'] for o in prev_orders)
    period_growth = ((period_gmv - prev_gmv) / prev_gmv * 100) if prev_gmv > 0 else (100 if period_gmv > 0 else 0)
    
    # Today's GMV vs Yesterday (always show)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    yesterday_start = today_start - timedelta(days=1)
    today_gmv = sum(o['total'] for o in orders if isinstance(o.get('created_at'), datetime) 
                    and o['created_at'] >= today_start)
    yesterday_gmv = sum(o['total'] for o in orders if isinstance(o.get('created_at'), datetime) 
                        and yesterday_start <= o['created_at'] < today_start)
    gmv_growth = ((today_gmv - yesterday_gmv) / yesterday_gmv * 100) if yesterday_gmv > 0 else 0
    
    # Pending verifications
    pending_verifications = await db.users.count_documents({"verified": False})
    
    # Open disputes
    open_disputes = await db.disputes.count_documents({"status": "open"})
    
    return {
        "users": {
            "total": total_users,
            "farmers": farmers,
            "buyers": buyers,
            "verified": verified_users
        },
        "offers": {
            "total": total_offers,
            "active": active_offers
        },
        "orders": {
            "total": total_orders,
            "gmv": gmv,
            "today_gmv": today_gmv,
            "gmv_growth": round(gmv_growth, 1),
            "in_progress": orders_in_progress,
            "completed": orders_completed,
            "delivery_rate": round(delivery_rate, 1)
        },
        "period": {
            "days": days,
            "gmv": period_gmv,
            "orders": period_orders_count,
            "growth": round(period_growth, 1)
        },
        "gmv_period": gmv_period,
        "gmv_7days": gmv_period if days == 7 else [],  # backward compatibility
        "pending_verifications": pending_verifications,
        "open_disputes": open_disputes
    }

@api_router.get("/admin/orders/recent")
async def get_recent_orders(limit: int = 10):
    """Get recent orders for admin dashboard"""
    orders = await db.orders.find().sort('created_at', -1).limit(limit).to_list(limit)
    return [serialize_doc(order) for order in orders]

@api_router.get("/admin/activity")
async def get_activity_feed(limit: int = 20):
    """Get platform activity feed - recent offers, orders, verifications"""
    activities = []
    
    # Recent offers
    recent_offers = await db.offers.find().sort('created_at', -1).limit(10).to_list(10)
    for offer in recent_offers:
        activities.append({
            "type": "offer_created",
            "icon": "🌾",
            "message": f"{offer['farmer_name']} a publié {offer['quantity']} {offer['unit']} de {offer['product']}",
            "timestamp": offer.get('created_at', datetime.utcnow())
        })
    
    # Recent orders
    recent_orders = await db.orders.find().sort('created_at', -1).limit(10).to_list(10)
    for order in recent_orders:
        activities.append({
            "type": "order_created",
            "icon": "📦",
            "message": f"Commande #{str(order['_id'])[-6:].upper()} - {order['product']} par {order['buyer_name']}",
            "timestamp": order.get('created_at', datetime.utcnow())
        })
    
    # Sort by timestamp
    activities.sort(key=lambda x: x['timestamp'], reverse=True)
    
    # Convert datetime to string for serialization
    for activity in activities[:limit]:
        if isinstance(activity.get('timestamp'), datetime):
            activity['timestamp'] = activity['timestamp'].isoformat()
    
    return activities[:limit]

@api_router.get("/admin/users/pending")
async def get_pending_users():
    """Get users pending verification"""
    users = await db.users.find({"verified": False}).to_list(100)
    return [serialize_doc(user) for user in users]

@api_router.put("/admin/users/verify")
async def verify_user(verification: ProfileVerification, admin_id: str):
    """Verify a user profile (Super Admin only)"""
    # Check admin permissions
    admin = await db.users.find_one({"_id": ObjectId(admin_id)})
    if not admin:
        raise HTTPException(status_code=404, detail="Admin not found")
    require_super_admin(admin)
    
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
    
    # Get user
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    
    dispute_dict = dispute_data.dict()
    dispute_dict['raised_by'] = user_id
    dispute_dict['raised_by_name'] = user['name'] if user else 'Unknown'
    dispute_dict['order_product'] = order['product']
    dispute_dict['status'] = 'open'
    dispute_dict['created_at'] = datetime.utcnow()
    
    result = await db.disputes.insert_one(dispute_dict)
    
    # Create critical notification for admins
    await create_notification(
        type="new_dispute",
        title="⚠️ Nouveau litige",
        message=f"{user['name']} a signalé un problème sur la commande de {order['product']}: {dispute_data.reason[:50]}",
        priority="critical",
        entity_id=str(result.inserted_id),
        entity_type="dispute",
        icon="⚠️"
    )
    
    dispute = await db.disputes.find_one({"_id": result.inserted_id})
    return serialize_doc(dispute)

# ===================== NOTIFICATION ENDPOINTS =====================

@api_router.get("/admin/notifications")
async def get_notifications(unread_only: bool = False, limit: int = 50):
    """Get admin notifications"""
    query = {}
    if unread_only:
        query['read'] = False
    
    notifications = await db.notifications.find(query).sort('created_at', -1).limit(limit).to_list(limit)
    
    # Get unread count
    unread_count = await db.notifications.count_documents({"read": False})
    
    return {
        "notifications": [serialize_doc(n) for n in notifications],
        "unread_count": unread_count
    }

@api_router.put("/admin/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str):
    """Mark a notification as read"""
    await db.notifications.update_one(
        {"_id": ObjectId(notification_id)},
        {"$set": {"read": True, "read_at": datetime.utcnow()}}
    )
    return {"success": True}

@api_router.put("/admin/notifications/read-all")
async def mark_all_notifications_read():
    """Mark all notifications as read"""
    result = await db.notifications.update_many(
        {"read": False},
        {"$set": {"read": True, "read_at": datetime.utcnow()}}
    )
    return {"success": True, "count": result.modified_count}

# ===================== ADMIN ROLE ENDPOINTS =====================

@api_router.put("/admin/set-role")
async def set_admin_role(role_update: AdminRoleUpdate, admin_id: str):
    """Set admin role for a user (Super Admin only)"""
    # Check permissions
    admin = await db.users.find_one({"_id": ObjectId(admin_id)})
    if not admin:
        raise HTTPException(status_code=404, detail="Admin not found")
    require_super_admin(admin)
    
    if role_update.admin_role not in ['super_admin', 'operator']:
        raise HTTPException(status_code=400, detail="Invalid admin role")
    
    await db.users.update_one(
        {"_id": ObjectId(role_update.user_id)},
        {"$set": {"admin_role": role_update.admin_role, "role": "admin"}}
    )
    
    user = await db.users.find_one({"_id": ObjectId(role_update.user_id)})
    return serialize_doc(user)

@api_router.post("/admin/self-promote/{user_id}")
async def self_promote_admin(user_id: str, admin_role: str = 'super_admin'):
    """Demo endpoint: Self-promote to admin (super_admin or operator)"""
    if admin_role not in ['super_admin', 'operator']:
        raise HTTPException(status_code=400, detail="Invalid admin role")
    
    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"admin_role": admin_role}}
    )
    
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    return serialize_doc(user)

# ===================== WEBSOCKET ENDPOINT =====================

@api_router.websocket("/ws/admin")
async def websocket_admin(websocket: WebSocket):
    """WebSocket endpoint for real-time admin notifications"""
    await manager.connect(websocket)
    try:
        # Send initial connection confirmation
        await websocket.send_json({
            "event": "connected",
            "message": "Connected to admin WebSocket",
            "timestamp": datetime.utcnow().isoformat()
        })
        
        # Keep connection alive with periodic pings
        while True:
            try:
                # Wait for messages (ping/pong or subscription updates)
                data = await asyncio.wait_for(websocket.receive_text(), timeout=30.0)
                # Echo back any client messages for keepalive
                if data == "ping":
                    await websocket.send_json({"event": "pong"})
            except asyncio.TimeoutError:
                # Send heartbeat to keep connection alive
                try:
                    await websocket.send_json({"event": "heartbeat", "timestamp": datetime.utcnow().isoformat()})
                except Exception:
                    break
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logging.error(f"WebSocket error: {e}")
        manager.disconnect(websocket)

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
