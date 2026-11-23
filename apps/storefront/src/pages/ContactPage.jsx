import React, { useState } from 'react';
import { Mail, Phone, MapPin, Clock, MessageSquare, Send, CheckCircle2, Loader2 } from 'lucide-react';
import { Button, Input, useToast } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';
import { storefrontService } from '../services/storefront.service';

export function ContactPage() {
  const { addToast } = useToast();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRefId, setSubmittedRefId] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();

    const name = formData.name?.trim();
    const email = formData.email?.trim();
    const message = formData.message?.trim();
    const phone = formData.phone?.trim();
    const subject = formData.subject?.trim() || 'General Couture Enquiry';

    if (!name || !email || !message) {
      addToast({
        title: 'Missing Required Fields',
        description: 'Please provide your full name, valid email address, and message.',
        variant: 'destructive',
      });
      return;
    }

    if (message.length < 5) {
      addToast({
        title: 'Message Too Short',
        description: 'Please provide at least 5 characters in your enquiry message.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await storefrontService.submitEnquiry({
        name,
        email,
        phone: phone || undefined,
        subject,
        message,
      });

      const refId = res?.data?.id
        ? `#YN-${String(res.data.id).slice(-6).toUpperCase()}`
        : `#YN-${Math.floor(100000 + Math.random() * 900000)}`;

      setSubmittedRefId(refId);
      setIsSubmitted(true);
      addToast({
        title: 'Enquiry Dispatched to Concierge',
        description: 'Thank you. Our bridal and couture concierge will contact you within 24 hours.',
        variant: 'success',
      });
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      addToast({
        title: 'Unable to Send Enquiry',
        description:
          err?.response?.data?.message ||
          err?.message ||
          'Could not dispatch your message. Please reach us at support@younora.com',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-10 md:py-16 text-[#2B231F]">
      <Seo
        title="Contact Us & Atelier Concierge"
        description="Connect with Younora Luxury Haute Couture client care, bridal concierge, and flagship atelier."
        canonicalUrl="/contact"
        breadcrumbs={[{ name: 'Home', url: '/' }, { name: 'Contact Us', url: '/contact' }]}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-[11px] font-bold tracking-[0.25em] uppercase text-[#D9A441] block mb-2">
            Client Concierge
          </span>
          <h1 className="  text-3xl md:text-4xl text-[#1A1816] font-normal mb-3">
            Contact Younora Atelier
          </h1>
          <p className="text-sm text-stone-600 leading-relaxed">
            Whether inquiring about bespoke bridal fittings, handloom provenance, or private previews, our concierge is at your service.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Contact Details Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 md:p-8 rounded-xl border border-stone-200/80 shadow-sm space-y-6">
              <h2 className="  text-lg font-semibold text-[#1A1816] pb-3 border-b border-stone-100">
                Atelier Headquarters
              </h2>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#FAF7F2] border border-stone-200 flex items-center justify-center shrink-0 text-[#C85A32]">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                    Flagship Atelier
                  </h3>
                  <p className="text-sm font-medium text-stone-800 leading-relaxed">
                    Younora Haute Couture<br />
                    Mehrauli Heritage Couture District<br />
                    New Delhi, 110030, India
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#FAF7F2] border border-stone-200 flex items-center justify-center shrink-0 text-[#C85A32]">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                    Email Inquiries
                  </h3>
                  <a
                    href="mailto:support@younora.com"
                    className="text-sm font-medium text-[#C85A32] hover:underline block"
                  >
                    support@younora.com
                  </a>
                  <a
                    href="mailto:concierge@younora.com"
                    className="text-xs text-stone-500 hover:underline block mt-0.5"
                  >
                    concierge@younora.com (Bespoke Orders)
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#FAF7F2] border border-stone-200 flex items-center justify-center shrink-0 text-[#C85A32]">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                    Phone & WhatsApp Care
                  </h3>
                  <a
                    href="tel:+919123456789"
                    className="text-sm font-medium text-stone-800 hover:text-[#C85A32]"
                  >
                    +91 91234 56789
                  </a>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Monday to Saturday, 10:00 AM – 7:00 PM IST
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#FAF7F2] border border-stone-200 flex items-center justify-center shrink-0 text-[#C85A32]">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                    Bridal Consultations
                  </h3>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Private bespoke showroom viewings available by appointment only.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Form Column */}
          <div className="lg:col-span-7">
            <div className="bg-white p-6 md:p-8 rounded-xl border border-stone-200/80 shadow-sm">
              <div className="flex items-center gap-2 mb-6">
                <MessageSquare className="w-5 h-5 text-[#C85A32]" />
                <h2 className="  text-lg font-semibold text-[#1A1816]">
                  Send a Message to the Concierge
                </h2>
              </div>

              {isSubmitted ? (
                <div className="p-8 text-center bg-stone-50 rounded-lg border border-stone-200 space-y-3">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                  <h3 className="  text-xl font-medium text-[#1A1816]">
                    Thank you for reaching out
                  </h3>
                  <p className="text-sm text-stone-600 max-w-md mx-auto">
                    Your inquiry has been successfully registered with reference ID{' '}
                    <span className="font-mono font-bold text-stone-900">{submittedRefId}</span>. A senior atelier concierge specialist will contact you within 24 hours.
                  </p>
                  <Button
                    onClick={() => setIsSubmitted(false)}
                    variant="outline"
                    className="mt-4 text-xs"
                  >
                    Send Another Message
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">
                        Your Full Name *
                      </label>
                      <Input
                        type="text"
                        required
                        placeholder="e.g. Ananya Sen"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">
                        Email Address *
                      </label>
                      <Input
                        type="email"
                        required
                        placeholder="e.g. ananya@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">
                        Phone Number
                      </label>
                      <Input
                        type="tel"
                        placeholder="e.g. +91 98765 43210"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">
                        Inquiry Subject *
                      </label>
                      <Input
                        type="text"
                        required
                        placeholder="e.g. Bridal Trousseau Fitting"
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">
                      Message *
                    </label>
                    <textarea
                      rows={5}
                      required
                      placeholder="Please share details about your inquiry, event dates, or sizing questions..."
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      className="w-full text-xs p-3 rounded-md border border-stone-300 focus:outline-none focus:ring-1 focus:ring-[#C85A32] bg-white text-stone-800"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full sm:w-auto px-6 py-2.5 bg-[#C85A32] hover:bg-[#b04b25] text-white font-medium text-xs rounded-md shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{isSubmitting ? 'Sending...' : 'Send Inquiry'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
