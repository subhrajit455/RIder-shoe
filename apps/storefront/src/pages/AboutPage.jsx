import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Crown,
  Gem,
  RotateCcw,
  Lock,
  Truck,
  Headphones,
  MapPin,
  Phone,
  Mail,
} from 'lucide-react';
import { Seo } from '../components/common/Seo';

const PHILOSOPHY_VALUES = [
  {
    icon: ShieldCheck,
    title: 'Authenticity',
    description:
      'Every silhouette carries transparent batch lineage and genuine handloom provenance from hereditary weaving clusters.',
  },
  {
    icon: Gem,
    title: 'Quality & Craftsmanship',
    description:
      'Pure Mulberry and Chanderi silks paired with intricate Dabka and Zardozi handwork executed by master artisans.',
  },
  {
    icon: Crown,
    title: 'Timeless Elegance',
    description:
      'Heirloom-worthy Indian ethnic and contemporary silhouettes designed to transcend fleeting seasonal trends.',
  },
  {
    icon: Sparkles,
    title: 'Attention to Detail',
    description:
      'From weave tension and zari finishing to breathable muslin storage, every detail is inspected before dispatch.',
  },
];

const CUSTOMER_COMMITMENTS = [
  {
    icon: RotateCcw,
    title: 'Easy Returns',
    description: '7-day return and size-exchange privilege on unworn garments with intact atelier tags.',
  },
  {
    icon: Lock,
    title: 'Secure Payments',
    description: 'Encrypted Razorpay checkout supporting UPI, cards, net banking, and eligible COD.',
  },
  {
    icon: Truck,
    title: 'Pan-India Delivery',
    description: 'Insured, tamper-evident express dispatch reaching patrons across India with live tracking.',
  },
  {
    icon: Headphones,
    title: 'Dedicated Customer Support',
    description: 'Direct concierge guidance for sizing, order tracking, and bespoke styling queries.',
  },
];

export function AboutPage() {
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      // Ignore in jsdom environments
    }
  }, []);

  return (
    <div className="bg-[#FAF7F2] text-[#001244]">
      <Seo
        title="About Younora — Heritage & Couture Story"
        description="Where tradition meets timeless elegance. Discover Younora's Indian handloom heritage, artisanal craftsmanship, and commitment to bespoke luxury."
        canonicalUrl="/pages/about"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'About', path: '/pages/about' },
        ]}
      />

      {/* 1. Editorial Hero Section */}
      <section className="relative overflow-hidden bg-[#001244] text-white">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1600&q=80"
            alt="Younora Indian Haute Couture"
            className="w-full h-full object-cover object-center opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#001244]/95 via-[#001244]/80 to-[#001244]/50" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-16 sm:py-24 lg:py-32">
          <div className="max-w-2xl space-y-5">
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.25em] text-[#D4AF37]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>The Younora Atelier</span>
            </span>

            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold leading-[1.12] tracking-tight text-white">
              Where Tradition Meets Timeless Elegance.
            </h1>

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
              Younora curates authentic Indian ethnic and contemporary haute couture—uniting centuries-old handloom mastery with refined modern silhouettes crafted for life&apos;s defining celebrations.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#E84E1B] hover:bg-[#D14112] text-white text-xs sm:text-sm font-bold uppercase tracking-wider transition-all shadow-lg shadow-[#E84E1B]/25"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-white/30 hover:border-[#D4AF37] text-white hover:text-[#FFE7A8] text-xs sm:text-sm font-semibold transition-colors"
              >
                <span>Speak with Concierge</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Our Story (Split Editorial Layout) */}
      <section className="py-14 sm:py-20 lg:py-24 bg-[#FAF7F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden shadow-xl border border-stone-200/80 aspect-[4/5] sm:aspect-[5/4] lg:aspect-[4/5]">
                <img
                  src="https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1000&q=80"
                  alt="Artisanal Indian couture craftsmanship"
                  className="w-full h-full object-cover object-top hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md rounded-xl p-4 border border-stone-200/80 shadow-md">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#9A6700]">
                    Our Vision
                  </p>
                  <p className="text-xs sm:text-sm font-medium text-[#001244] mt-1">
                    Preserving indigenous hand-weaving traditions through thoughtful, small-batch couture.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9A6700] block mb-2">
                  Our Story
                </span>
                <h2 className="font-serif text-2xl sm:text-4xl font-bold text-[#001244] leading-tight">
                  Crafted for Patrons Who Value Provenance Over Mass Production
                </h2>
              </div>

              <div className="space-y-4 text-sm sm:text-base text-slate-600 leading-relaxed">
                <p>
                  Younora was envisioned as a bridge between India&apos;s hereditary weaving clusters and the modern wardrobe. We collaborate with skilled artisans across storied textile hubs including Varanasi, Chanderi, and Maheshwar to bring authentic handloom craftsmanship into contemporary couture.
                </p>
                <p>
                  We reject fast-fashion excess. Each garment in the Younora collection is produced in numbered batches with accountable FIFO batch lineage—giving every patron clarity on their garment&apos;s craft origin and care standards.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-stone-200">
                <div>
                  <p className="font-serif text-xl sm:text-2xl font-bold text-[#001244]">Pure Silks</p>
                  <p className="text-xs text-slate-500 mt-0.5">Mulberry &amp; Chanderi weaves</p>
                </div>
                <div>
                  <p className="font-serif text-xl sm:text-2xl font-bold text-[#001244]">Batch Lineage</p>
                  <p className="text-xs text-slate-500 mt-0.5">Traceable small-batch curation</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Our Craftsmanship & Heritage (Alternating Editorial Sections) */}
      <section className="py-14 sm:py-20 bg-white border-y border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 space-y-14 sm:space-y-20">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9A6700] block mb-2">
              Craftsmanship &amp; Heritage
            </span>
            <h2 className="font-serif text-2xl sm:text-4xl font-bold text-[#001244]">
              The Artistry Behind Every Silhouette
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-3 leading-relaxed">
              From handwoven Banarasi brocades to delicate Zardozi detailing, every piece honours generations of textile heritage.
            </p>
          </div>

          {/* Feature 1: Handloom Silks */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5 lg:order-1 space-y-4">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#E84E1B] font-bold">
                01 / Textile Purity
              </span>
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#001244]">
                Handwoven Mulberry &amp; Chanderi Silks
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Our trousseau and festive edits are anchored in pure Mulberry and Chanderi silk textiles—celebrated for their natural drape, breathable lustre, and enduring strength across generations.
              </p>
            </div>
            <div className="lg:col-span-7 lg:order-2">
              <div className="rounded-2xl overflow-hidden shadow-md border border-stone-200 aspect-[16/10]">
                <img
                  src="https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1200&q=80"
                  alt="Handwoven silk textiles and embroidery"
                  className="w-full h-full object-cover object-center hover:scale-105 transition-transform duration-700"
                />
              </div>
            </div>
          </div>

          {/* Feature 2: Zardozi & Contemporary Couture */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <div className="rounded-2xl overflow-hidden shadow-md border border-stone-200 aspect-[16/10]">
                <img
                  src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=80"
                  alt="Contemporary couture tailoring and finish"
                  className="w-full h-full object-cover object-top hover:scale-105 transition-transform duration-700"
                />
              </div>
            </div>
            <div className="lg:col-span-5 space-y-4">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#E84E1B] font-bold">
                02 / Bespoke Finish
              </span>
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#001244]">
                Dabka, Zardozi &amp; Contemporary Tailoring
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Traditional Dabka and Zardozi embellishments are balanced with tailored modern cuts, creating statement occasionwear and effortless contemporary ensembles suitable for weddings, festivities, and evening soirées.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Our Philosophy */}
      <section className="py-14 sm:py-20 bg-[#FAF7F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9A6700] block mb-2">
              Our Philosophy
            </span>
            <h2 className="font-serif text-2xl sm:text-4xl font-bold text-[#001244]">
              Four Pillars That Guide Every Creation
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {PHILOSOPHY_VALUES.map((val) => {
              const Icon = val.icon;
              return (
                <article
                  key={val.title}
                  className="bg-white rounded-2xl p-6 border border-stone-200/80 shadow-xs hover:shadow-md hover:border-[#D4AF37]/60 transition-all"
                >
                  <div className="w-11 h-11 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/40 flex items-center justify-center text-[#9A6700] mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-[#001244] mb-2">
                    {val.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {val.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Customer Experience */}
      <section className="py-14 sm:py-20 bg-[#001244] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-white/15">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#D4AF37] block mb-2">
                The Patron Promise
              </span>
              <h2 className="font-serif text-2xl sm:text-4xl font-bold text-white">
                Seamless Luxury From Atelier to Doorstep
              </h2>
            </div>
            <Link
              to="/returns"
              className="text-xs font-semibold text-[#FFE7A8] hover:underline inline-flex items-center gap-1.5 shrink-0"
            >
              <span>View Return &amp; Care Policies</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {CUSTOMER_COMMITMENTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white/5 border border-white/10 p-6 hover:bg-white/10 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#FFE7A8] mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white mb-1.5">{item.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Contact / Concierge & Registered Business Details */}
      <section className="py-14 sm:py-20 bg-[#FAF7F2]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-3xl border border-stone-200/90 shadow-lg overflow-hidden p-6 sm:p-10 lg:p-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9A6700] block">
                  Client Concierge &amp; Registered Office
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#001244]">
                  Connect With Younora
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Have questions about sizing, fabric care, bulk orders, or reseller partnerships? Reach out to our concierge team directly.
                </p>

                <div className="space-y-3 pt-2 text-xs sm:text-sm text-slate-700">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#E84E1B] shrink-0 mt-0.5" />
                    <span>
                      JL No - 41, Dag No - 2775, Chakla, P.O - Chakla, P.S - Deganga, Subarnapur, North 24 Parganas, West Bengal - 743424
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-[#E84E1B] shrink-0" />
                    <a href="tel:+919933772229" className="hover:text-[#E84E1B] font-medium transition-colors">
                      +91 99337 72229
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-[#E84E1B] shrink-0" />
                    <a href="mailto:support@ridershoeandfashion.com" className="hover:text-[#E84E1B] font-medium transition-colors">
                      younoraecom@gmail.com
                    </a>
                  </div>
                </div>

                <p className="text-[11px] font-mono text-slate-400 pt-2">
                  Proprietorship &bull; GSTIN: 07AAAAA0000A1Z5 &bull; State Code: 19 (West Bengal)
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end justify-center">
                <Link
                  to="/contact"
                  className="w-full sm:w-auto lg:w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#E84E1B] hover:bg-[#D14112] text-white text-xs sm:text-sm font-bold uppercase tracking-wider transition-all shadow-md shadow-[#E84E1B]/20"
                >
                  <span>Contact Us</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/products"
                  className="w-full sm:w-auto lg:w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl border border-slate-300 hover:border-[#001244] text-[#001244] text-xs sm:text-sm font-semibold transition-colors"
                >
                  <span>Browse Collection</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default AboutPage;
