import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Sparkles, ArrowLeft, ShieldCheck, HelpCircle, FileText } from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { Skeleton } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';

function sanitizeCmsHtml(rawHtml) {
  if (!rawHtml || typeof rawHtml !== 'string') return '';
  if (typeof window === 'undefined' || !window.DOMParser) return rawHtml;
  const doc = new window.DOMParser().parseFromString(rawHtml, 'text/html');
  const blockedTags = ['script', 'iframe', 'object', 'embed', 'svg', 'style', 'link', 'meta'];
  blockedTags.forEach((tag) => {
    doc.querySelectorAll(tag).forEach((el) => el.remove());
  });
  doc.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      } else if ((name === 'href' || name === 'src') && (val.startsWith('javascript:') || val.startsWith('data:'))) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return doc.body.innerHTML;
}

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
    try {
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      // Ignore in jsdom environments
    }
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
      case 'care-guide':
        return {
          title: 'Artisanal Fabric Care & Muslin Storage',
          subtitle: 'Preserving the radiance of authentic metallic Zari and handloom silks across generations.',
          content: `
            <h3>Dry Clean Only Protocol</h3>
            <p>Due to the pure silk fibers and hand-embroidered metallic Zari work (Dabka, Nakshi, and Zardozi), all Younora garments must strictly be dry cleaned by specialists experienced with heritage textiles. Never hand-wash, tumble-dry, or machine-spin handloom silks.</p>

            <h3>Muslin Preservation Bags</h3>
            <p>Plastic covers emit chemical fumes over time that cause genuine silver and gold Zari to oxidize. Always store your garments in the complimentary 100% breathable unbleached muslin dust bags provided with every order.</p>

            <h3>Storage & Ventilation</h3>
            <p>Store garments in a dark, climate-neutral wardrobe away from direct sunlight and moisture. Refold along alternative crease lines every four to six months to prevent fiber strain. Insert natural neem leaves or cedar blocks rather than direct naphthalene balls.</p>

            <h3>Low-Heat Reverse Ironing</h3>
            <p>If pressing is required, iron strictly on the reverse side of the garment at the lowest silk temperature setting with a protective cotton pressing cloth between the iron and the fabric. Never steam directly onto metallic thread embroidery.</p>
          `,
        };
      case 'terms':
        return {
          title: 'Terms of Haute Couture Sale & Service',
          subtitle: 'Statutory contract governing bespoke commerce, payments, deliveries, and intellectual property.',
          content: `
            <h3>1. Introduction & Acceptance of Contract</h3>
            <p>These Terms of Service govern your use of the Younora Atelier portal and the purchase of all handcrafted garments, bridal trousseaus, and luxury accessories. By accessing our platform or placing an order, you agree to be bound by these Terms and our Privacy Policy.</p>

            <h3>2. Pricing & Paise Integrity (Rule 7)</h3>
            <p>All prices are listed in Indian Rupees (INR) and calculated in statutory integer paise. All retail prices are inclusive of integrated Goods and Services Tax (GST) at statutory rates. Promotional coupon codes must be redeemed prior to order placement.</p>

            <h3>3. Reseller Commercial Terms</h3>
            <p>Approved Younora Reseller Partners are independent commercial operators. The final retail collection price determined by the reseller represents their agreed contract with the end buyer. Reseller margins are disbursed post the 7-day return inspection window. Reseller commissions are subject to Section 194-O TDS deductions under Indian Tax Laws.</p>

            <h3>4. Dispatch, Courier Risk & Handover</h3>
            <p>Orders are dispatched through verified air-express logistics partners (Bigship). Risk of loss transfers upon verified digital handover at the client destination. Tamper-evident seals must be inspected before accepting delivery.</p>

            <h3>5. Jurisdiction & Disputes</h3>
            <p>All commercial transactions and legal disputes arising from use of the Younora portal are subject to the exclusive jurisdiction of the Courts of New Delhi, India.</p>
          `,
        };
      case 'privacy-policy':
        return {
          title: 'Privacy Governance & Data Protection Policy',
          subtitle: 'Our strict adherence to client confidentiality and the Information Technology Act 2000.',
          content: `
            <h3>1. Client Data Confidentiality</h3>
            <p>At Younora Atelier, client privacy is paramount. We collect only the data necessary to craft, process, insure, and dispatch your bespoke orders. We never sell, rent, or trade your personal data to third-party marketing brokers.</p>

            <h3>2. Payment Security & Encryption</h3>
            <p>All online financial transactions are processed through Razorpay using bank-grade 256-bit SSL encryption and PCI-DSS Level 1 compliant gateways. Younora servers never store raw credit card numbers or banking passwords.</p>

            <h3>3. Reseller Payout Security</h3>
            <p>Sensitive banking details, IFSC codes, and PAN credentials submitted by Reseller Partners are encrypted at rest using AES-256 vault encryption. Payout records are maintained solely for statutory tax compliance and audit tracing.</p>

            <h3>4. Cookies & Session Storage</h3>
            <p>We use functional cookies to manage your shopping bag, preserve your wishlist, and maintain authenticated sessions. You may modify your browser settings to decline cookies, though this may restrict checkout functionality.</p>

            <h3>5. Grievance Redressal Officer</h3>
            <p>In accordance with the Information Technology Act 2000 and SPDI Rules, contact our designated Grievance Officer at younoraecom@gmail.com for data access or erasure requests.</p>
          `,
        };
      case 'faq':
      case 'faqs':
        return {
          title: 'Frequently Asked Questions',
          subtitle: 'Everything you need to know about purchasing, authenticating, and preserving Younora haute couture.',
          content: `
            <h3>How do I verify the authenticity of my garment?</h3>
            <p>Every garment includes an atomic batch number printed on its security label. You can verify loom provenance and authenticity anytime on our Batch Transparency portal.</p>

            <h3>Can I request bespoke custom sizing?</h3>
            <p>Yes. Our bespoke couture concierge accommodates custom sizing for bridal trousseaus. Please reach out to support@ridershoeandfashion.com or connect via WhatsApp client care (+91 99337 72229).</p>

            <h3>What payment methods are supported?</h3>
            <p>We accept all major credit/debit cards, UPI, Net Banking via Razorpay Secured Checkout, and Cash on Delivery (COD) for eligible pincodes across India.</p>
          `,
        };
      default:
        return {
          title: pageSlug?.replace(/-/g, ' ').toUpperCase() || 'Editorial Page',
          subtitle: 'Younora Luxury Haute Couture client information.',
          content: '<p>Welcome to Younora Atelier. For any specific inquiries, please contact our concierge team at support@ridershoeandfashion.com or +91 99337 72229.</p>',
        };
    }
  }

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-10 md:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <Seo
          title={page?.title || 'Atelier Information'}
          description={page?.subtitle || 'Younora Luxury Indian Ethnic & Contemporary Haute Couture.'}
          canonicalUrl={`/pages/${slug}`}
          breadcrumbs={[
            { name: 'Home', path: '/' },
            { name: page?.title || slug, path: `/pages/${slug}` },
          ]}
        />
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
              <h1 className="  text-2xl sm:text-4xl font-bold text-[#001244] tracking-tight">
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
              className="prose prose-slate max-w-none prose-headings:  prose-headings:text-[#001244] prose-h3:text-lg prose-h3:font-bold prose-h3:mt-6 prose-p:text-xs prose-p:sm:text-sm prose-p:text-slate-600 prose-p:leading-relaxed"
              dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(page?.content || '') }}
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
                GSTIN: 07AAAAA0000A1Z5 | Subarnapur, North 24 Parganas, West Bengal - 743424
              </span>
            </div>
          </article>
        )}
      </div>
    </div>
  );
}

export default StaticCmsPage;
