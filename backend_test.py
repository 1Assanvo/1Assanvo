#!/usr/bin/env python3
"""
AgriConnect Backend API Test Suite
Tests all backend endpoints systematically
"""

import requests
import json
from datetime import datetime

# Backend URL from environment
BACKEND_URL = "https://connect-harvest.preview.emergentagent.com/api"

# Test data storage
test_data = {
    "farmer": {},
    "buyer": {},
    "offer": {},
    "order": {}
}

def print_test(test_name):
    """Print test header"""
    print(f"\n{'='*60}")
    print(f"TEST: {test_name}")
    print('='*60)

def print_result(success, message, response=None):
    """Print test result"""
    status = "✅ PASS" if success else "❌ FAIL"
    print(f"{status}: {message}")
    if response and not success:
        print(f"Response: {response.text if hasattr(response, 'text') else response}")
    return success

def test_otp_request(phone):
    """Test OTP request endpoint"""
    print_test(f"OTP Request for {phone}")
    try:
        response = requests.post(
            f"{BACKEND_URL}/auth/request-otp",
            json={"phone": phone},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            otp = data.get('otp')
            print_result(True, f"OTP generated: {otp}")
            return otp
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_otp_verify(phone, otp):
    """Test OTP verification endpoint"""
    print_test(f"OTP Verification for {phone}")
    try:
        response = requests.post(
            f"{BACKEND_URL}/auth/verify-otp",
            json={"phone": phone, "otp": otp},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            is_new = data.get('is_new_user')
            print_result(True, f"OTP verified. New user: {is_new}")
            return data
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_user_registration(phone, role, name, location):
    """Test user registration endpoint"""
    print_test(f"User Registration - {role}: {name}")
    try:
        response = requests.post(
            f"{BACKEND_URL}/auth/register",
            json={
                "phone": phone,
                "role": role,
                "name": name,
                "location": location
            },
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            user_id = data.get('token')
            user = data.get('user')
            print_result(True, f"User registered. ID: {user_id}, Role: {user.get('role')}")
            return data
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_get_user_profile(user_id):
    """Test get user profile endpoint"""
    print_test(f"Get User Profile: {user_id}")
    try:
        response = requests.get(
            f"{BACKEND_URL}/auth/me/{user_id}",
            timeout=10
        )
        if response.status_code == 200:
            user = response.json()
            print_result(True, f"Profile retrieved: {user.get('name')} ({user.get('role')})")
            return user
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_create_offer(user_id, product, quantity, unit, price):
    """Test create offer endpoint"""
    print_test(f"Create Offer - {product}")
    try:
        response = requests.post(
            f"{BACKEND_URL}/offers?user_id={user_id}",
            json={
                "product": product,
                "quantity": quantity,
                "unit": unit,
                "price_per_unit": price,
                "location": {
                    "latitude": 5.3599,
                    "longitude": -4.0083,
                    "address": "Abidjan, Côte d'Ivoire"
                },
                "photos": ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="],
                "available_from": "2024-01-01",
                "available_until": "2024-12-31",
                "description": f"Fresh {product} from local farm"
            },
            timeout=10
        )
        if response.status_code == 200:
            offer = response.json()
            offer_id = offer.get('_id')
            print_result(True, f"Offer created. ID: {offer_id}, Product: {offer.get('product')}, Price: {offer.get('price_per_unit')}")
            return offer
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_get_offers(filters=None):
    """Test get offers endpoint"""
    print_test("Get All Offers")
    try:
        params = filters or {}
        response = requests.get(
            f"{BACKEND_URL}/offers",
            params=params,
            timeout=10
        )
        if response.status_code == 200:
            offers = response.json()
            print_result(True, f"Retrieved {len(offers)} offers")
            return offers
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_get_my_offers(user_id):
    """Test get my offers endpoint"""
    print_test(f"Get My Offers for user {user_id}")
    try:
        response = requests.get(
            f"{BACKEND_URL}/offers/my/{user_id}",
            timeout=10
        )
        if response.status_code == 200:
            offers = response.json()
            print_result(True, f"Retrieved {len(offers)} offers for farmer")
            return offers
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_get_single_offer(offer_id):
    """Test get single offer endpoint"""
    print_test(f"Get Single Offer: {offer_id}")
    try:
        response = requests.get(
            f"{BACKEND_URL}/offers/{offer_id}",
            timeout=10
        )
        if response.status_code == 200:
            offer = response.json()
            print_result(True, f"Offer retrieved: {offer.get('product')}")
            return offer
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_update_offer(offer_id, user_id, updates):
    """Test update offer endpoint"""
    print_test(f"Update Offer: {offer_id}")
    try:
        response = requests.put(
            f"{BACKEND_URL}/offers/{offer_id}?user_id={user_id}",
            json=updates,
            timeout=10
        )
        if response.status_code == 200:
            offer = response.json()
            print_result(True, f"Offer updated successfully")
            return offer
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_create_order(buyer_id, offer_id, quantity, delivery_address):
    """Test create order endpoint"""
    print_test(f"Create Order for offer {offer_id}")
    try:
        response = requests.post(
            f"{BACKEND_URL}/orders?user_id={buyer_id}",
            json={
                "offer_id": offer_id,
                "quantity": quantity,
                "delivery_address": delivery_address
            },
            timeout=10
        )
        if response.status_code == 200:
            order = response.json()
            order_id = order.get('_id')
            print_result(True, f"Order created. ID: {order_id}, Total: {order.get('total')} XOF")
            return order
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_get_my_orders(user_id, role):
    """Test get my orders endpoint"""
    print_test(f"Get My Orders for {role}: {user_id}")
    try:
        response = requests.get(
            f"{BACKEND_URL}/orders/my/{user_id}",
            timeout=10
        )
        if response.status_code == 200:
            orders = response.json()
            print_result(True, f"Retrieved {len(orders)} orders for {role}")
            return orders
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_update_order_status(order_id, user_id, status, note=None):
    """Test update order status endpoint"""
    print_test(f"Update Order Status to: {status}")
    try:
        payload = {"status": status}
        if note:
            payload["note"] = note
        
        response = requests.put(
            f"{BACKEND_URL}/orders/{order_id}/status?user_id={user_id}",
            json=payload,
            timeout=10
        )
        if response.status_code == 200:
            order = response.json()
            print_result(True, f"Order status updated to: {order.get('status')}")
            return order
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_admin_dashboard():
    """Test admin dashboard endpoint"""
    print_test("Admin Dashboard")
    try:
        response = requests.get(
            f"{BACKEND_URL}/admin/dashboard",
            timeout=10
        )
        if response.status_code == 200:
            dashboard = response.json()
            print_result(True, f"Dashboard retrieved")
            print(f"  Users: {dashboard.get('users')}")
            print(f"  Offers: {dashboard.get('offers')}")
            print(f"  Orders: {dashboard.get('orders')}")
            print(f"  Pending Verifications: {dashboard.get('pending_verifications')}")
            return dashboard
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_get_pending_users():
    """Test get pending users endpoint"""
    print_test("Get Pending Users")
    try:
        response = requests.get(
            f"{BACKEND_URL}/admin/users/pending",
            timeout=10
        )
        if response.status_code == 200:
            users = response.json()
            print_result(True, f"Retrieved {len(users)} pending users")
            return users
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def test_verify_user(user_id, verified=True, note=None):
    """Test verify user endpoint"""
    print_test(f"Verify User: {user_id}")
    try:
        payload = {"user_id": user_id, "verified": verified}
        if note:
            payload["note"] = note
        
        response = requests.put(
            f"{BACKEND_URL}/admin/users/verify",
            json=payload,
            timeout=10
        )
        if response.status_code == 200:
            user = response.json()
            print_result(True, f"User verification updated: {user.get('verified')}")
            return user
        else:
            print_result(False, f"Failed with status {response.status_code}", response)
            return None
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        return None

def run_full_test_suite():
    """Run complete test suite"""
    print("\n" + "="*60)
    print("AGRICONNECT BACKEND API TEST SUITE")
    print("="*60)
    print(f"Backend URL: {BACKEND_URL}")
    print(f"Test started at: {datetime.now()}")
    
    results = {
        "passed": 0,
        "failed": 0,
        "errors": []
    }
    
    # ==================== AUTHENTICATION FLOW ====================
    print("\n\n" + "#"*60)
    print("# SECTION 1: AUTHENTICATION FLOW")
    print("#"*60)
    
    # Test 1: Farmer OTP Request
    farmer_phone = "+2250707123456"
    farmer_otp = test_otp_request(farmer_phone)
    if farmer_otp:
        results["passed"] += 1
    else:
        results["failed"] += 1
        results["errors"].append("Farmer OTP request failed")
    
    # Test 2: Farmer OTP Verify (new user)
    if farmer_otp:
        farmer_verify = test_otp_verify(farmer_phone, farmer_otp)
        if farmer_verify and farmer_verify.get('is_new_user'):
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Farmer OTP verify failed or not new user")
    
    # Test 3: Farmer Registration
    if farmer_otp:
        farmer_reg = test_user_registration(
            farmer_phone, 
            "farmer", 
            "Kouassi Yao",
            "Yamoussoukro, Côte d'Ivoire"
        )
        if farmer_reg:
            test_data["farmer"] = farmer_reg
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Farmer registration failed")
    
    # Test 4: Buyer OTP Request
    buyer_phone = "+2250707654321"
    buyer_otp = test_otp_request(buyer_phone)
    if buyer_otp:
        results["passed"] += 1
    else:
        results["failed"] += 1
        results["errors"].append("Buyer OTP request failed")
    
    # Test 5: Buyer OTP Verify (new user)
    if buyer_otp:
        buyer_verify = test_otp_verify(buyer_phone, buyer_otp)
        if buyer_verify and buyer_verify.get('is_new_user'):
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Buyer OTP verify failed or not new user")
    
    # Test 6: Buyer Registration
    if buyer_otp:
        buyer_reg = test_user_registration(
            buyer_phone,
            "buyer",
            "Aya Diallo",
            "Abidjan, Côte d'Ivoire"
        )
        if buyer_reg:
            test_data["buyer"] = buyer_reg
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Buyer registration failed")
    
    # Test 7: Get Farmer Profile
    if test_data.get("farmer"):
        farmer_id = test_data["farmer"]["token"]
        farmer_profile = test_get_user_profile(farmer_id)
        if farmer_profile:
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Get farmer profile failed")
    
    # Test 8: Get Buyer Profile
    if test_data.get("buyer"):
        buyer_id = test_data["buyer"]["token"]
        buyer_profile = test_get_user_profile(buyer_id)
        if buyer_profile:
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Get buyer profile failed")
    
    # Test 9: Existing User OTP Flow
    if farmer_otp:
        existing_otp = test_otp_request(farmer_phone)
        if existing_otp:
            existing_verify = test_otp_verify(farmer_phone, existing_otp)
            if existing_verify and not existing_verify.get('is_new_user'):
                results["passed"] += 1
            else:
                results["failed"] += 1
                results["errors"].append("Existing user OTP flow failed")
        else:
            results["failed"] += 1
            results["errors"].append("Existing user OTP request failed")
    
    # ==================== OFFER MANAGEMENT ====================
    print("\n\n" + "#"*60)
    print("# SECTION 2: OFFER MANAGEMENT")
    print("#"*60)
    
    if not test_data.get("farmer"):
        print("⚠️  Skipping offer tests - farmer not created")
        results["errors"].append("Offer tests skipped - no farmer")
    else:
        farmer_id = test_data["farmer"]["token"]
        
        # Test 10: Create Offer
        offer = test_create_offer(farmer_id, "Cacao", 500, "kg", 1500)
        if offer:
            test_data["offer"] = offer
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Create offer failed")
        
        # Test 11: Get All Offers
        offers = test_get_offers()
        if offers and len(offers) > 0:
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Get all offers failed")
        
        # Test 12: Get My Offers
        my_offers = test_get_my_offers(farmer_id)
        if my_offers and len(my_offers) > 0:
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Get my offers failed")
        
        # Test 13: Get Single Offer
        if test_data.get("offer"):
            offer_id = test_data["offer"]["_id"]
            single_offer = test_get_single_offer(offer_id)
            if single_offer:
                results["passed"] += 1
            else:
                results["failed"] += 1
                results["errors"].append("Get single offer failed")
        
        # Test 14: Update Offer
        if test_data.get("offer"):
            offer_id = test_data["offer"]["_id"]
            updated_offer = test_update_offer(
                offer_id, 
                farmer_id, 
                {"price_per_unit": 1600, "quantity": 450}
            )
            if updated_offer:
                results["passed"] += 1
            else:
                results["failed"] += 1
                results["errors"].append("Update offer failed")
    
    # ==================== ORDER MANAGEMENT ====================
    print("\n\n" + "#"*60)
    print("# SECTION 3: ORDER MANAGEMENT")
    print("#"*60)
    
    if not test_data.get("buyer") or not test_data.get("offer"):
        print("⚠️  Skipping order tests - buyer or offer not created")
        results["errors"].append("Order tests skipped - no buyer or offer")
    else:
        buyer_id = test_data["buyer"]["token"]
        farmer_id = test_data["farmer"]["token"]
        offer_id = test_data["offer"]["_id"]
        
        # Test 15: Create Order
        order = test_create_order(
            buyer_id,
            offer_id,
            100,
            "123 Market Street, Abidjan, Côte d'Ivoire"
        )
        if order:
            test_data["order"] = order
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Create order failed")
        
        # Test 16: Get Buyer Orders
        buyer_orders = test_get_my_orders(buyer_id, "buyer")
        if buyer_orders and len(buyer_orders) > 0:
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Get buyer orders failed")
        
        # Test 17: Get Farmer Orders
        farmer_orders = test_get_my_orders(farmer_id, "farmer")
        if farmer_orders and len(farmer_orders) > 0:
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Get farmer orders failed")
        
        # Test 18-23: Order Status Workflow
        if test_data.get("order"):
            order_id = test_data["order"]["_id"]
            
            # Status: confirmed
            order = test_update_order_status(order_id, farmer_id, "confirmed", "Order confirmed by farmer")
            if order and order.get("status") == "confirmed":
                results["passed"] += 1
            else:
                results["failed"] += 1
                results["errors"].append("Update order to confirmed failed")
            
            # Status: paid
            order = test_update_order_status(order_id, buyer_id, "paid", "Payment completed via escrow")
            if order and order.get("status") == "paid":
                results["passed"] += 1
            else:
                results["failed"] += 1
                results["errors"].append("Update order to paid failed")
            
            # Status: in_transit
            order = test_update_order_status(order_id, farmer_id, "in_transit", "Order shipped")
            if order and order.get("status") == "in_transit":
                results["passed"] += 1
            else:
                results["failed"] += 1
                results["errors"].append("Update order to in_transit failed")
            
            # Status: delivered
            order = test_update_order_status(order_id, farmer_id, "delivered", "Order delivered")
            if order and order.get("status") == "delivered":
                results["passed"] += 1
            else:
                results["failed"] += 1
                results["errors"].append("Update order to delivered failed")
            
            # Status: completed
            order = test_update_order_status(order_id, buyer_id, "completed", "Order completed successfully")
            if order and order.get("status") == "completed":
                results["passed"] += 1
            else:
                results["failed"] += 1
                results["errors"].append("Update order to completed failed")
    
    # ==================== ADMIN DASHBOARD ====================
    print("\n\n" + "#"*60)
    print("# SECTION 4: ADMIN DASHBOARD")
    print("#"*60)
    
    # Test 24: Admin Dashboard
    dashboard = test_admin_dashboard()
    if dashboard:
        results["passed"] += 1
        # Verify GMV calculation
        if test_data.get("order"):
            expected_gmv = test_data["order"]["total"]
            actual_gmv = dashboard.get("orders", {}).get("gmv", 0)
            if actual_gmv >= expected_gmv:
                print_result(True, f"GMV calculation correct: {actual_gmv} XOF")
                results["passed"] += 1
            else:
                print_result(False, f"GMV mismatch. Expected >= {expected_gmv}, got {actual_gmv}")
                results["failed"] += 1
                results["errors"].append("GMV calculation incorrect")
    else:
        results["failed"] += 1
        results["errors"].append("Admin dashboard failed")
    
    # Test 25: Get Pending Users
    pending_users = test_get_pending_users()
    if pending_users is not None:
        results["passed"] += 1
    else:
        results["failed"] += 1
        results["errors"].append("Get pending users failed")
    
    # Test 26: Verify User
    if test_data.get("farmer"):
        farmer_id = test_data["farmer"]["token"]
        verified_user = test_verify_user(farmer_id, True, "Profile verified by admin")
        if verified_user and verified_user.get("verified"):
            results["passed"] += 1
        else:
            results["failed"] += 1
            results["errors"].append("Verify user failed")
    
    # ==================== TEST SUMMARY ====================
    print("\n\n" + "="*60)
    print("TEST SUMMARY")
    print("="*60)
    print(f"✅ Passed: {results['passed']}")
    print(f"❌ Failed: {results['failed']}")
    print(f"Total Tests: {results['passed'] + results['failed']}")
    
    if results['errors']:
        print("\n❌ FAILED TESTS:")
        for i, error in enumerate(results['errors'], 1):
            print(f"  {i}. {error}")
    
    print(f"\nTest completed at: {datetime.now()}")
    print("="*60)
    
    return results

if __name__ == "__main__":
    run_full_test_suite()
