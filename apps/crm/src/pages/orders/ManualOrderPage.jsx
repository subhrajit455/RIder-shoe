import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Input,
  Select,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { orderService } from '../../services/order.service';
import { productService } from '../../services/product.service';
import {
  ArrowLeft,
  PhoneCall,
  User,
  MapPin,
  ShoppingBag,
  CreditCard,
  Plus,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { PAYMENT_METHOD } from '@younora/shared-constants';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function ManualOrderPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  // Garment Catalog List for line item adding
  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [itemQty, setItemQty] = useState(1);

  // Customer Coordinates
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Shipping Address
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');

  // Line items in manual order
  const [orderItems, setOrderItems] = useState([]);

  // Payment & Notes
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHOD.COD);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load products list
  useEffect(() => {
    async function loadProducts() {
      try {
        const res = await productService.listProducts({ limit: 100 });
        setProducts(extractList(res));
      } catch {
        // silent
      }
    }
    loadProducts();
  }, []);

  // When selectedProductId changes, load product details
  useEffect(() => {
    if (!selectedProductId) {
      setSelectedProduct(null);
      setSelectedVariantId('');
      return;
    }

    async function loadProductDetails() {
      try {
        const res = await productService.getProduct(selectedProductId);
        const p = res?.data || res;
        setSelectedProduct(p);
        if (p.variants?.length > 0) {
          setSelectedVariantId(p.variants[0]._id);
        }
      } catch {
        // silent
      }
    }
    loadProductDetails();
  }, [selectedProductId]);

  const handleAddItem = () => {
    if (!selectedProduct || !selectedVariantId) {
      addToast({
        title: 'Validation Error',
        message: 'Please choose a garment and variant size.',
        type: 'warning',
      });
      return;
    }

    const variant = (selectedProduct.variants || []).find((v) => v._id === selectedVariantId);
    if (!variant) return;

    // Check if item already in order
    const existingIdx = orderItems.findIndex((i) => i.variantId === selectedVariantId);
    if (existingIdx >= 0) {
      const updated = [...orderItems];
      updated[existingIdx].qty += itemQty;
      setOrderItems(updated);
    } else {
      setOrderItems([
        ...orderItems,
        {
          variantId: variant._id,
          productName: selectedProduct.name,
          sku: variant.sku,
          size: variant.size,
          colorName: variant.colorName || 'Default',
          unitPrice: variant.sellingPrice || variant.mrp || 0,
          qty: itemQty,
        },
      ]);
    }

    setItemQty(1);
    addToast({
      title: 'Item Added',
      message: `Added ${selectedProduct.name} (Size ${variant.size}) to order.`,
      type: 'info',
    });
  };

  const handleRemoveItem = (idx) => {
    setOrderItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const subtotalPaise = orderItems.reduce((acc, item) => acc + item.unitPrice * item.qty, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!fullName.trim() || !phone.trim()) {
      addToast({
        title: 'Missing Customer Info',
        message: 'Customer full name and mobile phone are required.',
        type: 'warning',
      });
      return;
    }

    if (!addressLine1.trim() || !city.trim() || !postalCode.trim()) {
      addToast({
        title: 'Incomplete Address',
        message: 'Address line 1, city, and pincode are required.',
        type: 'warning',
      });
      return;
    }

    if (orderItems.length === 0) {
      addToast({
        title: 'No Line Items',
        message: 'Please add at least one couture garment to the order.',
        type: 'warning',
      });
      return;
    }

    const payload = {
      customer: {
        name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
      },
      shippingAddress: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        addressLine1: addressLine1.trim(),
        addressLine2: addressLine2.trim() || undefined,
        city: city.trim(),
        state: stateName.trim() || 'Uttar Pradesh',
        postalCode: postalCode.trim(),
        country: 'India',
      },
      items: orderItems.map((i) => ({
        variantId: i.variantId,
        qty: i.qty,
      })),
      paymentMethod,
      notes: notes.trim() || 'Manual phone booking by CRM staff',
    };

    setIsSubmitting(true);
    try {
      const res = await orderService.createManualOrder(payload);
      const newOrder = res?.data || res;
      addToast({
        title: 'Manual Order Created',
        message: `Order ${newOrder.orderNo || ''} has been placed successfully.`,
        type: 'success',
      });
      navigate(`/orders/${newOrder.orderNo || ''}`);
    } catch (err) {
      addToast({
        title: 'Order Creation Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-16">
      {/* Top Banner */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/orders')}
            className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div>
            <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
              Create Manual Phone Order
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Assisted telephone and VIP client direct bookings with instant FIFO stock reservations.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Customer Details */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <User className="h-4 w-4 text-[#D4AF37]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#001244]">
              1. Customer Identity & Coordinates
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Full Name *
              </label>
              <Input
                placeholder="e.g. Radhika Sharma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Mobile Phone *
              </label>
              <Input
                placeholder="e.g. 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="bg-slate-50 border-slate-200 font-mono text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Email Address
              </label>
              <Input
                type="email"
                placeholder="e.g. radhika@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Step 2: Shipping Address */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <MapPin className="h-4 w-4 text-[#D4AF37]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#001244]">
              2. Delivery Address
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Address Line 1 *
              </label>
              <Input
                placeholder="Flat / House / Suite, Street address"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Address Line 2
              </label>
              <Input
                placeholder="Apartment, Landmark, Colony"
                value={addressLine2}
                onChange={(e) => setAddressLine2(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                City *
              </label>
              <Input
                placeholder="e.g. Mumbai, New Delhi"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                State *
              </label>
              <Input
                placeholder="e.g. Maharashtra"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Postal Pincode *
              </label>
              <Input
                placeholder="e.g. 400001"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="bg-slate-50 border-slate-200 font-mono text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Step 3: Add Line Items */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ShoppingBag className="h-4 w-4 text-[#D4AF37]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#001244]">
              3. Garment Selection & Line Items
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Select Garment
              </label>
              <Select
                value={selectedProductId}
                placeholder={null}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full bg-slate-50 border-slate-200 text-slate-800 text-xs"
              >
                <option value="">Choose Garment...</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Variant Size / Color
              </label>
              <Select
                value={selectedVariantId}
                placeholder={null}
                disabled={!selectedProduct}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                className="w-full bg-slate-50 border-slate-200 text-slate-800 text-xs font-mono"
              >
                <option value="">Select Variant...</option>
                {(selectedProduct?.variants || []).map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.size} ({v.colorName || 'Default'}) &bull; Stock: {v.stock || 0}
                  </option>
                ))}
              </Select>
            </div>

            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Qty
              </label>
              <Input
                type="number"
                min="1"
                value={itemQty}
                onChange={(e) => setItemQty(parseInt(e.target.value, 10) || 1)}
                className="bg-slate-50 border-slate-200 text-center font-mono font-bold"
              />
            </div>

            <div className="sm:col-span-2">
              <Button
                type="button"
                onClick={handleAddItem}
                className="w-full bg-[#001244] text-white hover:bg-[#001c66] text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add Item
              </Button>
            </div>
          </div>

          {/* Added Line Items Table */}
          {orderItems.length > 0 ? (
            <div className="mt-4 border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase font-semibold text-[#001244]">
                  <tr>
                    <th className="py-2.5 px-3">Garment</th>
                    <th className="py-2.5 px-3">SKU & Size</th>
                    <th className="py-2.5 px-3">Unit Price (₹)</th>
                    <th className="py-2.5 px-3">Qty</th>
                    <th className="py-2.5 px-3">Line Total</th>
                    <th className="py-2.5 px-3 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orderItems.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 font-serif font-bold text-slate-800">
                        {item.productName}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {item.sku} &bull; {item.size} ({item.colorName})
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {formatPaise(item.unitPrice)}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold">
                        {item.qty}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#001244]">
                        {formatPaise(item.unitPrice * item.qty)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic py-4 text-center">
              No line items added yet. Select garments and click "Add Item".
            </p>
          )}
        </div>

        {/* Step 4: Payment Mode & Notes */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <CreditCard className="h-4 w-4 text-[#D4AF37]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#001244]">
              4. Payment Method & Instructions
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Payment Collection Mode *
              </label>
              <Select
                value={paymentMethod}
                placeholder={null}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full bg-slate-50 border-slate-200 text-slate-800"
              >
                <option value={PAYMENT_METHOD.COD}>Cash on Delivery (COD)</option>
                <option value={PAYMENT_METHOD.ONLINE}>Direct UPI / Bank Transfer / Prepaid</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Order Notes & Tailoring Instructions
              </label>
              <Input
                placeholder="Special hem adjustment requested, gift packaging..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Summary & Submit */}
        <div className="p-5 rounded-xl bg-gradient-to-br from-[#001244] to-[#001d5c] text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[10px] text-[#D4AF37] uppercase tracking-wider font-semibold block">
              Order Financial Total
            </span>
            <div className="flex items-center gap-3 text-xs font-mono">
              <span>Items: <strong className="text-white text-sm">{orderItems.length}</strong></span>
              <span>Subtotal: <strong className="text-[#E5C05B] text-lg font-bold">{formatPaise(subtotalPaise)}</strong></span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/orders')}
              className="bg-transparent border-white/20 text-white hover:bg-white/10"
            >
              Cancel
            </Button>

            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || orderItems.length === 0}
              className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-bold hover:brightness-105 shadow-sm"
            >
              {isSubmitting ? 'Confirming Order...' : 'Confirm Phone Order'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default ManualOrderPage;

