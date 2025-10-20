import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const SellUSDT = () => {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [rates, setRates] = useState(null);
  const [formData, setFormData] = useState({
    usdt_amount: '',
    inr_amount: '',
    payment_method: 'UPI',
    upi_id: '',
    bank_account: ''
  });
  const [calculatedAmounts, setCalculatedAmounts] = useState({
    usdt: 0,
    inr: 0,
    fee: 0,
    rate: 0
  });

  useEffect(() => {
    fetchRates();
  }, []);

  const fetchRates = async () => {
    try {
      const response = await axios.get(`${API}/orders/rates`);
      setRates(response.data);
    } catch (error) {
      toast.error('Failed to fetch rates');
    }
  };

  const calculateAmounts = (usdtAmount) => {
    if (!rates || !usdtAmount) return;
    
    const usdt = parseFloat(usdtAmount);
    const inrBeforeFee = usdt * rates.usdt_to_inr;
    const fee = inrBeforeFee * (rates.fee_percentage / 100);
    const inrAfterFee = inrBeforeFee - fee;

    setCalculatedAmounts({
      usdt: usdt,
      inr: inrAfterFee,
      fee: fee,
      rate: rates.usdt_to_inr
    });
  };

  const handleUSDTChange = (value) => {
    setFormData({ ...formData, usdt_amount: value, inr_amount: '' });
    calculateAmounts(value);
  };

  const handleNext = () => {
    if (!formData.usdt_amount || parseFloat(formData.usdt_amount) <= 0) {
      toast.error('Please enter a valid USDT amount');
      return;
    }
    if (rates && parseFloat(formData.usdt_amount) < rates.min_usdt) {
      toast.error(`Minimum amount is ${rates.min_usdt} USDT`);
      return;
    }
    if (rates && parseFloat(formData.usdt_amount) > rates.max_usdt) {
      toast.error(`Maximum amount is ${rates.max_usdt} USDT`);
      return;
    }
    setStep(2);
  };

  const handleSubmit = async () => {
    if (formData.payment_method === 'UPI' && !formData.upi_id) {
      toast.error('Please enter your UPI ID');
      return;
    }
    if (formData.payment_method === 'BANK' && !formData.bank_account) {
      toast.error('Please enter your bank account number');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(
        `${API}/orders/create`,
        {
          usdt_amount: parseFloat(formData.usdt_amount),
          payment_method: formData.payment_method,
          upi_id: formData.upi_id || null,
          bank_account: formData.bank_account || null
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Order created successfully!');
      navigate(`/order/${response.data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create order');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen" data-testid="sell-usdt-page">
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
          <h1 className="text-3xl font-bold">Sell USDT</h1>
          <p className="text-white/80 mt-2">Convert your USDT to INR</p>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        <div className="max-w-2xl mx-auto">
          {/* Progress Indicator */}
          <div className="flex items-center justify-center mb-8" data-testid="progress-indicator">
            <div className={`flex items-center ${step >= 1 ? 'text-teal-600' : 'text-gray-400'}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${step >= 1 ? 'bg-teal-600 text-white' : 'bg-gray-200'}`}>1</div>
              <span className="ml-2 font-medium">Amount</span>
            </div>
            <div className={`w-24 h-1 mx-4 ${step >= 2 ? 'bg-teal-600' : 'bg-gray-200'}`}></div>
            <div className={`flex items-center ${step >= 2 ? 'text-teal-600' : 'text-gray-400'}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${step >= 2 ? 'bg-teal-600 text-white' : 'bg-gray-200'}`}>2</div>
              <span className="ml-2 font-medium">Payment</span>
            </div>
          </div>

          {/* Step 1: Amount */}
          {step === 1 && (
            <Card className="glass p-8" data-testid="step-1-card">
              <h2 className="text-2xl font-bold mb-6">Enter Amount</h2>

              <div className="space-y-6">
                <div>
                  <Label htmlFor="usdt_amount">USDT Amount</Label>
                  <Input
                    id="usdt_amount"
                    type="number"
                    step="0.01"
                    value={formData.usdt_amount}
                    onChange={(e) => handleUSDTChange(e.target.value)}
                    placeholder="100"
                    className="text-lg"
                    data-testid="usdt-amount-input"
                  />
                  {rates && (
                    <p className="text-xs text-gray-500 mt-1">
                      Min: {rates.min_usdt} USDT | Max: {rates.max_usdt} USDT
                    </p>
                  )}
                </div>

                {formData.usdt_amount && calculatedAmounts.usdt > 0 && (
                  <div className="bg-gradient-to-br from-teal-50 to-cyan-50 rounded-xl p-6 space-y-3" data-testid="calculation-summary">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Exchange Rate</span>
                      <span className="font-bold">1 USDT = ₹{calculatedAmounts.rate.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">INR Before Fee</span>
                      <span className="font-medium">₹{(calculatedAmounts.inr + calculatedAmounts.fee).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Fee ({rates?.fee_percentage}%)</span>
                      <span className="font-medium text-red-600">- ₹{calculatedAmounts.fee.toFixed(2)}</span>
                    </div>
                    <div className="border-t pt-3 flex justify-between">
                      <span className="text-lg font-bold">You'll Receive</span>
                      <span className="text-2xl font-bold gradient-text">₹{calculatedAmounts.inr.toFixed(2)}</span>
                    </div>
                  </div>
                )}

                <Button
                  className="w-full bg-teal-600 hover:bg-teal-700 text-white"
                  onClick={handleNext}
                  data-testid="next-step-btn"
                >
                  Next <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </Card>
          )}

          {/* Step 2: Payment Details */}
          {step === 2 && (
            <Card className="glass p-8" data-testid="step-2-card">
              <h2 className="text-2xl font-bold mb-6">Payment Details</h2>

              <div className="space-y-6">
                <div>
                  <Label>Payment Method</Label>
                  <RadioGroup
                    value={formData.payment_method}
                    onValueChange={(value) => setFormData({ ...formData, payment_method: value })}
                    className="mt-2"
                    data-testid="payment-method-radio"
                  >
                    <div className="flex items-center space-x-2 border rounded-lg p-4 cursor-pointer hover:bg-gray-50">
                      <RadioGroupItem value="UPI" id="upi" data-testid="upi-radio" />
                      <Label htmlFor="upi" className="cursor-pointer flex-1">UPI</Label>
                    </div>
                    <div className="flex items-center space-x-2 border rounded-lg p-4 cursor-pointer hover:bg-gray-50">
                      <RadioGroupItem value="BANK" id="bank" data-testid="bank-radio" />
                      <Label htmlFor="bank" className="cursor-pointer flex-1">Bank Transfer</Label>
                    </div>
                  </RadioGroup>
                </div>

                {formData.payment_method === 'UPI' && (
                  <div>
                    <Label htmlFor="upi_id">UPI ID</Label>
                    <Input
                      id="upi_id"
                      type="text"
                      value={formData.upi_id}
                      onChange={(e) => setFormData({ ...formData, upi_id: e.target.value })}
                      placeholder="yourname@upi"
                      data-testid="upi-id-input"
                    />
                  </div>
                )}

                {formData.payment_method === 'BANK' && (
                  <div>
                    <Label htmlFor="bank_account">Bank Account Number</Label>
                    <Input
                      id="bank_account"
                      type="text"
                      value={formData.bank_account}
                      onChange={(e) => setFormData({ ...formData, bank_account: e.target.value })}
                      placeholder="1234567890"
                      data-testid="bank-account-input"
                    />
                  </div>
                )}

                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <p className="text-sm text-yellow-800">
                    <strong>Note:</strong> You will receive INR to your provided {formData.payment_method === 'UPI' ? 'UPI ID' : 'bank account'} after USDT deposit is confirmed.
                  </p>
                </div>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setStep(1)}
                    data-testid="back-btn"
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" /> Back
                  </Button>
                  <Button
                    className="flex-1 bg-teal-600 hover:bg-teal-700 text-white"
                    onClick={handleSubmit}
                    disabled={loading}
                    data-testid="create-order-btn"
                  >
                    {loading ? 'Creating...' : 'Create Order'}
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default SellUSDT;
