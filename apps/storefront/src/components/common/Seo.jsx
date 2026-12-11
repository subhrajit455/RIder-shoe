import { useEffect } from 'react';

const DEFAULT_TITLE = 'Rider Shoe and Fashion | Footwear, Watches & Accessories';
const DEFAULT_DESC =
  'Shop stylish shoes, watches, bags, polarized sunglasses, crocs & sliders, belts, men’s wallets, socks, and perfumes at Rider Shoe and Fashion.';
const DEFAULT_IMAGE = 'https://ridershoeandfashion.com/logo-circle.png';
const SITE_URL = 'https://ridershoeandfashion.com';

export function Seo({
  title,
  description = DEFAULT_DESC,
  image = DEFAULT_IMAGE,
  canonicalUrl,
  type = 'website',
  productSchema,
  breadcrumbs,
}) {
  const fullTitle = title ? `${title} | Rider Shoe and Fashion` : DEFAULT_TITLE;
  const canonical = canonicalUrl ? `${SITE_URL}${canonicalUrl}` : undefined;

  useEffect(() => {
    // 1. Document Title
    document.title = fullTitle;

    // Helper to set or update meta tag
    const setMetaTag = (attrName, attrVal, content) => {
      let meta = document.querySelector(`meta[${attrName}="${attrVal}"]`);
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute(attrName, attrVal);
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', content);
    };

    // Helper to set or update link tag
    const setLinkTag = (rel, href) => {
      let link = document.querySelector(`link[rel="${rel}"]`);
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', rel);
        document.head.appendChild(link);
      }
      link.setAttribute('href', href);
    };

    // Standard Meta
    setMetaTag('name', 'description', description);

    // Canonical link
    if (canonical) {
      setLinkTag('canonical', canonical);
    }

    // OpenGraph Meta
    setMetaTag('property', 'og:title', fullTitle);
    setMetaTag('property', 'og:description', description);
    setMetaTag('property', 'og:type', type);
    setMetaTag('property', 'og:image', image);
    setMetaTag('property', 'og:site_name', 'Rider Shoe and Fashion');
    if (canonical) {
      setMetaTag('property', 'og:url', canonical);
    }

    // Twitter Card Meta
    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:title', fullTitle);
    setMetaTag('name', 'twitter:description', description);
    setMetaTag('name', 'twitter:image', image);

    // Dynamic JSON-LD Structured Data Injection
    const scriptId = 'younora-structured-data';
    let script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }

    const schemas = [
      // 1. Organization Schema
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'Rider Shoe and Fashion',
        url: SITE_URL,
        logo: DEFAULT_IMAGE,
        sameAs: ['https://instagram.com', 'https://facebook.com'],
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+91-99337-72229',
          email: 'support@ridershoeandfashion.com',
          contactType: 'customer support',
          areaServed: 'IN',
          availableLanguage: ['en', 'hi'],
        },
      },
    ];

    // 2. Product Schema (if on PDP)
    if (productSchema) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: productSchema.name,
        image: productSchema.image || image,
        description: productSchema.description || description,
        brand: {
          '@type': 'Brand',
          name: productSchema.brand || 'Rider Shoe and Fashion',
        },
        sku: productSchema.sku,
        offers: {
          '@type': 'Offer',
          priceCurrency: 'INR',
          price: (productSchema.price / 100).toFixed(2), // Rule 7: paise to rupees
          availability:
            productSchema.inStock !== false
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          seller: {
            '@type': 'Organization',
            name: 'Rider Shoe and Fashion',
          },
        },
      });
    }

    // 3. BreadcrumbList Schema (if provided)
    if (breadcrumbs && Array.isArray(breadcrumbs) && breadcrumbs.length > 0) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((crumb, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: crumb.name,
          item: `${SITE_URL}${crumb.path}`,
        })),
      });
    }

    script.textContent = JSON.stringify(schemas);

    return () => {
      // Optional cleanup on unmount
    };
  }, [fullTitle, description, image, canonical, type, productSchema, breadcrumbs]);

  return null;
}

export default Seo;

