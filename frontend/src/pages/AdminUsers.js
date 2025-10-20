import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft, CheckCircle, XCircle } from 'lucide-react';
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

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AdminUsers = () => {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showKycDialog, setShowKycDialog] = useState(false);
  const [kycData, setKycData] = useState(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API}/admin/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(response.data);
    } catch (error) {
      toast.error('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const viewKyc = async (user) => {
    try {
      const response = await axios.get(`${API}/admin/kyc/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setKycData(response.data);
      setSelectedUser(user);
      setShowKycDialog(true);
    } catch (error) {
      toast.error('Failed to fetch KYC data');
    }
  };

  const approveKyc = async (userId) => {
    try {
      await axios.patch(
        `${API}/admin/kyc/${userId}/approve`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('KYC approved successfully');
      setShowKycDialog(false);
      fetchUsers();
    } catch (error) {
      toast.error('Failed to approve KYC');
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
    <div className="min-h-screen bg-gray-50" data-testid="admin-users-page">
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
          <h1 className="text-3xl font-bold">Users Management</h1>
          <p className="text-white/70 mt-2">View and manage all users</p>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        <Card className="p-6">
          <h2 className="text-2xl font-bold mb-6">All Users ({users.length})</h2>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4">Name</th>
                  <th className="text-left py-3 px-4">Email</th>
                  <th className="text-left py-3 px-4">Phone</th>
                  <th className="text-left py-3 px-4">Orders</th>
                  <th className="text-left py-3 px-4">KYC Status</th>
                  <th className="text-left py-3 px-4">Joined</th>
                  <th className="text-left py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b hover:bg-gray-50" data-testid={`user-row-${user.id}`}>
                    <td className="py-3 px-4 font-medium">{user.full_name || 'N/A'}</td>
                    <td className="py-3 px-4">{user.email}</td>
                    <td className="py-3 px-4">{user.phone || '-'}</td>
                    <td className="py-3 px-4">{user.order_count || 0}</td>
                    <td className="py-3 px-4">
                      <span className={getKycStatusBadge(user.kyc_status)}>
                        {user.kyc_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {new Date(user.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <Button
                        size="sm"
                        onClick={() => viewKyc(user)}
                        disabled={user.kyc_status === 'PENDING'}
                        data-testid={`view-kyc-btn-${user.id}`}
                      >
                        View KYC
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* KYC Dialog */}
      <Dialog open={showKycDialog} onOpenChange={setShowKycDialog}>
        <DialogContent data-testid="kyc-dialog">
          <DialogHeader>
            <DialogTitle>KYC Details</DialogTitle>
            <DialogDescription>
              {selectedUser?.full_name} - {selectedUser?.email}
            </DialogDescription>
          </DialogHeader>
          {kycData && (
            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-500">KYC Status</p>
                <span className={getKycStatusBadge(kycData.user.kyc_status)}>
                  {kycData.user.kyc_status}
                </span>
              </div>

              {kycData.kyc && (
                <>
                  <div>
                    <p className="text-sm text-gray-500">Document Type</p>
                    <p className="font-medium">{kycData.kyc.document_type}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Document Number</p>
                    <p className="font-medium">{kycData.kyc.document_number}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Full Name</p>
                    <p className="font-medium">{kycData.kyc.full_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Submitted At</p>
                    <p className="font-medium">{new Date(kycData.kyc.submitted_at).toLocaleString()}</p>
                  </div>
                </>
              )}

              {kycData.user.kyc_status === 'SUBMITTED' && (
                <div className="flex gap-3 mt-6">
                  <Button
                    variant="outline"
                    className="flex-1 text-red-600 border-red-600 hover:bg-red-50"
                    data-testid="reject-kyc-btn"
                  >
                    <XCircle className="mr-2 h-4 w-4" /> Reject
                  </Button>
                  <Button
                    onClick={() => approveKyc(selectedUser.id)}
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                    data-testid="approve-kyc-btn"
                  >
                    <CheckCircle className="mr-2 h-4 w-4" /> Approve
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminUsers;
