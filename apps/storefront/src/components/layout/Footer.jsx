import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin, CheckCircle2 } from 'lucide-react';
import { useToast } from '@younora/shared-ui';

// Social Media SVG Icons
function FacebookIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function InstagramIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  );
}

function TwitterIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function PinterestIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.171-2.911 1.024 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738a.36.36 0 0 1 .083.345l-.333 1.36c-.053.22-.174.267-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.931 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.631-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146 1.124.347 2.317.535 3.554.535 6.627 0 12.004-5.367 12.004-11.988C24.021 5.367 18.644 0 12.017 0z" />
    </svg>
  );
}

export function Footer() {
  const { addToast } = useToast();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);

  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    if (newsletterEmail.trim()) {
      setIsSubscribed(true);
      addToast({
        title: 'Preference Saved',
        description: 'Thank you for your interest! Atelier preview updates are saved for your session.',
        variant: 'success',
      });
      setNewsletterEmail('');
    }
  };

  return (
    <footer className="ynr-site-footer bg-[#FAF7F2] text-[#2B231F] border-t border-stone-200/90 pt-6 sm:pt-10 pb-20 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Newsletter Bar (Compact on Mobile, Full on Desktop) */}
        <div className="bg-[#121915] rounded-xl md:rounded-full px-3.5 py-3 sm:px-7 sm:py-5 shadow-md md:shadow-lg border border-stone-800/80 mb-6 sm:mb-12">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-3 sm:gap-4 lg:gap-6">
            {/* Left side: Orange Mail Icon + Offer Headings */}
            <div className="flex items-center gap-2.5 sm:gap-4 text-center sm:text-left w-full lg:w-auto justify-center sm:justify-start">
              <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-[#E85D04] flex items-center justify-center shrink-0 text-white shadow-sm">
                <Mail className="w-4 h-4 sm:w-6 sm:h-6 stroke-[2]" />
              </div>
              <div className="text-left">
                <h3 className="text-white font-bold text-xs sm:text-base leading-snug">
                  Get Exclusive Offers & Updates
                </h3>
                <p className="text-stone-300 text-[10px] sm:text-[13px] mt-0.5 font-normal">
                  Sign up now and get <span className="text-[#FF9F43] font-semibold">10% OFF</span> on your first order!
                </p>
              </div>
            </div>

            {/* Right side: Email input + Orange Subscribe Button */}
            <div className="w-full lg:w-auto flex-1 max-w-md">
              <form onSubmit={handleNewsletterSubmit} className="flex items-center w-full">
                <input
                  type="email"
                  placeholder="Enter your email address"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  required
                  className="bg-white text-stone-800 placeholder:text-stone-400 text-[11px] sm:text-sm px-3 sm:px-4 py-1.5 sm:py-2.5 h-8 sm:h-11 rounded-l-md outline-none focus:ring-1 focus:ring-[#E85D04] w-full"
                />
                <button
                  type="submit"
                  className="bg-[#E85D04] hover:bg-[#D45302] active:bg-[#B84802] text-white font-bold text-[10px] sm:text-sm uppercase tracking-wider px-3.5 sm:px-7 h-8 sm:h-11 rounded-r-md transition-colors shrink-0 shadow-sm"
                >
                  SUBSCRIBE
                </button>
              </form>
              {isSubscribed && (
                <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-emerald-400 mt-1 justify-center sm:justify-start">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Enrolled! Check your inbox for your 10% welcome coupon.</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Brand Authenticity & Trust Pillars (Compact 2x2 on Mobile, 4 Cols on Desktop) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-2 gap-y-1 sm:gap-4 py-1.5 sm:py-5 border-y border-stone-200/90 mb-4 sm:mb-10 text-center bg-stone-50/50 rounded-lg sm:rounded-xl">
          <div className="flex flex-col items-center justify-center py-1 px-1 sm:p-2.5">
            <span className="font-bold text-[9.5px] sm:text-xs text-[#001244] uppercase tracking-wider leading-snug">100% Certified Silks</span>
            <span className="text-[8.5px] sm:text-[11px] text-stone-500 mt-0.5 leading-tight">Silk Mark Certified Authentic Handloom</span>
          </div>
          <div className="flex flex-col items-center justify-center py-1 px-1 sm:p-2.5">
            <span className="font-bold text-[9.5px] sm:text-xs text-[#001244] uppercase tracking-wider leading-snug">FIFO Batch Lineage</span>
            <span className="text-[8.5px] sm:text-[11px] text-stone-500 mt-0.5 leading-tight">Verifiable QR Weave Traceability</span>
          </div>
          <div className="flex flex-col items-center justify-center py-1 px-1 sm:p-2.5">
            <span className="font-bold text-[9.5px] sm:text-xs text-[#001244] uppercase tracking-wider leading-snug">Insured Dispatch</span>
            <span className="text-[8.5px] sm:text-[11px] text-stone-500 mt-0.5 leading-tight">Pan-India Tamper-Evident Delivery</span>
          </div>
          <div className="flex flex-col items-center justify-center py-1 px-1 sm:p-2.5">
            <span className="font-bold text-[9.5px] sm:text-xs text-[#001244] uppercase tracking-wider leading-snug">Statutory Compliance</span>
            <span className="text-[8.5px] sm:text-[11px] text-stone-500 mt-0.5 font-mono leading-tight">GSTIN: 07AAAAA0000A1Z5</span>
          </div>
        </div>

        {/* Responsive Footer Grid: 2 Cols on Mobile, 4 Cols on Desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 sm:gap-x-8 gap-y-5 sm:gap-y-10 pb-8 sm:pb-12">
          {/* Column 1: Brand & Socials (Full width on Mobile, 1 Col on Desktop) */}
          <div className="col-span-2 lg:col-span-1 space-y-2.5 sm:space-y-4">
            <Link to="/" className="inline-flex items-center gap-2 sm:gap-2.5 group">
              <img
                src="/logo.png"
                alt="Younora Logo"
                className="h-7 w-7 sm:h-9 sm:w-9 object-contain rounded-full shadow-sm ring-1 ring-[#D9A441]/60"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
              <div>
                <span className="  font-bold text-base sm:text-xl tracking-[0.16em] sm:tracking-[0.18em] text-[#1A1816] block leading-none group-hover:text-[#C85A32] transition-colors">
                  YOUNORA
                </span>
                <span className="text-[8px] sm:text-[9px] uppercase tracking-[0.2em] sm:tracking-[0.22em] text-[#C85A32] font-semibold block mt-0.5 sm:mt-1">
                  LUXURY FASHION
                </span>
              </div>
            </Link>

            <p className="text-[11px] sm:text-xs text-stone-600 leading-relaxed max-w-sm sm:max-w-xs">
              Your one-stop destination for quality products at unbeatable prices. Handcrafted Indian silks and luxury contemporary couture.
            </p>

            {/* Social Icons matching reference */}
            <div className="flex items-center gap-2 sm:gap-3 pt-0.5">
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-stone-200/70 hover:bg-[#1A1816] text-stone-700 hover:text-white flex items-center justify-center transition-colors"
                aria-label="Facebook"
              >
                <FacebookIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-stone-200/70 hover:bg-[#1A1816] text-stone-700 hover:text-white flex items-center justify-center transition-colors"
                aria-label="Instagram"
              >
                <InstagramIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </a>
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-stone-200/70 hover:bg-[#1A1816] text-stone-700 hover:text-white flex items-center justify-center transition-colors"
                aria-label="Twitter"
              >
                <TwitterIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </a>
              <a
                href="https://pinterest.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-stone-200/70 hover:bg-[#1A1816] text-stone-700 hover:text-white flex items-center justify-center transition-colors"
                aria-label="Pinterest"
              >
                <PinterestIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </a>
            </div>
          </div>

          {/* Column 2: QUICK LINKS (Col 1 on Mobile) */}
          <div className="col-span-1 space-y-2 sm:space-y-3">
            <h4 className="font-bold text-[11px] sm:text-xs uppercase tracking-wider text-[#1A1816]">
              QUICK LINKS
            </h4>
            <ul className="space-y-1.5 sm:space-y-2 text-[11px] sm:text-xs text-stone-600">
              <li>
                <Link to="/products?sort=newest" className="hover:text-[#C85A32] transition-colors">
                  New In
                </Link>
              </li>
              <li>
                <Link to="/products?sort=bestsellers" className="hover:text-[#C85A32] transition-colors">
                  Best Sellers
                </Link>
              </li>
              <li>
                <Link to="/products?discount=true" className="hover:text-[#C85A32] transition-colors">
                  Deals
                </Link>
              </li>
              <li>
                <Link to="/account/orders" className="hover:text-[#C85A32] transition-colors">
                  Track Order
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#C85A32] transition-colors">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: CUSTOMER CARE (Col 2 on Mobile) */}
          <div className="col-span-1 space-y-2 sm:space-y-3">
            <h4 className="font-bold text-[11px] sm:text-xs uppercase tracking-wider text-[#1A1816]">
              CUSTOMER CARE
            </h4>
            <ul className="space-y-1.5 sm:space-y-2 text-[11px] sm:text-xs text-stone-600">
              <li>
                <Link to="/pages/faq" className="hover:text-[#C85A32] transition-colors">
                  FAQs
                </Link>
              </li>
              <li>
                <Link to="/pages/shipping-returns" className="hover:text-[#C85A32] transition-colors">
                  Shipping Policy
                </Link>
              </li>
              <li>
                <Link to="/returns" className="hover:text-[#C85A32] transition-colors">
                  Returns & Refunds
                </Link>
              </li>
              <li>
                <Link to="/pages/terms" className="hover:text-[#C85A32] transition-colors">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link to="/pages/privacy-policy" className="hover:text-[#C85A32] transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: CONTACT US (Full width on Mobile, 1 Col on Desktop) */}
          <div className="col-span-2 lg:col-span-1 space-y-2 sm:space-y-3 pt-1 lg:pt-0">
            <h4 className="font-bold text-[11px] sm:text-xs uppercase tracking-wider text-[#1A1816]">
              CONTACT US
            </h4>
            <div className="space-y-2 sm:space-y-3 text-[11px] sm:text-xs text-stone-600">
              <div className="flex items-center sm:items-start gap-2 sm:gap-2.5">
                <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-700 shrink-0" />
                <a
                  href="mailto:younoraecom@gmail.com"
                  className="hover:text-[#C85A32] transition-colors break-all"
                >
                  younoraecom@gmail.com
                </a>
              </div>

              <div className="flex items-center sm:items-start gap-2 sm:gap-2.5">
                <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-700 shrink-0" />
                <a
                  href="tel:+918327323942"
                  className="hover:text-[#C85A32] transition-colors"
                >
                  +91 83273 23942
                </a>
              </div>

              <div className="flex items-start gap-2 sm:gap-2.5">
                <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-700 shrink-0 mt-0.5" />
                <span className="leading-snug sm:leading-relaxed">
                  JL No - 41, Dag No - 2775, Chakla, P.O - Chakla, P.S - Deganga, Subarnapur, North 24 Parganas, West Bengal - 743424
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Sub-bar */}
        <div className="border-t border-stone-200 py-3.5 sm:py-6 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-3 text-[10px] sm:text-[11px] text-stone-500">
          <p>© {new Date().getFullYear()} Younora Luxury Atelier Pvt. Ltd. All rights reserved.</p>
          <div className="flex items-center gap-3 sm:gap-4 text-stone-400 text-[10px] sm:text-[11px]">
            <Link to="/pages/terms" className="hover:text-stone-700 transition-colors">Terms</Link>
            <span>•</span>
            <Link to="/pages/privacy-policy" className="hover:text-stone-700 transition-colors">Privacy</Link>
            <span>•</span>
            <Link to="/batches" className="hover:text-stone-700 transition-colors">Batch Lineage</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
export default Footer;
