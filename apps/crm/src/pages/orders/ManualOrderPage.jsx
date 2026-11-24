import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Input,
  Select,
  Modal,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { orderService } from '../../services/order.service';
import { productService } from '../../services/product.service';
import { customerService } from '../../services/customer.service';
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
  Search,
  Copy,
  Check,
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
  const [isSearchingCustomer, setIsSearchingCustomer] = useState(false);
  const [customerFound, setCustomerFound] = useState(false);
  const [matchedCustomer, setMatchedCustomer] = useState(null);

  // Modal for "+ Add Customer"
  const [isAddCustomerModalOpen, setIsAddCustomerModalOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustCity, setNewCustCity] = useState('New Delhi');
  const [newCustState, setNewCustState] = useState('Delhi');
  const [newCustPincode, setNewCustPincode] = useState('110030');
  const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);
  const [createdResult, setCreatedResult] = useState(null);
  const [copiedPass, setCopiedPass] = useState(false);

  // Shipping Address
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');

  // Line items in manual order
  const [orderItems, setOrderItems] = useState([]);

  // Payment & Notes
  const [paymentMode, setPaymentMode] = useState('COD'); // CASH | UPI | BANK | COD
  const [paidAmountRupees, setPaidAmountRupees] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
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
  const paidPaise = Math.round(Number(paidAmountRupees || 0) * 100);
  const duePaise = Math.max(0, subtotalPaise - paidPaise);

  const handleLookupCustomer = async (searchPhone) => {
    const cleanDigits = (searchPhone || phone).replace(/\D/g, '');
    if (cleanDigits.length < 10) return;

    setIsSearchingCustomer(true);
    try {
      const res = await customerService.listCustomers({ search: cleanDigits });
      const list = extractList(res);
      if (list.length > 0) {
        const found = list[0];
        setMatchedCustomer(found);
        setCustomerFound(true);
        setFullName(found.name || '');
        setEmail(found.email || '');
        setPhone(found.phone || cleanDigits);

        // Try to load customer details to get default address
        try {
          const detailRes = await customerService.getCustomer(found._id);
          const fullCust = detailRes?.data || detailRes;
          const defaultAddr = fullCust.addresses?.find((a) => a.isDefault) || fullCust.addresses?.[0];
          if (defaultAddr) {
            setAddressLine1(defaultAddr.line1 || '');
            setAddressLine2(defaultAddr.line2 || '');
            setCity(defaultAddr.city || '');
            setStateName(defaultAddr.state || 'Delhi');
            setPostalCode(defaultAddr.pincode || '');
          }
        } catch {
          // silent address prefill
        }

        addToast({
          title: 'Customer Found',
          message: `Linked profile for ${found.name}.`,
          type: 'success',
        });
      } else {
        setCustomerFound(false);
        setMatchedCustomer(null);
      }
    } catch {
      setCustomerFound(false);
    } finally {
      setIsSearchingCustomer(false);
    }
  };

  const handleCreateCustomerFromModal = async (e) => {
    e.preventDefault();
    if (!newCustName.trim()) {
      addToast({ title: 'Validation Error', message: 'Name is required', type: 'warning' });
      return;
    }
    const cleanP = newCustPhone.replace(/\D/g, '');
    if (cleanP.length !== 10) {
      addToast({ title: 'Validation Error', message: 'Valid 10-digit mobile number required', type: 'warning' });
      return;
    }

    setIsCreatingCustomer(true);
    try {
      const res = await customerService.createCustomer({
        name: newCustName.trim(),
        phone: cleanP,
        email: newCustEmail.trim() || undefined,
        addresses: newCustAddress.trim()
          ? [
            {
              line1: newCustAddress.trim(),
              city: newCustCity.trim() || 'New Delhi',
              state: newCustState.trim() || 'Delhi',
              pincode: newCustPincode.trim() || '110030',
            },
          ]
          : [],
      });
      const data = res?.data || res;
      setCreatedResult(data);

      // Autofill main manual order form
      setFullName(newCustName.trim());
      setPhone(cleanP);
      setEmail(newCustEmail.trim());
      setAddressLine1(newCustAddress.trim());
      setCity(newCustCity.trim());
      setStateName(newCustState.trim());
      setPostalCode(newCustPincode.trim());
      setCustomerFound(true);
      setMatchedCustomer(data.customer);

      addToast({
        title: 'Customer Created',
        message: 'New customer account created and linked.',
        type: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Registration Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsCreatingCustomer(false);
    }
  };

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

    const pMethod = paymentMode === 'COD' ? PAYMENT_METHOD.COD : PAYMENT_METHOD.ONLINE;

    const payload = {
      customer: matchedCustomer?._id || undefined,
      guest: {
        name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
      },
      shippingAddress: {
        name: fullName.trim(),
        fullName: fullName.trim(),
        phone: phone.trim(),
        line1: addressLine1.trim(),
        addressLine1: addressLine1.trim(),
        line2: addressLine2.trim() || '',
        addressLine2: addressLine2.trim() || '',
        city: city.trim(),
        state: stateName.trim() || 'Delhi',
        stateCode: '07',
        pincode: postalCode.trim(),
        postalCode: postalCode.trim(),
        country: 'IN',
      },
      billingAddress: {
        name: fullName.trim(),
        phone: phone.trim(),
        line1: addressLine1.trim(),
        line2: addressLine2.trim() || '',
        city: city.trim(),
        state: stateName.trim() || 'Delhi',
        stateCode: '07',
        pincode: postalCode.trim(),
        country: 'IN',
      },
      items: orderItems.map((i) => ({
        variantId: i.variantId,
        qty: i.qty,
      })),
      paymentMethod: pMethod,
      paidAmount: paidPaise,
      paymentMode,
      paymentRef: paymentReference.trim(),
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
            <h1 className="text-2xl   font-bold text-[#001244] tracking-wide">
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
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#D4AF37]" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#001244]">
                1. Customer Identity & Lookup
              </h2>
            </div>
            <Button
              type="button"
              size="xs"
              onClick={() => {
                setCreatedResult(null);
                setNewCustName('');
                setNewCustPhone(phone.replace(/\D/g, ''));
                setNewCustEmail('');
                setNewCustAddress('');
                setIsAddCustomerModalOpen(true);
              }}
              className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold text-xs h-7 px-2.5 shadow-2xs hover:brightness-105"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add Customer
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Mobile Phone *
              </label>
              <div className="flex gap-1.5">
                <Input
                  placeholder="e.g. 9876543210"
                  value={phone}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPhone(val);
                    if (val.replace(/\D/g, '').length === 10) {
                      handleLookupCustomer(val);
                    }
                  }}
                  className="bg-slate-50 border-slate-200 font-mono text-slate-800"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleLookupCustomer(phone)}
                  disabled={isSearchingCustomer || phone.replace(/\D/g, '').length < 10}
                  className="px-2.5"
                  title="Search registered customer"
                >
                  <Search className="h-3.5 w-3.5" />
                </Button>
              </div>
              {customerFound ? (
                <span className="text-[10px] text-emerald-700 font-semibold block mt-1">
                  ✓ Profile Linked ({matchedCustomer?.name})
                </span>
              ) : null}
            </div>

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
                      <td className="py-2.5 px-3   font-bold text-slate-800">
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
              4. Payment Method & Balance Details
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Payment Mode *
              </label>
              <Select
                value={paymentMode}
                placeholder={null}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full bg-slate-50 border-slate-200 text-slate-800"
              >
                <option value="COD">Cash on Delivery (COD)</option>
                <option value="CASH">Cash (In-Person / Counter)</option>
                <option value="UPI">Direct UPI Transfer</option>
                <option value="BANK">NEFT / RTGS Bank Transfer</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Amount Paid Now (₹)
              </label>
              <Input
                type="number"
                min="0"
                step="any"
                placeholder="0.00"
                value={paidAmountRupees}
                onChange={(e) => setPaidAmountRupees(e.target.value)}
                className="bg-slate-50 border-slate-200 font-mono text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Payment Ref / UTR
              </label>
              <Input
                placeholder="e.g. UPI-12345678 or Cash"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>

            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex flex-col justify-center">
              <span className="text-[10px] uppercase font-semibold text-slate-500">Remaining Balance Due</span>
              <span className={`text-base font-bold font-mono ${duePaise > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                {formatPaise(duePaise)}
              </span>
            </div>

            <div className="sm:col-span-2 md:col-span-4">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Order Notes & Tailoring Instructions
              </label>
              <Input
                placeholder="Special hem adjustment requested, gift packaging, preferred delivery slot..."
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
            <div className="flex items-center gap-4 text-xs font-mono">
              <span>Items: <strong className="text-white text-sm">{orderItems.length}</strong></span>
              <span>Subtotal: <strong className="text-[#E5C05B] text-lg font-bold">{formatPaise(subtotalPaise)}</strong></span>
              <span>Paid: <strong className="text-emerald-400">{formatPaise(paidPaise)}</strong></span>
              <span>Due: <strong className="text-amber-300">{formatPaise(duePaise)}</strong></span>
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

      {/* Add Customer Modal */}
      {isAddCustomerModalOpen && (
        <Modal
          isOpen={isAddCustomerModalOpen}
          onClose={() => {
            setIsAddCustomerModalOpen(false);
            setCreatedResult(null);
          }}
          title={createdResult ? 'Customer Registered Successfully' : 'Register New Customer'}
          size="md"
        >
          {createdResult ? (
            <div className="space-y-4 py-2">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg space-y-3">
                <span className="text-xs text-emerald-800 font-semibold block">
                  Customer account created with temporary credentials:
                </span>
                <div className="text-xs space-y-1 font-mono text-slate-700 bg-white p-3 rounded border border-emerald-200">
                  <div>Name: <strong>{createdResult.customer?.name}</strong></div>
                  <div>Phone: <strong>{createdResult.customer?.phone}</strong></div>
                  {createdResult.customer?.email ? <div>Email: <strong>{createdResult.customer?.email}</strong></div> : null}
                </div>
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase">Temporary Password</span>
                  <div className="flex items-center justify-between p-2.5 bg-white border border-emerald-300 rounded font-mono text-base font-bold text-[#001244]">
                    <span>{createdResult.temporaryPassword}</span>
                    <Button
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(createdResult.temporaryPassword);
                        setCopiedPass(true);
                        setTimeout(() => setCopiedPass(false), 2000);
                      }}
                      className="bg-[#001244] text-white"
                    >
                      {copiedPass ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                      {copiedPass ? 'Copied!' : 'Copy'}
                    </Button>
                  </div>
                </div>
                <p className="text-[11px] text-emerald-700 leading-relaxed">
                  Provide this password to the patron. They will be required to change their password when logging into the storefront portal.
                </p>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  onClick={() => {
                    setIsAddCustomerModalOpen(false);
                    setCreatedResult(null);
                  }}
                  className="bg-[#001244] text-white"
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateCustomerFromModal} className="space-y-3.5 py-2 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                  Full Name *
                </label>
                <Input
                  required
                  placeholder="e.g. Radhika Sharma"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                    Phone Number (10 digits) *
                  </label>
                  <Input
                    required
                    placeholder="9876543210"
                    value={newCustPhone}
                    onChange={(e) => setNewCustPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                    Email Address (Optional)
                  </label>
                  <Input
                    type="email"
                    placeholder="patron@example.com"
                    value={newCustEmail}
                    onChange={(e) => setNewCustEmail(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                  Street Address
                </label>
                <Input
                  placeholder="e.g. 42 Regal Villa, Defence Colony"
                  value={newCustAddress}
                  onChange={(e) => setNewCustAddress(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                    City
                  </label>
                  <Input
                    value={newCustCity}
                    onChange={(e) => setNewCustCity(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                    State
                  </label>
                  <Input
                    value={newCustState}
                    onChange={(e) => setNewCustState(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                    Pincode
                  </label>
                  <Input
                    value={newCustPincode}
                    onChange={(e) => setNewCustPincode(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddCustomerModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isCreatingCustomer}
                  className="bg-[#001244] text-white"
                >
                  {isCreatingCustomer ? 'Creating...' : 'Register Customer'}
                </Button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}

export default ManualOrderPage;

