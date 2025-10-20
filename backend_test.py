import requests
import sys
import json
from datetime import datetime

class CryptoPayoutAPITester:
    def __init__(self, base_url="https://cryptopayout.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.user_token = None
        self.admin_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        self.user_id = None
        self.admin_id = None

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)

        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=test_headers)

            success = response.status_code == expected_status
            
            if success:
                self.log_test(name, True)
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                error_msg = f"Expected {expected_status}, got {response.status_code}"
                try:
                    error_detail = response.json().get('detail', '')
                    if error_detail:
                        error_msg += f" - {error_detail}"
                except:
                    pass
                self.log_test(name, False, error_msg)
                return False, {}

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def test_init_admin(self):
        """Initialize admin user"""
        success, response = self.run_test(
            "Initialize Admin",
            "POST",
            "init/admin",
            200
        )
        return success

    def test_user_signup(self):
        """Test user signup"""
        test_email = f"testuser_{datetime.now().strftime('%H%M%S')}@example.com"
        success, response = self.run_test(
            "User Signup",
            "POST",
            "auth/signup",
            200,
            data={
                "email": test_email,
                "password": "TestPass123!",
                "full_name": "Test User",
                "phone": "+91 9876543210"
            }
        )
        if success and 'access_token' in response:
            self.user_token = response['access_token']
            self.user_id = response['user']['id']
            return True
        return False

    def test_user_login(self):
        """Test user login with existing user"""
        test_email = f"logintest_{datetime.now().strftime('%H%M%S')}@example.com"
        
        # First create a user
        signup_success, signup_response = self.run_test(
            "User Signup for Login Test",
            "POST",
            "auth/signup",
            200,
            data={
                "email": test_email,
                "password": "TestPass123!",
                "full_name": "Login Test User"
            }
        )
        
        if not signup_success:
            return False
            
        # Then test login
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data={
                "email": test_email,
                "password": "TestPass123!"
            }
        )
        return success and 'access_token' in response

    def test_admin_login(self):
        """Test admin login"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={
                "email": "admin@cryptopayout.com",
                "password": "admin123"
            }
        )
        if success and 'access_token' in response:
            self.admin_token = response['access_token']
            self.admin_id = response['user']['id']
            return True
        return False

    def test_get_rates(self):
        """Test getting exchange rates"""
        success, response = self.run_test(
            "Get Exchange Rates",
            "GET",
            "orders/rates",
            200
        )
        if success:
            required_fields = ['usdt_to_inr', 'fee_percentage', 'min_usdt', 'max_usdt']
            for field in required_fields:
                if field not in response:
                    self.log_test("Rates Response Fields", False, f"Missing field: {field}")
                    return False
            self.log_test("Rates Response Fields", True)
        return success

    def test_user_wallet(self):
        """Test getting user wallet"""
        if not self.user_token:
            self.log_test("User Wallet", False, "No user token available")
            return False
            
        success, response = self.run_test(
            "Get User Wallet",
            "GET",
            "user/wallet",
            200,
            headers={'Authorization': f'Bearer {self.user_token}'}
        )
        if success and 'address' in response:
            self.log_test("Wallet Address Present", True)
            return True
        return False

    def test_create_order(self):
        """Test creating a sell order"""
        if not self.user_token:
            self.log_test("Create Order", False, "No user token available")
            return False
            
        success, response = self.run_test(
            "Create Sell Order",
            "POST",
            "orders/create",
            200,
            data={
                "usdt_amount": 100.0,
                "payment_method": "UPI",
                "upi_id": "testuser@upi"
            },
            headers={'Authorization': f'Bearer {self.user_token}'}
        )
        if success and 'id' in response:
            self.order_id = response['id']
            return True
        return False

    def test_get_order(self):
        """Test getting order details"""
        if not hasattr(self, 'order_id') or not self.user_token:
            self.log_test("Get Order Details", False, "No order ID or user token available")
            return False
            
        success, response = self.run_test(
            "Get Order Details",
            "GET",
            f"orders/{self.order_id}",
            200,
            headers={'Authorization': f'Bearer {self.user_token}'}
        )
        return success

    def test_kyc_submission(self):
        """Test KYC submission"""
        if not self.user_token:
            self.log_test("KYC Submission", False, "No user token available")
            return False
            
        success, response = self.run_test(
            "Submit KYC",
            "POST",
            "user/kyc",
            200,
            data={
                "document_type": "PAN",
                "document_number": "ABCDE1234F",
                "full_name": "Test User"
            },
            headers={'Authorization': f'Bearer {self.user_token}'}
        )
        return success

    def test_admin_dashboard(self):
        """Test admin dashboard"""
        if not self.admin_token:
            self.log_test("Admin Dashboard", False, "No admin token available")
            return False
            
        success, response = self.run_test(
            "Admin Dashboard",
            "GET",
            "admin/dashboard",
            200,
            headers={'Authorization': f'Bearer {self.admin_token}'}
        )
        if success and 'stats' in response:
            self.log_test("Dashboard Stats Present", True)
            return True
        return False

    def test_admin_orders(self):
        """Test admin orders management"""
        if not self.admin_token:
            self.log_test("Admin Orders", False, "No admin token available")
            return False
            
        success, response = self.run_test(
            "Admin Get Orders",
            "GET",
            "admin/orders",
            200,
            headers={'Authorization': f'Bearer {self.admin_token}'}
        )
        return success

    def test_admin_users(self):
        """Test admin users management"""
        if not self.admin_token:
            self.log_test("Admin Users", False, "No admin token available")
            return False
            
        success, response = self.run_test(
            "Admin Get Users",
            "GET",
            "admin/users",
            200,
            headers={'Authorization': f'Bearer {self.admin_token}'}
        )
        return success

    def test_admin_settings(self):
        """Test admin settings"""
        if not self.admin_token:
            self.log_test("Admin Settings", False, "No admin token available")
            return False
            
        # Get settings
        success, response = self.run_test(
            "Admin Get Settings",
            "GET",
            "admin/settings",
            200,
            headers={'Authorization': f'Bearer {self.admin_token}'}
        )
        
        if not success:
            return False
            
        # Update settings
        success, response = self.run_test(
            "Admin Update Settings",
            "POST",
            "admin/settings",
            200,
            data={
                "usdt_to_inr_rate": 91.0,
                "fee_percentage": 1.5
            },
            headers={'Authorization': f'Bearer {self.admin_token}'}
        )
        return success

    def run_all_tests(self):
        """Run all tests in sequence"""
        print("🚀 Starting CryptoPayout API Tests...")
        print(f"📍 Base URL: {self.base_url}")
        print("=" * 60)

        # Test sequence
        test_sequence = [
            ("Initialize Admin", self.test_init_admin),
            ("User Signup", self.test_user_signup),
            ("User Login", self.test_user_login),
            ("Admin Login", self.test_admin_login),
            ("Get Exchange Rates", self.test_get_rates),
            ("User Wallet", self.test_user_wallet),
            ("Create Order", self.test_create_order),
            ("Get Order Details", self.test_get_order),
            ("KYC Submission", self.test_kyc_submission),
            ("Admin Dashboard", self.test_admin_dashboard),
            ("Admin Orders", self.test_admin_orders),
            ("Admin Users", self.test_admin_users),
            ("Admin Settings", self.test_admin_settings),
        ]

        for test_name, test_func in test_sequence:
            try:
                test_func()
            except Exception as e:
                self.log_test(test_name, False, f"Exception: {str(e)}")

        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        print(f"📈 Success Rate: {success_rate:.1f}%")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return 0
        else:
            print("⚠️  Some tests failed. Check the details above.")
            return 1

def main():
    tester = CryptoPayoutAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())