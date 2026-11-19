import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Input,
  Select,
  Badge,
  Skeleton,
  useToast,
} from '@younora/shared-ui';
import { shippingService } from '../../services/shipping.service';
import {
  Truck,
  Search,
  Download,
  Calendar,
  ExternalLink,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function ShipmentListPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [shipments, setShipments] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const fetchShipments = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {
        page,
        limit,
      };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;

      const res = await shippingService.listShipments(params);
      const items = extractList(res);
      setShipments(items);
      setTotal(res?.meta?.total ?? (Array.isArray(res) ? res.length : items.length));
    } catch (err) {
      addToast({
        title: 'Failed to load shipments',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, statusFilter, addToast]);

  useEffect(() => {
    fetchShipments();
  }, [fetchShipments]);

  const handleDownloadLabel = async (shipmentId, awb) => {
    try {
      addToast({
        title: 'Downloading Label',
        message: 'Preparing carrier shipping label PDF...',
        type: 'info',
      });
      const blob = await shippingService.downloadLabel(shipmentId);
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Label_${awb || shipmentId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      addToast({
        title: 'Download Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    }
  };

  const handleDownloadManifest = async (shipmentId) => {
    try {
      addToast({
        title: 'Downloading Manifest',
        message: 'Preparing handover manifest PDF...',
        type: 'info',
      });
      const blob = await shippingService.downloadManifest(shipmentId);
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Manifest_${shipmentId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      addToast({
        title: 'Manifest Download Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    }
  };

  const handleForceSync = async (shipmentId) => {
    setActionLoadingId(shipmentId);
    try {
      await shippingService.forceSync(shipmentId);
      addToast({
        title: 'Tracking Synced',
        message: 'Latest carrier tracking status synchronized.',
        type: 'success',
      });
      fetchShipments();
    } catch (err) {
      addToast({
        title: 'Sync Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const renderStatusBadge = (status) => {
    switch (status) {
      case 'MANIFESTED':
        return <Badge variant="info">MANIFESTED</Badge>;
      case 'IN_TRANSIT':
        return <Badge variant="outline" className="text-blue-700 border-blue-300 bg-blue-50">IN TRANSIT</Badge>;
      case 'OUT_FOR_DELIVERY':
        return <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">OUT FOR DELIVERY</Badge>;
      case 'DELIVERED':
        return <Badge variant="success">DELIVERED</Badge>;
      case 'RTO_INITIATED':
      case 'RTO_DELIVERED':
        return <Badge variant="warning">RTO</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
              Bigship Logistics & Shipments
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
              {total} Shipments
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Carrier dispatch management: Blue Dart, Delhivery & surface logistics tracking and labels.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchShipments}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4 mr-1.5 text-slate-400" />
            Refresh Tracking
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          <div className="md:col-span-2 relative">
            <Input
              placeholder="Search by AWB tracking code, order #, or recipient..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9 bg-slate-50/70 border-slate-200 text-[#001244] placeholder:text-slate-400 focus:bg-white"
            />
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          <Select
            value={statusFilter}
            placeholder={null}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50/70 border-slate-200 text-[#001244] focus:bg-white"
          >
            <option value="">All Shipping Statuses</option>
            <option value="MANIFESTED">Manifested (Pending Pickup)</option>
            <option value="IN_TRANSIT">In Transit</option>
            <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
            <option value="DELIVERED">Delivered</option>
            <option value="RTO_INITIATED">RTO Initiated</option>
          </Select>
        </div>
      </div>

      {/* Shipments Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
              <tr>
                <th className="py-3 px-4">AWB Tracking Code</th>
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Carrier Partner</th>
                <th className="py-3 px-4">Destination</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Dispatched On</th>
                <th className="py-3 px-4 text-right">Documents & Sync</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-32" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-28" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 rounded-full" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-20" /></td>
                    <td className="py-4 px-4 text-right"><Skeleton className="h-6 w-24 ml-auto" /></td>
                  </tr>
                ))
              ) : shipments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <Truck className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-slate-700">No active carrier shipments found.</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Shipments are generated automatically when customer orders are marked ready to ship.
                    </p>
                  </td>
                </tr>
              ) : (
                shipments.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/70">
                    {/* AWB */}
                    <td className="py-3 px-4 font-mono font-bold text-[#001244]">
                      {s.awb || s.trackingNumber || 'Pending AWB'}
                    </td>

                    {/* Order # */}
                    <td className="py-3 px-4">
                      {s.order?.orderNo || s.orderNo ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/orders/${s.order?.orderNo || s.orderNo}`)}
                          className="font-mono text-xs text-indigo-700 hover:underline font-semibold"
                        >
                          {s.order?.orderNo || s.orderNo}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    {/* Carrier */}
                    <td className="py-3 px-4 font-semibold text-slate-700">
                      {s.courier || s.carrier || s.courierName || s.courierPartner || 'Manual Courier'}
                    </td>

                    {/* Destination */}
                    <td className="py-3 px-4">
                      <div className="space-y-0.5">
                        <span className="text-slate-800 font-medium block">
                          {s.destinationCity || s.shippingAddress?.city || s.order?.shippingAddress?.city || 'India'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono block">
                          PIN: {s.destinationPincode || s.shippingAddress?.postalCode || s.order?.shippingAddress?.pincode || s.order?.shippingAddress?.postalCode || '—'}
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4">
                      {renderStatusBadge(s.status || s.trackingStatus)}
                    </td>

                    {/* Date */}
                    <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">
                      {s.createdAt ? new Date(s.createdAt).toLocaleDateString('en-IN') : '—'}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Download Shipping Label"
                          onClick={() => handleDownloadLabel(s._id, s.awb)}
                          className="h-8 px-2 text-xs text-slate-600 hover:text-[#001244]"
                        >
                          <Download className="h-3.5 w-3.5 mr-1 text-slate-400" />
                          Label
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          title="Download Handover Manifest"
                          onClick={() => handleDownloadManifest(s._id)}
                          className="h-8 px-2 text-xs text-slate-600 hover:text-[#001244]"
                        >
                          <Download className="h-3.5 w-3.5 mr-1 text-slate-400" />
                          Manifest
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          title="Force Sync Tracking"
                          disabled={actionLoadingId === s._id}
                          onClick={() => handleForceSync(s._id)}
                          className="h-8 w-8 p-0 text-slate-400 hover:text-[#001244]"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${actionLoadingId === s._id ? 'animate-spin' : ''}`} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Showing{' '}
            <span className="font-semibold text-[#001244]">
              {shipments.length === 0 ? 0 : (page - 1) * limit + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-[#001244]">
              {Math.min(page * limit, total)}
            </span>{' '}
            of <span className="font-semibold text-[#001244]">{total}</span> shipments
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Prev
            </Button>

            <span className="font-mono text-xs text-slate-700 px-1 font-semibold">
              {page} / {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ShipmentListPage;
