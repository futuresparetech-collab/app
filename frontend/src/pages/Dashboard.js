import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowRight, Wallet, TrendingUp, LogOut, User, FileText } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, logout, token } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [walletRes, ordersRes] = await Promise.all([
        axios.get(`${API}/user/wallet`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${API}/user/orders`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      setWallet(walletRes.data);
      setOrders(ordersRes.data);
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const getStatusClass = (status) => {
    const statusMap = {
      'CREATED': 'status-badge status-created',
      'AWAITING_DEPOSIT': 'status-badge status-awaiting',
      'DEPOSIT_RECEIVED': 'status-badge status-confirmed',
      'CONFIRMED': 'status-badge status-confirmed',
      'PROCESSING_PAYOUT': 'status-badge status-processing',
      'PAID': 'status-badge status-completed',
      'COMPLETED': 'status-badge status-completed',
      'REJECTED': 'status-badge status-rejected',
      'CANCELLED': 'status-badge status-rejected'
    };
    return statusMap[status] || 'status-badge';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" data-testid="user-dashboard">
      <div className="bg-gradient-to-br from-teal-600 to-cyan-700 text-white">
        <div className="container mx-auto px-6 py-6">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <div className="flex gap-3">
              <Button
                variant="ghost"
                className="text-white hover:bg-white/20"
                onClick={() => navigate('/profile')}
                data-testid="profile-btn"
              >
                <User className="mr-2 h-4 w-4" /> Profile
              </Button>
              <Button
                variant="ghost"
                className="text-white hover:bg-white/20"
                onClick={handleLogout}
                data-testid="logout-btn"
              >
                <LogOut className="mr-2 h-4 w-4" /> Logout
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        <div className="grid lg:grid-cols-3 gap-6 mb-8">
          {/* Wallet Card */}
          <Card className="glass p-6 col-span-2" data-testid="wallet-card">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-xl flex items-center justify-center">
                  <Wallet className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">Your Wallet</h2>
                  <p className="text-sm text-gray-600">TRC20 USDT</p>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-xs text-gray-500 mb-1">Deposit Address</p>
              <p className="font-mono text-sm break-all" data-testid="wallet-address">{wallet?.address}</p>
            </div>
            <p className="text-xs text-gray-500 mt-3">Send USDT (TRC20) to this address for your orders</p>
          </Card>

          {/* Quick Action Card */}
          <Card className="glass p-6" data-testid="quick-action-card">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-xl flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-xl font-bold">Sell USDT</h2>
            </div>
            <p className="text-gray-600 mb-6">Convert your USDT to INR instantly</p>
            <Button
              className="w-full bg-teal-600 hover:bg-teal-700 text-white"
              onClick={() => navigate('/sell')}
              data-testid="sell-usdt-btn"
            >
              Create Order <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Card>
        </div>

        {/* Orders Section */}
        <Card className="glass p-6" data-testid="orders-section">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold">Recent Orders</h2>
          </div>

          {orders.length === 0 ? (
            <div className="text-center py-12" data-testid="no-orders">
              <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">No orders yet</p>
              <Button
                onClick={() => navigate('/sell')}
                className="bg-teal-600 hover:bg-teal-700 text-white"
                data-testid="create-first-order-btn"
              >
                Create Your First Order
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4">Order #</th>
                    <th className="text-left py-3 px-4">USDT Amount</th>
                    <th className="text-left py-3 px-4">INR Amount</th>
                    <th className="text-left py-3 px-4">Status</th>
                    <th className="text-left py-3 px-4">Date</th>
                    <th className="text-left py-3 px-4">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id} className="border-b hover:bg-gray-50" data-testid={`order-row-${order.id}`}>
                      <td className="py-3 px-4 font-mono text-sm">{order.order_number}</td>
                      <td className="py-3 px-4">{order.usdt_amount.toFixed(2)} USDT</td>
                      <td className="py-3 px-4">₹{order.inr_amount.toFixed(2)}</td>
                      <td className="py-3 px-4">
                        <span className={getStatusClass(order.status)} data-testid={`order-status-${order.id}`}>
                          {order.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {new Date(order.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`/order/${order.id}`)}
                          data-testid={`view-order-btn-${order.id}`}
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
