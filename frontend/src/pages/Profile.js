import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { ArrowLeft, Upload } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Profile = () => {
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [kycForm, setKycForm] = useState({
    document_type: 'PAN',
    document_number: '',
    full_name: ''
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await axios.get(`${API}/user/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProfile(response.data);
      setKycForm({
        ...kycForm,
        full_name: response.data.full_name || ''
      });
    } catch (error) {
      toast.error('Failed to fetch profile');
    } finally {
      setLoading(false);
    }
  };

  const handleKycSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(
        `${API}/user/kyc`,
        kycForm,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('KYC submitted successfully!');
      fetchProfile();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to submit KYC');
    }
  };

  const getKycStatusBadge = (status) => {
    const statusMap = {
      'PENDING': 'bg-gray-200 text-gray-800',
      'SUBMITTED': 'bg-yellow-200 text-yellow-800',
      'APPROVED': 'bg-green-200 text-green-800',
      'REJECTED': 'bg-red-200 text-red-800'
    };
    return `inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${statusMap[status] || statusMap['PENDING']}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" data-testid="profile-page">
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
          <h1 className="text-3xl font-bold">Profile & KYC</h1>
          <p className="text-white/80 mt-2">Manage your account and verification</p>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Profile Information */}
          <Card className="glass p-6" data-testid="profile-info-card">
            <h2 className="text-xl font-bold mb-4">Profile Information</h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500">Full Name</p>
                <p className="font-medium" data-testid="user-full-name">{profile?.full_name || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Email</p>
                <p className="font-medium" data-testid="user-email">{profile?.email}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Phone</p>
                <p className="font-medium">{profile?.phone || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Member Since</p>
                <p className="font-medium">{new Date(profile?.created_at).toLocaleDateString()}</p>
              </div>
            </div>
          </Card>

          {/* KYC Status */}
          <Card className="glass p-6" data-testid="kyc-status-card">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">KYC Verification</h2>
              <span className={getKycStatusBadge(profile?.kyc_status)} data-testid="kyc-status-badge">
                {profile?.kyc_status}
              </span>
            </div>

            {profile?.kyc_status === 'PENDING' && (
              <div>
                <p className="text-gray-600 mb-6">Complete KYC verification to increase transaction limits and unlock all features.</p>
                <form onSubmit={handleKycSubmit} className="space-y-4" data-testid="kyc-form">
                  <div>
                    <Label htmlFor="document_type">Document Type</Label>
                    <select
                      id="document_type"
                      value={kycForm.document_type}
                      onChange={(e) => setKycForm({ ...kycForm, document_type: e.target.value })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2"
                      data-testid="document-type-select"
                    >
                      <option value="PAN">PAN Card</option>
                      <option value="AADHAAR">Aadhaar Card</option>
                      <option value="PASSPORT">Passport</option>
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="document_number">Document Number</Label>
                    <Input
                      id="document_number"
                      type="text"
                      value={kycForm.document_number}
                      onChange={(e) => setKycForm({ ...kycForm, document_number: e.target.value })}
                      placeholder="ABCDE1234F"
                      required
                      data-testid="document-number-input"
                    />
                  </div>

                  <div>
                    <Label htmlFor="full_name">Full Name (as per document)</Label>
                    <Input
                      id="full_name"
                      type="text"
                      value={kycForm.full_name}
                      onChange={(e) => setKycForm({ ...kycForm, full_name: e.target.value })}
                      placeholder="John Doe"
                      required
                      data-testid="kyc-full-name-input"
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full bg-teal-600 hover:bg-teal-700 text-white"
                    data-testid="submit-kyc-btn"
                  >
                    <Upload className="mr-2 h-4 w-4" /> Submit KYC
                  </Button>
                </form>
              </div>
            )}

            {profile?.kyc_status === 'SUBMITTED' && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <p className="text-yellow-800">Your KYC is under review. We'll notify you once it's approved.</p>
                {profile.kyc_document && (
                  <div className="mt-3 text-sm">
                    <p><strong>Document Type:</strong> {profile.kyc_document.document_type}</p>
                    <p><strong>Document Number:</strong> {profile.kyc_document.document_number}</p>
                  </div>
                )}
              </div>
            )}

            {profile?.kyc_status === 'APPROVED' && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <p className="text-green-800">Your KYC has been approved! You can now enjoy all features without restrictions.</p>
              </div>
            )}

            {profile?.kyc_status === 'REJECTED' && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-red-800">Your KYC was rejected. Please contact support for more information.</p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Profile;
