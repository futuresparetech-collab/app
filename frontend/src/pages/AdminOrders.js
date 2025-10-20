import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AdminOrders = () => {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [updateForm, setUpdateForm] = useState({
    status: '',
    tx_hash: '',
    notes: ''
  });

  useEffect(() => {
    fetchOrders();
  }, []);

  useEffect(() => {
    if (statusFilter === 'ALL') {
      setFilteredOrders(orders);
    } else {
      setFilteredOrders(orders.filter(o => o.status === statusFilter));
    }
  }, [statusFilter, orders]);

  const fetchOrders = async () => {
    try {
      const response = await axios.get(`${API}/admin/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setOrders(response.data);
      setFilteredOrders(response.data);
    } catch (error) {
      toast.error('Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateOrder = async () => {
    if (!updateForm.status) {
      toast.error('Please select a status');
      return;
    }

    try {
      await axios.patch(
        `${API}/admin/orders/${selectedOrder.id}/status`,
        updateForm,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Order updated successfully');
      setShowDialog(false);
      fetchOrders();
      setUpdateForm({ status: '', tx_hash: '', notes: '' });
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update order');
    }
  };

  const openUpdateDialog = (order) => {
    setSelectedOrder(order);
    setUpdateForm({
      status: order.status,
      tx_hash: order.tx_hash || '',
      notes: ''
    });
    setShowDialog(true);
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
    <div className="min-h-screen bg-gray-50" data-testid="admin-orders-page">
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 text-white">
        <div className="container mx-auto px-6 py-6">
          <Button
            variant="ghost"
            className="text-white hover:bg-white/10 mb-4"
            onClick={() => navigate('/admin/dashboard')}
            data-testid="back-to-dashboard-btn"
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
          </Button>
          <h1 className="text-3xl font-bold">Orders Management</h1>
          <p className="text-white/70 mt-2">View and manage all orders</p>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        <Card className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold">All Orders ({filteredOrders.length})</h2>
            <div className="flex gap-4 items-center">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-gray-300 rounded-md px-4 py-2"
                data-testid="status-filter-select"
              >
                <option value="ALL">All Status</option>
                <option value="CREATED">Created</option>
                <option value="AWAITING_DEPOSIT">Awaiting Deposit</option>
                <option value="DEPOSIT_RECEIVED">Deposit Received</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="PROCESSING_PAYOUT">Processing Payout</option>
                <option value="PAID">Paid</option>
                <option value="COMPLETED">Completed</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4">Order #</th>
                  <th className="text-left py-3 px-4">User</th>
                  <th className="text-left py-3 px-4">USDT Amount</th>
                  <th className="text-left py-3 px-4">INR Amount</th>
                  <th className="text-left py-3 px-4">Payment</th>
                  <th className="text-left py-3 px-4">Status</th>
                  <th className="text-left py-3 px-4">Date</th>
                  <th className="text-left py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="border-b hover:bg-gray-50" data-testid={`order-row-${order.id}`}>
                    <td className="py-3 px-4 font-mono text-sm">{order.order_number}</td>
                    <td className="py-3 px-4 text-sm">
                      {order.user?.email || order.user_id.slice(0, 8) + '...'}
                    </td>
                    <td className="py-3 px-4">{order.usdt_amount.toFixed(2)} USDT</td>
                    <td className="py-3 px-4">₹{order.inr_amount.toFixed(2)}</td>
                    <td className="py-3 px-4">
                      <div className="text-sm">
                        <div className="font-medium">{order.payment_method}</div>
                        <div className="text-gray-500">
                          {order.upi_id || order.bank_account || '-'}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={getStatusClass(order.status)}>
                        {order.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {new Date(order.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <Button
                        size="sm"
                        onClick={() => openUpdateDialog(order)}
                        data-testid={`update-order-btn-${order.id}`}
                      >
                        Update
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Update Order Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent data-testid="update-order-dialog">
          <DialogHeader>
            <DialogTitle>Update Order</DialogTitle>
            <DialogDescription>
              Order #{selectedOrder?.order_number}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Status</Label>
              <select
                value={updateForm.status}
                onChange={(e) => setUpdateForm({ ...updateForm, status: e.target.value })}
                className="w-full border border-gray-300 rounded-md px-3 py-2 mt-1"
                data-testid="update-status-select"
              >
                <option value="CREATED">Created</option>
                <option value="AWAITING_DEPOSIT">Awaiting Deposit</option>
                <option value="DEPOSIT_RECEIVED">Deposit Received</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="PROCESSING_PAYOUT">Processing Payout</option>
                <option value="PAID">Paid</option>
                <option value="COMPLETED">Completed</option>
                <option value="REJECTED">Rejected</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            <div>
              <Label htmlFor="tx_hash">Transaction Hash (Optional)</Label>
              <Input
                id="tx_hash"
                value={updateForm.tx_hash}
                onChange={(e) => setUpdateForm({ ...updateForm, tx_hash: e.target.value })}
                placeholder="0x..."
                data-testid="tx-hash-input"
              />
            </div>

            <div>
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Input
                id="notes"
                value={updateForm.notes}
                onChange={(e) => setUpdateForm({ ...updateForm, notes: e.target.value })}
                placeholder="Additional notes"
                data-testid="notes-input"
              />
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setShowDialog(false)}
                className="flex-1"
                data-testid="cancel-update-btn"
              >
                Cancel
              </Button>
              <Button
                onClick={handleUpdateOrder}
                className="flex-1 bg-teal-600 hover:bg-teal-700 text-white"
                data-testid="confirm-update-btn"
              >
                Update Order
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminOrders;
