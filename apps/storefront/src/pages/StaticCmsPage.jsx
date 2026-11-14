import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Sparkles, ArrowLeft, ShieldCheck, HelpCircle, FileText } from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { Skeleton } from '@younora/shared-ui';

export function StaticCmsPage() {
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadPage() {
      setIsLoading(true);
      try {
        const res = await storefrontService.getCmsPage(slug);
        const data = res?.data || res;
        setPage(data);
      } catch {
        // Fallback static copy if not seeded
        setPage(getStaticFallback(slug));
      } finally {
        setIsLoading(false);
      }
    }

    loadPage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [slug]);

  function getStaticFallback(pageSlug) {
    switch (pageSlug) {
      case 'heritage':
      case 'about-us':
        return {
          title: 'The Younora Heritage & Atelier Story',
          subtitle: 'Reviving centuries-old Indian handloom traditions through contemporary royal aesthetics.',
          content: `
            <h3>Centuries of Artisanal Excellence</h3>
            <p>Founded in New Delhi, Younora represents the pinnacle of Indian haute couture and handloom craftsmanship. We collaborate directly with hereditary master weavers across Varanasi, Chanderi, and Maheshwar, preserving indigenous hand-weaving methods passed down across generations.</p>
            
            <h3>Uncompromising Silk Purity</h3>
            <p>Every single yard of fabric in our trousseau collection is woven from 100% pure Mulberry or Chanderi silk. Our signature Dabka and Zardozi embroideries are executed by master artisans using authentic metallic gold and silver threads.</p>
            
            <h3>Accountable FIFO Lineage</h3>
            <p>We reject mass production. Each Younora garment belongs to a strictly numbered atomic production batch, giving patrons complete transparency into weaving dates, loom origin, and certified artisan lineage.</p>
          `,
        };
      case 'shipping-returns':
        return {
          title: 'Complimentary Shipping & Return Policy',
          subtitle: 'Seamless, insured pan-India delivery and our 7-day client satisfaction guarantee.',
          content: `
            <h3>Complimentary Pan-India Express Delivery</h3>
            <p>All Younora couture orders are delivered via Bigship insured express air shipping free of charge. Each garment is packed in luxury tamper-evident signature boxes with custom wooden hangers and breathable muslin preservation bags.</p>

            <h3>7-Day Return & Exchange Privilege</h3>
            <p>If your garment does not meet your expectations or requires a different size, you may initiate a return or exchange within 7 days of delivery through our concierge portal.</p>
            <p>To qualify for a refund or exchange, garments must remain unworn, unwashed, and in their original pristine state with the atelier security tag intact.</p>
          `,
        };
      case 'faqs':
        return {
          title: 'Frequently Asked Questions',
          subtitle: 'Everything you need to know about purchasing, authenticating, and preserving Younora haute couture.',
          content: `
            <h3>How do I verify the authenticity of my garment?</h3>
            <p>Every garment includes an atomic batch number printed on its security label. You can verify loom provenance and authenticity anytime on our Batch Transparency portal.</p>

            <h3>Can I request bespoke custom sizing?</h3>
            <p>Yes. Our bespoke couture concierge accommodates custom sizing for bridal trousseaus. Please reach out to concierge@younora.com or connect via WhatsApp client care.</p>

            <h3>What payment methods are supported?</h3>
            <p>We accept all major credit/debit cards, UPI, Net Banking via Razorpay Secured Checkout, and Cash on Delivery (COD) for eligible pincodes across India.</p>
          `,
        };
      default:
        return {
          title: pageSlug?.replace(/-/g, ' ').toUpperCase() || 'Editorial Page',
          subtitle: 'Younora Luxury Haute Couture client information.',
          content: '<p>Welcome to Younora Atelier. For any specific inquiries, please contact our concierge team at concierge@younora.com.</p>',
        };
    }
  }

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-10 md:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center space-x-2 text-xs text-slate-500 mb-6" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-[#9A6700] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="font-semibold text-[#001244] capitalize">{slug?.replace(/-/g, ' ')}</span>
        </nav>

        {isLoading || !page ? (
          <div className="bg-white p-8 rounded-sm border border-[#E2E6EE] space-y-4">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : (
          <article className="bg-white rounded-sm border border-[#E2E6EE] p-6 sm:p-12 shadow-xs">
            {/* Page Header */}
            <header className="pb-8 border-b border-[#E2E6EE] mb-8 text-center sm:text-left">
              <span className="text-xs uppercase tracking-widest text-[#9A6700] font-semibold block mb-2">
                Atelier Client Care & Heritage
              </span>
              <h1 className="font-serif text-2xl sm:text-4xl font-bold text-[#001244] tracking-tight">
                {page?.title || 'Heritage Atelier'}
              </h1>
              {page?.subtitle && (
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                  {page.subtitle}
                </p>
              )}
            </header>

            {/* Editorial Content */}
            <div
              className="prose prose-slate max-w-none prose-headings:font-serif prose-headings:text-[#001244] prose-h3:text-lg prose-h3:font-bold prose-h3:mt-6 prose-p:text-xs prose-p:sm:text-sm prose-p:text-slate-600 prose-p:leading-relaxed"
              dangerouslySetInnerHTML={{ __html: page?.content || '' }}
            />

            {/* Back link */}
            <div className="mt-12 pt-6 border-t border-[#E2E6EE] flex items-center justify-between">
              <Link
                to="/"
                className="inline-flex items-center space-x-2 text-xs font-semibold text-[#001244] hover:text-[#9A6700] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Home</span>
              </Link>
              <span className="text-[11px] font-mono text-slate-400">
                GSTIN: 07AAAAA0000A1Z5 | Younora Atelier Delhi
              </span>
            </div>
          </article>
        )}
      </div>
    </div>
  );
}

export default StaticCmsPage;
