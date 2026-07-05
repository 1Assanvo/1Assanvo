"""
Seed script to populate demo data for AgriConnect admin dashboard demo.
Run: python seed_demo_data.py
"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timedelta
import os
from dotenv import load_dotenv
from pathlib import Path
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]


DEMO_FARMERS = [
    {"name": "Kouadio Yao", "phone": "0102030405", "location": "Abidjan, Cocody"},
    {"name": "Aminata Diarra", "phone": "0102030406", "location": "Bouaké"},
    {"name": "Ibrahim Traoré", "phone": "0102030407", "location": "Yamoussoukro"},
    {"name": "Fatoumata Bamba", "phone": "0102030408", "location": "San-Pédro"},
    {"name": "Mamadou Coulibaly", "phone": "0102030409", "location": "Korhogo"},
]

DEMO_BUYERS = [
    {"name": "Restaurant Le Palm", "phone": "0202030401", "location": "Abidjan, Plateau"},
    {"name": "Hotel Ivoire", "phone": "0202030402", "location": "Abidjan, Cocody"},
    {"name": "Supermarché Prosuma", "phone": "0202030403", "location": "Abidjan, Marcory"},
    {"name": "Boulangerie du Sud", "phone": "0202030404", "location": "San-Pédro"},
]

DEMO_OFFERS = [
    {"product": "Tomates fraîches", "category": "legumes", "quantity": 500, "unit": "kg", "price": 800},
    {"product": "Manioc", "category": "tubercules", "quantity": 1200, "unit": "kg", "price": 300},
    {"product": "Maïs sec", "category": "cereales", "quantity": 800, "unit": "kg", "price": 400},
    {"product": "Bananes plantain", "category": "fruits", "quantity": 600, "unit": "kg", "price": 500},
    {"product": "Igname", "category": "tubercules", "quantity": 900, "unit": "kg", "price": 600},
    {"product": "Piments frais", "category": "legumes", "quantity": 100, "unit": "kg", "price": 2000},
    {"product": "Ananas Cayenne", "category": "fruits", "quantity": 400, "unit": "kg", "price": 700},
    {"product": "Arachides", "category": "legumineuses", "quantity": 300, "unit": "kg", "price": 1200},
    {"product": "Cacao fèves", "category": "cultures_rente", "quantity": 250, "unit": "kg", "price": 1500},
    {"product": "Oignons", "category": "legumes", "quantity": 700, "unit": "kg", "price": 600},
]


async def seed_data():
    print("🌾 Nettoyage des données existantes...")
    await db.users.delete_many({"phone": {"$in": [f["phone"] for f in DEMO_FARMERS + DEMO_BUYERS]}})
    await db.offers.delete_many({"farmer_name": {"$in": [f["name"] for f in DEMO_FARMERS]}})
    await db.orders.delete_many({"farmer_name": {"$in": [f["name"] for f in DEMO_FARMERS]}})

    # Create farmers
    print("👨‍🌾 Création des producteurs...")
    farmer_ids = []
    for i, farmer in enumerate(DEMO_FARMERS):
        farmer_doc = {
            **farmer,
            "role": "farmer",
            "verified": i < 3,  # First 3 verified, others pending
            "created_at": datetime.utcnow() - timedelta(days=random.randint(1, 30))
        }
        result = await db.users.insert_one(farmer_doc)
        farmer_ids.append((str(result.inserted_id), farmer["name"]))

    # Create buyers
    print("🛍️ Création des acheteurs...")
    buyer_ids = []
    for i, buyer in enumerate(DEMO_BUYERS):
        buyer_doc = {
            **buyer,
            "role": "buyer",
            "verified": i < 2,  # First 2 verified
            "created_at": datetime.utcnow() - timedelta(days=random.randint(1, 20))
        }
        result = await db.users.insert_one(buyer_doc)
        buyer_ids.append((str(result.inserted_id), buyer["name"]))

    # Create offers
    print("📦 Création des offres...")
    offer_ids = []
    for offer_template in DEMO_OFFERS:
        farmer_id, farmer_name = random.choice(farmer_ids)
        offer = {
            "product": offer_template["product"],
            "category": offer_template["category"],
            "quantity": offer_template["quantity"],
            "unit": offer_template["unit"],
            "price_per_unit": offer_template["price"],
            "location": {
                "latitude": 5.3364 + random.uniform(-0.5, 0.5),
                "longitude": -4.0267 + random.uniform(-0.5, 0.5),
                "address": random.choice(["Abidjan", "Bouaké", "Yamoussoukro", "San-Pédro", "Korhogo"])
            },
            "photos": [
                "https://images.unsplash.com/photo-1546470427-e26264be0b8d?w=400"
            ],
            "available_from": datetime.utcnow().isoformat(),
            "available_until": (datetime.utcnow() + timedelta(days=30)).isoformat(),
            "description": f"Produit de qualité premium",
            "farmer_id": farmer_id,
            "farmer_name": farmer_name,
            "status": "active",
            "created_at": datetime.utcnow() - timedelta(days=random.randint(0, 6), hours=random.randint(0, 23))
        }
        result = await db.offers.insert_one(offer)
        offer_ids.append((str(result.inserted_id), offer))

    # Create orders (spread across last 7 days)
    print("💰 Création des commandes...")
    statuses = ["pending", "confirmed", "paid", "in_transit", "delivered", "completed"]
    status_weights = [2, 3, 3, 4, 5, 8]  # More completed orders
    
    for i in range(25):
        offer_id, offer = random.choice(offer_ids)
        buyer_id, buyer_name = random.choice(buyer_ids)
        quantity = random.randint(10, min(int(offer["quantity"] * 0.3), 100))
        status = random.choices(statuses, weights=status_weights)[0]
        
        days_ago = random.randint(0, 6)
        hours_ago = random.randint(0, 23)
        created_at = datetime.utcnow() - timedelta(days=days_ago, hours=hours_ago)
        
        order = {
            "offer_id": offer_id,
            "buyer_id": buyer_id,
            "buyer_name": buyer_name,
            "farmer_id": offer["farmer_id"],
            "farmer_name": offer["farmer_name"],
            "product": offer["product"],
            "quantity": quantity,
            "unit": offer["unit"],
            "price_per_unit": offer["price_per_unit"],
            "total": quantity * offer["price_per_unit"],
            "delivery_address": random.choice(["Abidjan, Cocody", "Abidjan, Plateau", "Bouaké centre", "San-Pédro"]),
            "status": status,
            "payment_status": "released" if status in ["delivered", "completed"] else "pending",
            "timeline": [
                {
                    "status": "pending",
                    "timestamp": created_at,
                    "note": "Commande créée"
                }
            ],
            "created_at": created_at
        }
        await db.orders.insert_one(order)

    print("✅ Données de démonstration créées avec succès!")
    print(f"   - {len(DEMO_FARMERS)} producteurs")
    print(f"   - {len(DEMO_BUYERS)} acheteurs")
    print(f"   - {len(DEMO_OFFERS)} offres")
    print(f"   - 25 commandes réparties sur 7 jours")


if __name__ == "__main__":
    asyncio.run(seed_data())
