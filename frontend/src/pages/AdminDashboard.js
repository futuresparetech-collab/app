import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LayoutDashboard, Users, FileText, Settings, LogOut, TrendingUp, Clock, CheckCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { logout, token } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const response = await axios.get(`${API}/admin/dashboard`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDashboard(response.data);
    } catch (error) {
      toast.error('Failed to fetch dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/admin');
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
      'REJECTED': 'status-badge status-rejected'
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
    <div className="min-h-screen bg-gray-50" data-testid="admin-dashboard">
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 text-white">
        <div className="container mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold">Admin Dashboard</h1>
            <div className="flex gap-3">
              <Button
                variant="ghost"
                className="text-white hover:bg-white/10"
                onClick={() => navigate('/admin/orders')}
                data-testid="orders-nav-btn"
              >
                <FileText className="mr-2 h-4 w-4" /> Orders
              </Button>
              <Button
                variant="ghost"
                className="text-white hover:bg-white/10"
                onClick={() => navigate('/admin/users')}
                data-testid="users-nav-btn"
              >
                <Users className="mr-2 h-4 w-4" /> Users
              </Button>
              <Button
                variant="ghost"
                className="text-white hover:bg-white/10"
                onClick={() => navigate('/admin/settings')}
                data-testid="settings-nav-btn"
              >
                <Settings className="mr-2 h-4 w-4" /> Settings
              </Button>
              <Button
                variant="ghost"
                className="text-white hover:bg-white/10"
                onClick={handleLogout}
                data-testid="admin-logout-btn"
              >
                <LogOut className="mr-2 h-4 w-4" /> Logout
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        {/* Stats Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="p-6" data-testid="stat-total-orders">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Total Orders</p>
              <LayoutDashboard className="h-5 w-5 text-teal-600" />
            </div>
            <p className="text-3xl font-bold">{dashboard?.stats.total_orders || 0}</p>
          </Card>

          <Card className="p-6" data-testid="stat-pending-orders">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Pending Orders</p>
              <Clock className="h-5 w-5 text-yellow-600" />
            </div>
            <p className="text-3xl font-bold">{dashboard?.stats.pending_orders || 0}</p>
          </Card>

          <Card className="p-6" data-testid="stat-completed-orders">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Completed</p>
              <CheckCircle className="h-5 w-5 text-green-600" />
            </div>
            <p className="text-3xl font-bold">{dashboard?.stats.completed_orders || 0}</p>
          </Card>

          <Card className="p-6" data-testid="stat-total-users">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Total Users</p>
              <Users className="h-5 w-5 text-blue-600" />
            </div>
            <p className="text-3xl font-bold">{dashboard?.stats.total_users || 0}</p>
          </Card>
        </div>

        {/* Volume Stats */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <Card className="p-6" data-testid="volume-usdt">
            <div className="flex items-center gap-3 mb-2">
              <TrendingUp className="h-6 w-6 text-teal-600" />
              <p className="text-lg font-semibold">Total USDT Volume</p>
            </div>
            <p className="text-3xl font-bold gradient-text">
              {dashboard?.stats.total_volume_usdt?.toFixed(2) || 0} USDT
            </p>
          </Card>

          <Card className="p-6" data-testid="volume-inr">
            <div className="flex items-center gap-3 mb-2">
              <TrendingUp className="h-6 w-6 text-teal-600" />
              <p className="text-lg font-semibold">Total INR Volume</p>
            </div>
            <p className="text-3xl font-bold gradient-text">
              ₹{dashboard?.stats.total_volume_inr?.toFixed(2) || 0}
            </p>
          </Card>
        </div>

        {/* Recent Orders */}
        <Card className="p-6" data-testid="recent-orders-section">
          <h2 className="text-xl font-bold mb-4">Recent Orders</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4">Order #</th>
                  <th className="text-left py-3 px-4">User</th>
                  <th className="text-left py-3 px-4">USDT</th>
                  <th className="text-left py-3 px-4">INR</th>
                  <th className="text-left py-3 px-4">Status</th>
                  <th className="text-left py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody>
                {dashboard?.recent_orders?.map((order) => (
                  <tr key={order.id} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4 font-mono text-sm">{order.order_number}</td>
                    <td className="py-3 px-4 text-sm">{order.user_id.slice(0, 8)}...</td>
                    <td className="py-3 px-4">{order.usdt_amount.toFixed(2)}</td>
                    <td className="py-3 px-4">₹{order.inr_amount.toFixed(2)}</td>
                    <td className="py-3 px-4">
                      <span className={getStatusClass(order.status)}>
                        {order.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm">
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                )) || []}
              </tbody>
            </table>
          </div>
          <div className="mt-4">
            <Button
              onClick={() => navigate('/admin/orders')}
              variant="outline"
              data-testid="view-all-orders-btn"
            >
              View All Orders
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AdminDashboard;
