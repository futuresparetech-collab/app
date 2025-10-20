import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft, Copy, Check, ExternalLink } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const OrderDetails = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  const fetchOrder = async () => {
    try {
      const response = await axios.get(`${API}/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setOrder(response.data);
    } catch (error) {
      toast.error('Failed to fetch order details');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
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

  if (!order) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Order not found</h2>
          <Button onClick={() => navigate('/dashboard')}>Go to Dashboard</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" data-testid="order-details-page">
      <div className="bg-gradient-to-br from-teal-600 to-cyan-700 text-white">
        <div className="container mx-auto px-6 py-6">
          <Button
            variant="ghost"
            className="text-white hover:bg-white/20 mb-4"
            onClick={() => navigate('/dashboard')}
            data-testid="back-to-dashboard-btn"
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
          </Button>
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold">Order Details</h1>
              <p className="text-white/80 mt-2">Order #{order.order_number}</p>
            </div>
            <span className={getStatusClass(order.status)} data-testid="order-status">
              {order.status.replace('_', ' ')}
            </span>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Order Information */}
          <Card className="glass p-6" data-testid="order-info-card">
            <h2 className="text-xl font-bold mb-4">Order Information</h2>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-500">USDT Amount</p>
                <p className="text-lg font-bold" data-testid="usdt-amount">{order.usdt_amount.toFixed(2)} USDT</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">INR Amount (After Fee)</p>
                <p className="text-lg font-bold" data-testid="inr-amount">₹{order.inr_amount.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Exchange Rate</p>
                <p className="font-medium">1 USDT = ₹{order.rate.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Fee</p>
                <p className="font-medium">₹{order.fee.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Created At</p>
                <p className="font-medium">{new Date(order.created_at).toLocaleString()}</p>
              </div>
            </div>
          </Card>

          {/* Deposit Information */}
          <Card className="glass p-6" data-testid="deposit-info-card">
            <h2 className="text-xl font-bold mb-4">Deposit Information</h2>
            {(order.status === 'CREATED' || order.status === 'AWAITING_DEPOSIT') && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-blue-800 font-medium mb-2">Send USDT to this address:</p>
                <div className="flex items-center gap-2 bg-white rounded p-3">
                  <p className="font-mono text-sm flex-1 break-all" data-testid="deposit-address">{order.deposit_address}</p>
                  <button
                    onClick={() => copyToClipboard(order.deposit_address)}
                    className="p-2 hover:bg-gray-100 rounded"
                    data-testid="copy-address-btn"
                  >
                    {copied ? <Check className="h-5 w-5 text-green-600" /> : <Copy className="h-5 w-5 text-gray-600" />}
                  </button>
                </div>
                <p className="text-xs text-blue-700 mt-2">Network: TRC20 (Tron)</p>
              </div>
            )}

            {order.tx_hash && (
              <div className="mb-4">
                <p className="text-sm text-gray-500 mb-1">Transaction Hash</p>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-sm break-all flex-1" data-testid="tx-hash">{order.tx_hash}</p>
                  <button
                    onClick={() => window.open(`https://tronscan.org/#/transaction/${order.tx_hash}`, '_blank')}
                    className="p-2 hover:bg-gray-100 rounded"
                    data-testid="view-tx-btn"
                  >
                    <ExternalLink className="h-5 w-5 text-gray-600" />
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500">Payment Method</p>
                <p className="font-medium">{order.payment_method}</p>
              </div>
              {order.upi_id && (
                <div>
                  <p className="text-sm text-gray-500">UPI ID</p>
                  <p className="font-medium" data-testid="upi-id">{order.upi_id}</p>
                </div>
              )}
              {order.bank_account && (
                <div>
                  <p className="text-sm text-gray-500">Bank Account</p>
                  <p className="font-medium" data-testid="bank-account">{order.bank_account}</p>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Status Timeline */}
        <Card className="glass p-6 mt-6" data-testid="status-timeline">
          <h2 className="text-xl font-bold mb-6">Order Timeline</h2>
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-3 h-3 bg-teal-600 rounded-full mt-1"></div>
              <div>
                <p className="font-medium">Order Created</p>
                <p className="text-sm text-gray-500">{new Date(order.created_at).toLocaleString()}</p>
              </div>
            </div>
            {(order.status !== 'CREATED') && (
              <div className="flex items-start gap-4">
                <div className="w-3 h-3 bg-teal-600 rounded-full mt-1"></div>
                <div>
                  <p className="font-medium">Current Status: {order.status.replace('_', ' ')}</p>
                  <p className="text-sm text-gray-500">{new Date(order.updated_at).toLocaleString()}</p>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default OrderDetails;
