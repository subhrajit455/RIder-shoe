# CMS & Customer Enquiries Module

## Overview
The CMS module manages promotional storefront banners, static informational pages (about, privacy, terms, shipping), configurable dynamic home sections, and luxury customer concierge enquiries (§13).

## Features
- **Storefront Banners:**
  - Placements: `HERO`, `PROMO`, `FEATURED`, `FOOTER`.
  - Date scheduling (`startsAt`, `endsAt`), active toggle, click-through links, priority ordering.
  - Public retrieval cached/filtered by active status and current date range.
- **Static CMS Pages:**
  - Markdown/HTML content, SEO metadata (title, description, ogImage).
  - Slug-based unique URL routing (e.g. `/pages/about-us`, `/pages/shipping-returns`).
  - Gated publishing via `isPublished` flag.
- **Home Sections:**
  - Configurable dynamic home page blocks (`HERO_CAROUSEL`, `FEATURED_COLLECTION`, `EDITORIAL_GRID`, `TESTIMONIALS`, etc.).
  - Drag-and-drop / atomic reordering via `PATCH /admin/cms/home-sections/reorder`.
  - Consolidated storefront payload via `GET /store/home`.
- **Customer Enquiries & Concierge Inbox:**
  - Public submission endpoint `POST /store/enquiry` with rate limiting and input validation.
  - Staff management inbox with filters by status (`NEW`, `REPLIED`, `CLOSED`) and subject.
  - Official staff reply logging with timestamp and responder reference.

## Endpoints Summary

### Storefront
| Method | Route | Description |
|---|---|---|
| `GET` | `/store/home` | Composite home payload (active banners, sections, menus) |
| `GET` | `/store/banners` | Public active scheduled banners |
| `GET` | `/store/pages/:slug` | Published CMS page by slug |
| `POST` | `/store/enquiry` | Customer concierge enquiry submission |

### Admin (`cms.manage` permission or `SUPER_ADMIN`)
| Method | Route | Description |
|---|---|---|
| `POST` | `/admin/banners` | Create banner |
| `GET` | `/admin/banners` | List all banners with admin pagination |
| `PATCH` | `/admin/banners/:id` | Update banner |
| `DELETE` | `/admin/banners/:id` | Delete banner |
| `POST` | `/admin/pages` | Create CMS page |
| `GET` | `/admin/pages` | List CMS pages |
| `GET` | `/admin/pages/:id` | Get page by ID |
| `PATCH` | `/admin/pages/:id` | Update CMS page |
| `DELETE` | `/admin/pages/:id` | Delete CMS page |
| `POST` | `/admin/cms/home-sections` | Create home section |
| `GET` | `/admin/cms/home-sections` | List home sections |
| `PATCH` | `/admin/cms/home-sections/:id` | Update home section |
| `DELETE` | `/admin/cms/home-sections/:id` | Delete home section |
| `PATCH` | `/admin/cms/home-sections/reorder` | Bulk reorder home sections |
| `GET` | `/admin/enquiries` | List customer enquiries with filters |
| `GET` | `/admin/enquiries/:id` | Get single enquiry details |
| `POST` | `/admin/enquiries/:id/reply` | Reply to customer enquiry |
| `PATCH` | `/admin/enquiries/:id/status` | Update enquiry status (`NEW`, `REPLIED`, `CLOSED`) |

