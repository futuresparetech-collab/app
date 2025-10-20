import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { ArrowLeft, Save } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AdminSettings = () => {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    usdt_to_inr_rate: '',
    fee_percentage: '',
    min_usdt_amount: '',
    max_usdt_amount: '',
    hot_wallet_address: ''
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await axios.get(`${API}/admin/settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSettings(response.data);
      setFormData({
        usdt_to_inr_rate: response.data.usdt_to_inr_rate,
        fee_percentage: response.data.fee_percentage,
        min_usdt_amount: response.data.min_usdt_amount,
        max_usdt_amount: response.data.max_usdt_amount,
        hot_wallet_address: response.data.hot_wallet_address
      });
    } catch (error) {
      toast.error('Failed to fetch settings');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      await axios.post(
        `${API}/admin/settings`,
        formData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Settings updated successfully');
      fetchSettings();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50" data-testid="admin-settings-page">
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
          <h1 className="text-3xl font-bold">Settings</h1>
          <p className="text-white/70 mt-2">Configure platform settings</p>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        <div className="max-w-2xl mx-auto">
          <Card className="p-8">
            <form onSubmit={handleSave} className="space-y-6" data-testid="settings-form">
              <div>
                <Label htmlFor="usdt_to_inr_rate">USDT to INR Rate</Label>
                <Input
                  id="usdt_to_inr_rate"
                  type="number"
                  step="0.01"
                  value={formData.usdt_to_inr_rate}
                  onChange={(e) => setFormData({ ...formData, usdt_to_inr_rate: parseFloat(e.target.value) })}
                  placeholder="90.5"
                  required
                  data-testid="rate-input"
                />
                <p className="text-xs text-gray-500 mt-1">Current exchange rate for 1 USDT to INR</p>
              </div>

              <div>
                <Label htmlFor="fee_percentage">Fee Percentage</Label>
                <Input
                  id="fee_percentage"
                  type="number"
                  step="0.1"
                  value={formData.fee_percentage}
                  onChange={(e) => setFormData({ ...formData, fee_percentage: parseFloat(e.target.value) })}
                  placeholder="1.0"
                  required
                  data-testid="fee-input"
                />
                <p className="text-xs text-gray-500 mt-1">Platform fee as percentage of transaction</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="min_usdt_amount">Minimum USDT Amount</Label>
                  <Input
                    id="min_usdt_amount"
                    type="number"
                    step="0.01"
                    value={formData.min_usdt_amount}
                    onChange={(e) => setFormData({ ...formData, min_usdt_amount: parseFloat(e.target.value) })}
                    placeholder="10"
                    required
                    data-testid="min-amount-input"
                  />
                </div>

                <div>
                  <Label htmlFor="max_usdt_amount">Maximum USDT Amount</Label>
                  <Input
                    id="max_usdt_amount"
                    type="number"
                    step="0.01"
                    value={formData.max_usdt_amount}
                    onChange={(e) => setFormData({ ...formData, max_usdt_amount: parseFloat(e.target.value) })}
                    placeholder="50000"
                    required
                    data-testid="max-amount-input"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="hot_wallet_address">Hot Wallet Address (TRC20)</Label>
                <Input
                  id="hot_wallet_address"
                  type="text"
                  value={formData.hot_wallet_address}
                  onChange={(e) => setFormData({ ...formData, hot_wallet_address: e.target.value })}
                  placeholder="TMockHotWalletAddress123456789"
                  required
                  data-testid="wallet-address-input"
                />
                <p className="text-xs text-gray-500 mt-1">Main wallet address for receiving USDT deposits</p>
              </div>

              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <p className="text-sm text-yellow-800">
                  <strong>Warning:</strong> Changing these settings will affect all new orders. Please ensure values are correct before saving.
                </p>
              </div>

              <Button
                type="submit"
                className="w-full bg-teal-600 hover:bg-teal-700 text-white"
                disabled={saving}
                data-testid="save-settings-btn"
              >
                <Save className="mr-2 h-4 w-4" />
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </form>
          </Card>

          {/* API Keys Section */}
          <Card className="p-8 mt-6">
            <h2 className="text-xl font-bold mb-4">API Keys (Read Only)</h2>
            <div className="space-y-4">
              <div>
                <Label>TronGrid API Key</Label>
                <Input
                  value="placeholder-add-your-trongrid-api-key"
                  readOnly
                  className="bg-gray-100"
                  data-testid="trongrid-key-display"
                />
                <p className="text-xs text-gray-500 mt-1">Configure in backend/.env file</p>
              </div>
              <div>
                <Label>Cashfree Client ID</Label>
                <Input
                  value="placeholder-add-your-cashfree-client-id"
                  readOnly
                  className="bg-gray-100"
                  data-testid="cashfree-id-display"
                />
                <p className="text-xs text-gray-500 mt-1">Configure in backend/.env file</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;
