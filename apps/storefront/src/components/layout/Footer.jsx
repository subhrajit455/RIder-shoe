import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Sparkles, Send, CheckCircle2, Phone, Mail, MapPin } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { Button, Input, useToast } from '@younora/shared-ui';

export function Footer() {
  const { openBatchModal } = useCart();
  const { addToast } = useToast();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);

  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    if (newsletterEmail.trim()) {
      setIsSubscribed(true);
      addToast({
        title: 'Welcome to the Atelier',
        description: 'You have been enrolled in Younora private seasonal previews.',
        variant: 'success',
      });
      setNewsletterEmail('');
    }
  };

  return (
    <footer className="bg-[#020B24] text-white border-t border-[#D4AF37]/30">
      {/* Heritage & Values Ribbon */}
      <div className="border-b border-white/10 bg-[#001244]/60 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-6 text-center md:text-left">
          <div className="flex flex-col md:flex-row items-center md:items-start gap-3">
            <div className="p-2.5 rounded-full bg-white/5 border border-[#D4AF37]/40 text-[#D4AF37]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-serif font-bold text-sm tracking-wide text-[#FAF7F2]">
                100% Certified Silks
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Hand-spun mulberry, tussar, and raw artisanal silks.
              </p>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-center md:items-start gap-3">
            <div className="p-2.5 rounded-full bg-white/5 border border-[#D4AF37]/40 text-[#D4AF37]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-serif font-bold text-sm tracking-wide text-[#FAF7F2]">
                FIFO Batch Lineage
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Every piece tracked to its verified weaver workshop.
              </p>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-center md:items-start gap-3">
            <div className="p-2.5 rounded-full bg-white/5 border border-[#D4AF37]/40 text-[#D4AF37]">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-serif font-bold text-sm tracking-wide text-[#FAF7F2]">
                Insured Dispatch
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Complimentary tamper-proof delivery above ₹5,000.
              </p>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-center md:items-start gap-3">
            <div className="p-2.5 rounded-full bg-white/5 border border-[#D4AF37]/40 text-[#D4AF37]">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-serif font-bold text-sm tracking-wide text-[#FAF7F2]">
                Bridal Concierge
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Personalized sizing & bespoke couture consultations.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links & Newsletter */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 md:grid-cols-5 gap-10">
        {/* Brand Column */}
        <div className="md:col-span-2 space-y-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Younora Logo"
              className="h-10 w-10 object-contain rounded-full shadow-md ring-1 ring-[#D4AF37]/60"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
            <div>
              <span className="font-serif font-bold text-xl tracking-[0.2em] text-white block leading-none">
                YOUNORA
              </span>
              <span className="text-[9px] uppercase tracking-[0.2em] text-[#D4AF37] font-semibold block mt-1">
                Luxury Indian Haute Couture
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed max-w-sm">
            Younora represents the pinnacle of handcrafted Indian ethnic fashion. From regal Banarasi weaves and heritage Zardozi bridal trousseaus to contemporary luxury silhouettes, every ensemble celebrates authentic craftsmanship.
          </p>

          <div className="pt-2 text-xs text-slate-400 space-y-1 font-mono text-[11px]">
            <p className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Atelier flagship: Mehrauli Couture District, New Delhi 110030</span>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>concierge@younora.com</span>
            </p>
          </div>
        </div>

        {/* Collections */}
        <div className="space-y-3">
          <h4 className="font-serif font-bold text-xs uppercase tracking-widest text-[#D4AF37]">
            Haute Collections
          </h4>
          <ul className="space-y-2 text-xs text-slate-300">
            <li><Link to="/products?category=anarkali-suits" className="hover:text-white transition-colors">Royal Anarkali Suits</Link></li>
            <li><Link to="/products?category=bridal-lehengas" className="hover:text-white transition-colors">Bridal Heritage Lehengas</Link></li>
            <li><Link to="/products?category=banarasi-sarees" className="hover:text-white transition-colors">Artisanal Banarasi Sarees</Link></li>
            <li><Link to="/products?category=royal-sherwanis" className="hover:text-white transition-colors">Regal Men's Sherwanis</Link></li>
            <li><Link to="/products?category=silk-kurta-sets" className="hover:text-white transition-colors">Pure Raw Silk Kurta Sets</Link></li>
            <li><Link to="/products" className="hover:text-white transition-colors">View All Silhouettes</Link></li>
          </ul>
        </div>

        {/* Concierge & Policies */}
        <div className="space-y-3">
          <h4 className="font-serif font-bold text-xs uppercase tracking-widest text-[#D4AF37]">
            Client Care
          </h4>
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              <button
                type="button"
                onClick={openBatchModal}
                className="hover:text-white transition-colors text-left font-semibold text-[#FFE7A8]"
              >
                Verify Garment Batch Lineage
              </button>
            </li>
            <li><Link to="/pages/about-us" className="hover:text-white transition-colors">Atelier Heritage & Craft</Link></li>
            <li><Link to="/pages/shipping-returns" className="hover:text-white transition-colors">Insured Shipping & Policies</Link></li>
            <li><Link to="/returns" className="hover:text-[#FFE7A8] transition-colors font-medium">Concierge Returns & Exchanges Desk</Link></li>
            <li><Link to="/pages/care-guide" className="hover:text-white transition-colors">Fabric Care & Muslin Storage</Link></li>
            <li><Link to="/pages/privacy-policy" className="hover:text-white transition-colors">Privacy & Data Governance</Link></li>
            <li><Link to="/pages/terms" className="hover:text-white transition-colors">Terms of Haute Couture Sale</Link></li>
          </ul>
        </div>

        {/* Newsletter Subscription */}
        <div className="space-y-3">
          <h4 className="font-serif font-bold text-xs uppercase tracking-widest text-[#D4AF37]">
            Private Previews
          </h4>
          <p className="text-xs text-slate-300 leading-relaxed">
            Receive private invitations to seasonal trunk shows and limited artisanal batch drops.
          </p>

          <form onSubmit={handleNewsletterSubmit} className="space-y-2">
            <div className="relative">
              <Input
                type="email"
                placeholder="Enter your email address..."
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                required
                className="bg-white/10 border-white/20 text-white placeholder:text-slate-400 text-xs pr-9 h-9 w-full"
              />
              <button
                type="submit"
                className="absolute right-1 top-1 p-1.5 text-[#D4AF37] hover:text-white"
                aria-label="Subscribe"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
            {isSubscribed && (
              <span className="text-[11px] text-emerald-400 block">
                ✓ Enrolled in private previews
              </span>
            )}
          </form>

          <div className="pt-2 text-[10px] text-slate-400 leading-normal">
            By enrolling, you accept our bespoke client terms and confidential communications.
          </div>
        </div>
      </div>

      {/* Bottom Bar & Statutory GST Notice */}
      <div className="border-t border-white/10 bg-[#00091A] py-6 px-4 sm:px-6 lg:px-8 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
          <div className="space-y-1">
            <p className="font-mono text-[11px] text-slate-300">
              GSTIN: 07AAAAA0000A1Z5 &bull; State Code: 07 (Delhi) &bull; CIN: U18101DL2026PTC109823
            </p>
            <p className="text-[10px] text-slate-500">
              YOUNORA LUXURY ATELIER PVT. LTD. &bull; All Rights Reserved &bull; Authentic Indian Haute Couture
            </p>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-slate-400 font-serif">
            <Link to="/pages/terms" className="hover:text-white transition-colors">Terms of Sale</Link>
            <span>&bull;</span>
            <Link to="/pages/privacy-policy" className="hover:text-white transition-colors">Privacy</Link>
            <span>&bull;</span>
            <Link to="/batches" className="hover:text-white transition-colors">Batch Registry</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

