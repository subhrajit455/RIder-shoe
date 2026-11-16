# YOUNORA V2 --- Master Implementation Prompt & Phase-wise Development Plan

**Document Version:** 2.0\
**Date:** 15 November 2026\
**Project:** YOUNORA Ecommerce + CRM Platform\
**Reference Systems:** GreenTree Nursery, Luxora ecommerce UI,
Meesho-style reseller flow

------------------------------------------------------------------------

## 0. Purpose of This Document

This document is the master implementation plan for building **YOUNORA
V2**, a production-ready ecommerce platform with:

1.  A modern fashion/ecommerce customer storefront.
2.  A GreenTree-style CRM/admin system.
3.  Reuse of proven GreenTree backend and frontend flows where
    appropriate.
4.  New product/variant/catalog architecture required for garments and
    other category-specific products.
5.  A simple but production-ready reseller system.
6.  Admin-managed invoices, customers, orders, payments and shipping.
7.  Razorpay and BigShip flows reused from GreenTree where technically
    appropriate.
8.  Dynamic homepage content managed from the admin panel.
9.  Review moderation with star + comment only.
10. Phone-based return handling.
11. Search using product code / batch number / SKU through the normal
    global search.
12. Size charts and category-specific product attributes.
13. API-driven customer UI with no hardcoded business/product data.

This document is intended to be used with an AI coding agent such as
**Antigravity**.

The agent must work **phase by phase** and must not attempt to build the
entire platform in one step.

------------------------------------------------------------------------

# 1. SOURCE OF TRUTH

The following resources are provided as references:

-   GreenTree Nursery frontend codebase.
-   GreenTree Nursery backend codebase.
-   GreenTree CRM/admin dashboard screenshot.
-   Luxora-style ecommerce homepage reference image.
-   Luxora cart page reference image.
-   Meesho-style reseller screenshots.
-   This document: `YOUNORA_V2_SCOPE_AND_PHASE_PLAN.md`.

The GreenTree frontend and backend repositories are the primary
implementation references for reusable business flows.

The GreenTree codebase must be inspected before deciding whether a
feature should be reused, refactored or rebuilt.

## Critical rule

**Do not blindly copy GreenTree code.**

For every reusable feature, classify it as:

``` text
REUSE
REFACTOR
REBUILD
```

### REUSE

Use when the existing GreenTree implementation is already suitable for
YOUNORA with little or no business-logic change.

Examples may include:

-   Authentication utilities.
-   Customer management patterns.
-   Razorpay integration.
-   BigShip integration.
-   Invoice generation utilities.
-   Existing shipping status flow.
-   Existing payment status handling.

### REFACTOR

Use when the GreenTree business logic is useful but the data model or UI
must be adapted.

Examples:

-   Products.
-   Inventory.
-   Orders.
-   Admin dashboard.
-   Cart.
-   Wishlist.
-   Homepage management.

### REBUILD

Use when YOUNORA has substantially different requirements.

Examples:

-   Product variants.
-   Size/color system.
-   Category-specific attributes.
-   Size charts.
-   Reseller system.
-   Review moderation.
-   Return management.
-   Fashion-style product listing/details UI.

Never copy GreenTree code merely because it already exists.

------------------------------------------------------------------------

# 2. CORE PRODUCT VISION

YOUNORA consists of two major interfaces using the same backend:

``` text
                         YOUNORA
                            |
             +--------------+--------------+
             |                             |
        CUSTOMER SIDE                 ADMIN / CRM
             |                             |
      Ecommerce Storefront          Business Management
             |                             |
             +----------- API -------------+
                            |
                     Node + Express
                            |
                         MongoDB
```

## Customer side

The customer-facing side should follow the visual direction of the
supplied Luxora reference.

Required areas:

-   Home.
-   Shop.
-   Categories.
-   Product listing.
-   Product details.
-   Search.
-   Filters.
-   Wishlist.
-   Cart.
-   Checkout.
-   Razorpay payment.
-   Orders.
-   Payment history/status.
-   Shipping tracking.
-   Reviews.
-   Return request.
-   Reseller-related flows where applicable.

## Admin / CRM side

The admin side should reuse the GreenTree CRM concepts where
appropriate.

Required areas:

-   Dashboard.
-   Products.
-   Categories.
-   Subcategories.
-   Attributes.
-   Size charts.
-   Inventory.
-   Customers.
-   Carts.
-   Wishlists.
-   Orders.
-   Invoices.
-   Payments.
-   Shipping.
-   Reviews.
-   Returns.
-   Homepage.
-   Hero banners.
-   Coupons.
-   Resellers.
-   Reports.
-   Settings.

------------------------------------------------------------------------

# 3. TECHNOLOGY RULES

## Frontend

Use the existing project technology where it is already established.

Preferred:

-   React.
-   Vite.
-   JavaScript.
-   React Router.
-   Redux Toolkit where global state is needed.
-   Axios or the existing GreenTree API client pattern.
-   CSS or the existing styling approach.
-   Reusable components.
-   Responsive design.

Do not introduce TypeScript unless there is a strong project-level
reason.

Do not introduce unnecessary libraries.

Do not replace the existing styling architecture simply because another
library is available.

## Backend

Preferred:

-   Node.js.
-   Express.js.
-   MongoDB.
-   Mongoose.
-   JWT authentication if GreenTree already uses it.
-   Existing GreenTree validation/error-handling patterns where
    suitable.
-   Existing image upload/storage integration where suitable.

## External services

Reuse the existing GreenTree integrations where possible:

-   Razorpay.
-   BigShip.
-   Existing email/SMS services.
-   Existing image storage service.

Do not expose private API keys or service credentials in frontend code.

------------------------------------------------------------------------

# 4. GENERAL ENGINEERING RULES

The AI agent must follow these rules in every phase.

### Rule 1: Inspect before changing

Before modifying a module:

1.  Find the relevant frontend files.
2.  Find the relevant backend files.
3.  Understand the current data flow.
4.  Identify API endpoints.
5.  Identify dependencies.
6.  Identify reusable code.
7.  Identify risks.

### Rule 2: Preserve working GreenTree functionality

Do not break existing business flows while adapting them.

Especially preserve:

-   Authentication.
-   Customer management.
-   Order creation.
-   Payment handling.
-   Invoice generation.
-   Shipping.
-   Razorpay.
-   BigShip.

### Rule 3: No hardcoded ecommerce data

Customer-facing product/category/order data must come from APIs.

Do not hardcode:

-   Products.
-   Prices.
-   Stock.
-   Categories.
-   Hero products.
-   Reviews.
-   Orders.
-   User data.

Static UI labels are allowed.

### Rule 4: Keep it simple

Do not introduce unnecessary:

-   Microservices.
-   Event buses.
-   Complex caching systems.
-   Over-engineered abstractions.
-   Excessive packages.

The target is:

**Simple + maintainable + production-ready.**

### Rule 5: Do not redesign business logic without reason

If GreenTree already has a working flow, understand it first and reuse
or refactor it.

### Rule 6: No silent assumptions

If a business rule is unknown, document the decision as:

``` text
ASSUMPTION
```

and continue with the simplest safe implementation.

### Rule 7: Security

Never trust frontend values for:

-   Product price.
-   Discount.
-   Stock.
-   Payment amount.
-   User role.
-   Reseller commission.

Backend must validate these values.

------------------------------------------------------------------------

# 5. FINAL HIGH-LEVEL FOLDER STRUCTURE

Do not create the final folders blindly before inspecting GreenTree.

After inspection, adapt this target structure to the existing codebase.

## Frontend

``` text
frontend/
├── src/
│   ├── app/
│   ├── api/
│   │   ├── client.js
│   │   └── endpoints/
│   │
│   ├── assets/
│   │
│   ├── components/
│   │   ├── common/
│   │   ├── store/
│   │   └── admin/
│   │
│   ├── layouts/
│   │   ├── StoreLayout/
│   │   └── AdminLayout/
│   │
│   ├── features/
│   │   ├── auth/
│   │   ├── products/
│   │   ├── cart/
│   │   ├── wishlist/
│   │   ├── orders/
│   │   ├── checkout/
│   │   ├── reviews/
│   │   ├── returns/
│   │   └── reseller/
│   │
│   ├── pages/
│   │   ├── store/
│   │   └── admin/
│   │
│   ├── hooks/
│   ├── utils/
│   ├── constants/
│   └── styles/
│
├── public/
└── ...
```

## Backend

``` text
backend/
├── src/
│   ├── config/
│   ├── models/
│   ├── controllers/
│   ├── services/
│   ├── routes/
│   ├── middleware/
│   ├── validators/
│   ├── utils/
│   └── app.js
│
├── server.js
└── ...
```

The exact structure may be adjusted after inspecting GreenTree.

------------------------------------------------------------------------

# 6. DATA MODEL FOUNDATION

The following entities should be considered during architecture design.

``` text
User
Customer
Admin
Staff
Reseller

Product
ProductVariant
Category
Subcategory
Attribute
Size
Color
SizeChart

Inventory

Cart
Wishlist

Order
OrderItem

Payment
Invoice

Shipment
Carrier

Review
ReturnRequest

Coupon

Homepage
HeroBanner
HomepageSection

ResellerProfile
ResellerOrder
Commission
Payout
```

Do not create every model automatically.

During Phase 1, verify which entities are already available in GreenTree
and decide what should be reused or redesigned.

------------------------------------------------------------------------

# 7. PRODUCT ARCHITECTURE

## Product

Product-level information:

``` text
productId
productCode
name
slug
brand
category
subcategory
description
shortDescription
images
attributes
sizeChart
tags
status
featured
variants
```

## Product Code / Batch Number

The owner's requirement says the batch number should act as the global
product identifier searchable by both admin and customer.

Implement this as a business-facing `productCode`.

Example:

``` text
GT-TS-000123
```

This should be searchable through the normal global search.

Do not create a separate "batch search" page.

## MongoDB ID

MongoDB `_id` remains the internal database identifier.

## SKU

Each purchasable variant should have its own SKU.

Example:

``` text
GT-TS-000123-BLK-M
```

Therefore:

``` text
Product Code
    |
    +-- Black / S
    |     SKU
    |
    +-- Black / M
    |     SKU
    |
    +-- White / S
          SKU
```

------------------------------------------------------------------------

# 8. PRODUCT VARIANT SYSTEM

Variants are essential for garments.

Example:

``` text
Product:
Oversized Cotton T-Shirt

Colors:
Black
White

Sizes:
S
M
L
XL
```

Generate variants:

``` text
Black / S
Black / M
Black / L
Black / XL

White / S
White / M
White / L
White / XL
```

Each variant may contain:

``` text
variantId
sku
size
color
price
discountPrice
stock
weight
image
status
```

Do not create separate products for every size/color combination.

------------------------------------------------------------------------

# 9. CATEGORY-SPECIFIC ATTRIBUTES

Product listing must support category-dependent fields.

Example:

### T-Shirt

``` text
Fabric
Fit
Neck
Sleeve
Pattern
Gender
Occasion
```

### Jeans

``` text
Fabric
Fit
Rise
Waist
Length
Pattern
Gender
```

### Shoes

``` text
Material
Sole Material
Closure
Toe Shape
Gender
```

The admin product form must dynamically display relevant attributes
according to category/subcategory.

Do not force every product to contain every attribute.

------------------------------------------------------------------------

# 10. SIZE SYSTEM

Create reusable global size data.

Examples:

``` text
XS
S
M
L
XL
XXL
```

Create reusable size charts:

``` text
Men's T-Shirt
Women's T-Shirt
Men's Jeans
Women's Jeans
Shoes
```

A product can select a global size chart.

A product should also be able to use a custom size chart when required.

Customer product page must expose a clear "Size Guide" action when the
product has a size chart.

------------------------------------------------------------------------

# 11. COLOR SYSTEM

Maintain a reusable color master.

Product variants reference colors.

Customer UI can display color swatches.

Selecting a color should update available variants and, when configured,
the product image.

------------------------------------------------------------------------

# 12. INVENTORY

Inventory must work at variant level when variants exist.

Example:

``` text
Black / M
Stock = 20

Black / L
Stock = 5
```

Do not use one stock number for the entire product when variant-level
stock exists.

Reuse the GreenTree inventory behavior where it is compatible.

------------------------------------------------------------------------

# 13. CUSTOMER HOMEPAGE

Use the Luxora reference as visual inspiration, not as a literal copy.

Recommended structure:

``` text
Header
Hero
Benefits
Categories
Featured Products
New Arrivals
Best Sellers
Sale / Promotional Section
Dynamic Custom Sections
Footer
```

All business/product content must be API-driven.

Admin must be able to control homepage content.

------------------------------------------------------------------------

# 14. DYNAMIC HERO SYSTEM

Reuse the GreenTree dynamic homepage/banner concept if the existing
implementation is suitable.

Hero banner fields may include:

``` text
title
subtitle
image
mobileImage
buttonText
buttonUrl
displayOrder
active
startDate
endDate
```

Customer frontend retrieves active banners from the backend.

Do not hardcode hero products or banners.

------------------------------------------------------------------------

# 15. PRODUCT LISTING PAGE

Customer product listing should support:

-   Category.
-   Subcategory.
-   Search.
-   Product code.
-   SKU.
-   Brand.
-   Size.
-   Color.
-   Price range.
-   Availability.
-   Rating.
-   Sorting.
-   Pagination.

Use server-side filtering/pagination where appropriate.

Do not load the entire catalog into the browser just to filter it.

------------------------------------------------------------------------

# 16. PRODUCT DETAILS PAGE

Recommended sections:

``` text
Product Images
Product Name
Rating
Price
Discount
Color Selection
Size Selection
Size Guide
Quantity
Add to Cart
Buy Now
Delivery Check
Product Details
Attributes
Material/Care
Reviews
Shipping/Returns
```

The selected variant must determine:

-   SKU.
-   Price.
-   Stock.
-   Image.
-   Availability.

------------------------------------------------------------------------

# 17. CART

Cart items must reference:

``` text
productId
variantId
quantity
```

Display selected:

``` text
Product
Color
Size
Price
Quantity
Subtotal
```

Server must validate current price and stock before order creation.

------------------------------------------------------------------------

# 18. WISHLIST

Reuse GreenTree wishlist logic where appropriate.

Wishlist should reference the product.

Customer should be able to:

-   Add.
-   Remove.
-   View.
-   Move to cart.

------------------------------------------------------------------------

# 19. CUSTOMER MANAGEMENT

Reuse GreenTree customer-management functionality.

Admin must be able to create a customer with:

``` text
Name
Mobile
Basic details
Temporary password
```

Follow the existing secure password handling.

Never store plaintext passwords.

Customer list should support:

-   Search.
-   Pagination.
-   View details.
-   Order history.
-   Cart.
-   Wishlist.
-   Payment history.
-   Due amount where applicable.

------------------------------------------------------------------------

# 20. ADMIN-CREATED ORDER

Reuse the GreenTree admin order creation flow.

Admin should be able to:

1.  Select customer.
2.  Add products.
3.  Select variants.
4.  Set quantity.
5.  Apply discount where permitted.
6.  Calculate totals.
7.  Record payment.
8.  Record due amount.
9.  Generate invoice.
10. Create shipping information where required.

The resulting order must use the same core Order model used by
customer-created orders.

Do not create a completely separate `AdminOrder` model.

------------------------------------------------------------------------

# 21. CUSTOMER-CREATED ORDER

Customer flow:

``` text
Product
→ Cart
→ Checkout
→ Address
→ Shipping
→ Razorpay
→ Order
→ Invoice/payment state
→ Shipping
→ Tracking
```

Reuse GreenTree behavior where appropriate.

------------------------------------------------------------------------

# 22. ORDER MODEL

Admin-created and customer-created orders must share one order model.

Possible source values:

``` text
customer
admin
reseller
```

Order should contain:

``` text
orderNumber
customer
items
subtotal
discount
tax
shippingCharge
totalAmount
paidAmount
dueAmount
paymentStatus
orderStatus
shipping
source
createdBy
```

------------------------------------------------------------------------

# 23. ORDER ITEM SNAPSHOT

When an order is created, save the relevant product information as an
order snapshot.

Example:

``` text
productId
variantId
productCode
productName
sku
size
color
quantity
price
discount
finalPrice
image
```

Reason:

Future product edits must not change historical order information.

------------------------------------------------------------------------

# 24. INVOICE

Admin invoice workflow must support:

``` text
Customer
Order
Products
Subtotal
Discount
Tax
Shipping
Grand Total
Paid
Due
Payment Status
Invoice Number
```

Reuse GreenTree invoice generation if technically suitable.

Invoice PDF/print should preserve the existing business behavior while
adapting branding for YOUNORA.

------------------------------------------------------------------------

# 25. RAZORPAY

Reuse the proven GreenTree Razorpay integration.

Do not create a second payment implementation unless necessary.

Payment states:

``` text
Pending
Paid
Partially Paid
Failed
Refunded
```

Backend must validate payment status.

Do not trust frontend payment amount/status.

Use webhook verification where supported by the existing architecture.

Never expose Razorpay secret credentials in React.

------------------------------------------------------------------------

# 26. DUE PAYMENT

Admin order details must clearly show:

``` text
Order Total
Paid Amount
Due Amount
Payment Status
```

Example:

``` text
Total: ₹5,000
Paid:  ₹2,000
Due:   ₹3,000
Status: Partially Paid
```

Reuse GreenTree due-payment logic if it already exists.

------------------------------------------------------------------------

# 27. BIGSHIP SHIPPING

Reuse the GreenTree BigShip backend and frontend flow where possible.

Required flow:

``` text
Order Confirmed
→ Packed
→ Shipped
→ In Transit
→ Out for Delivery
→ Delivered
```

Admin can manually enter:

``` text
Carrier Name
AWB Number
Shipping Date
```

Customer can see shipment status and tracking details.

Do not redesign the shipping business flow without first inspecting
GreenTree.

------------------------------------------------------------------------

# 28. SHIPPING DATA

Order shipping information may contain:

``` text
carrier
awb
trackingUrl
status
shippedAt
deliveredAt
```

Exact fields must follow the existing GreenTree implementation after
inspection.

------------------------------------------------------------------------

# 29. RETURN SYSTEM

Requirement:

**Returns will be handled through phone support.**

Do not build an advanced automated reverse logistics system in V2.

Customer:

``` text
Order
→ Request Return
→ Select Reason
→ Submit
```

Admin:

``` text
Return Request
→ Contact Customer by Phone
→ Approve / Reject
→ Update Status
```

Suggested statuses:

``` text
Requested
Contacted
Approved
Rejected
Completed
Refunded
```

------------------------------------------------------------------------

# 30. REVIEW SYSTEM

Customer can submit:

``` text
Star Rating
Comment
```

No review images.

Admin moderation:

``` text
Pending
Approved
Rejected
```

Only approved reviews appear publicly.

------------------------------------------------------------------------

# 31. SEARCH

Use one global search.

Search should support:

``` text
Product Name
Product Code / Batch Number
SKU
Brand
Category
Tags
```

Example:

``` text
GT-TS-000123
```

should find the product.

Example:

``` text
GT-TS-000123-BLK-M
```

may find the corresponding variant/product.

Do not create a separate search page for batch numbers.

------------------------------------------------------------------------

# 32. RESELLER SYSTEM

Implement a simple Meesho-inspired reseller system.

Do not blindly copy Meesho's entire business model.

First implement:

``` text
Customer
→ Apply as Reseller
→ Admin Approval
→ Reseller Account
```

Admin can configure reseller pricing/margin rules.

Example:

``` text
Customer price: ₹999
Reseller price: ₹799
Potential margin: ₹200
```

Exact commission logic must remain configurable.

------------------------------------------------------------------------

# 33. RESELLER ATTRIBUTION

A reseller can share a product.

The shared link should preserve reseller attribution.

Conceptually:

``` text
Product
+
Reseller ID
```

When a customer purchases through the reseller link:

``` text
Order
├── customer
├── product
└── reseller
```

Then calculate the reseller commission.

Do not allow the frontend to decide the final commission amount.

Backend must calculate it.

------------------------------------------------------------------------

# 34. SHARED PRODUCT LINKS

The existing product share feature should evolve into the new platform's
share system.

Example:

``` text
Product:
Jarvi Red 1 Guava Plant

Current route:
https://greentreenursery.in/product/69f5d57d39304841c7c30342
```

For YOUNORA, use the new platform's canonical product route.

Future smart-link integration can support:

``` text
App installed
→ Open product in app

App not installed
→ Play Store

Desktop/browser
→ Website product page
```

If reseller attribution is enabled, the link must preserve the reseller
identifier.

Do not hardcode a third-party smart-link service into the frontend
before the final service decision is made.

------------------------------------------------------------------------

# 35. APP / DEEP LINKING

The Android app is already published, but the wrapper technology is
currently unknown.

Therefore:

-   Do not assume WebView.
-   Do not assume TWA.
-   Do not assume Capacitor.
-   Inspect the Android project if available.
-   If Android source is unavailable, document the required Android-side
    integration separately.

For smart deep linking, the website must still have a valid browser
product route.

Do not break the normal web route.

------------------------------------------------------------------------

# 36. ADMIN HOMEPAGE MANAGEMENT

Admin should manage:

``` text
Hero banners
Category sections
Featured products
New arrivals
Best sellers
Sale sections
Custom product sections
```

Each section should support:

``` text
Title
Products
Order
Active
```

Customer homepage loads this configuration through an API.

------------------------------------------------------------------------

# 37. ADMIN DASHBOARD

Recommended metrics:

``` text
Total Sales
Total Orders
Pending Orders
Customers
Products
Low Stock
Revenue
Paid
Due
Returns
Pending Reviews
Resellers
```

Recent orders table:

``` text
Order ID
Customer
Items
Amount
Paid
Due
Status
Shipping
Action
```

Do not overcomplicate dashboard analytics in the first implementation.

------------------------------------------------------------------------

# 38. AUTHORIZATION

Roles should be explicit.

Possible roles:

``` text
admin
staff
customer
reseller
```

Admin/staff permissions should be designed according to existing
GreenTree role behavior.

Do not rely on frontend route hiding as security.

Backend must enforce authorization.

------------------------------------------------------------------------

# 39. VALIDATION

Backend validation is required for:

-   Product.
-   Variant.
-   Price.
-   Stock.
-   Customer.
-   Order.
-   Payment.
-   Review.
-   Return.
-   Reseller.
-   Coupon.

Frontend validation improves UX but is not a security boundary.

------------------------------------------------------------------------

# 40. DATABASE INDEXING

During implementation, identify indexes for frequently searched fields.

Potential indexes:

``` text
productCode
slug
SKU
category
subcategory
status
customer mobile
orderNumber
payment status
order status
createdAt
```

Do not add indexes blindly.

Use actual query patterns.

------------------------------------------------------------------------

# 41. PAGINATION

Use pagination for:

-   Products.
-   Customers.
-   Orders.
-   Reviews.
-   Returns.
-   Resellers.
-   Invoices.

Do not fetch thousands of records into one frontend request.

------------------------------------------------------------------------

# 42. ERROR HANDLING

API errors should use consistent responses.

Frontend should show meaningful messages.

Do not expose stack traces or sensitive backend errors to customers.

------------------------------------------------------------------------

# 43. IMAGE MANAGEMENT

Reuse the existing GreenTree image upload/storage solution if it is
reliable.

Product media should support:

-   Main image.
-   Gallery.
-   Variant image.
-   Mobile image where needed.
-   Hero banner.

Do not store large raw image binaries directly in MongoDB unless the
existing architecture specifically requires it.

------------------------------------------------------------------------

# 44. SEO

Customer product pages should support:

``` text
SEO title
Meta description
Canonical URL
Product slug
```

Product structured data can be considered after the core ecommerce flow
is stable.

------------------------------------------------------------------------

# 45. PHASE 0 --- GREEN TREE CODE AUDIT

## Objective

Understand the existing GreenTree frontend and backend before writing
YOUNORA code.

## Agent Prompt

``` text
You are a senior full-stack architect joining an existing ecommerce project.

You have access to:
1. GreenTree frontend source code.
2. GreenTree backend source code.
3. YOUNORA_V2_SCOPE_AND_PHASE_PLAN.md.

DO NOT write new feature code yet.

First inspect the GreenTree codebase deeply.

Inspect:

Frontend:
- folder structure
- routing
- layouts
- authentication
- admin dashboard
- customer management
- product management
- cart
- wishlist
- orders
- invoice
- payment
- shipping
- homepage/banner
- inventory
- API client
- Redux/state management
- reusable components
- styling system

Backend:
- folder structure
- models
- controllers
- services
- routes
- middleware
- authentication
- authorization
- customer management
- products
- cart
- wishlist
- orders
- invoices
- payments
- Razorpay
- BigShip
- inventory
- shipping status
- homepage/banner
- validation
- error handling

For every major feature classify it:

REUSE
REFACTOR
REBUILD

For each classification explain why.

Create a detailed report:

GREEN TREE REUSE MAP

Columns:
Feature | Existing Files | Backend APIs | Data Models | Decision | Reason | YOUNORA Changes Needed

Also identify:
- duplicate code
- tightly coupled modules
- risky dependencies
- hardcoded values
- security concerns
- production issues
- code that should not be copied

Do not modify existing code.

Do not generate YOUNORA feature code.

End with:
1. Recommended reusable modules.
2. Modules requiring refactor.
3. Modules requiring rebuild.
4. Suggested YOUNORA architecture.
5. Migration/integration risks.
6. Files that should be used as implementation references in later phases.
```

## Deliverable

A detailed audit report.

No feature implementation.

------------------------------------------------------------------------

# 46. PHASE 1 --- ARCHITECTURE + DATABASE FOUNDATION

## Objective

Design the new YOUNORA architecture based on the actual GreenTree audit.

## Agent Prompt

``` text
Using the completed GreenTree audit and YOUNORA V2 scope, design the final YOUNORA architecture.

Do not build customer UI yet.

Do not copy GreenTree blindly.

Define:

1. Frontend architecture.
2. Backend architecture.
3. Folder structure.
4. Authentication architecture.
5. Role architecture.
6. MongoDB models.
7. Model relationships.
8. API route structure.
9. Error handling.
10. Validation strategy.
11. Image handling.
12. Environment variables.
13. External service integration boundaries.

Required roles:
- admin
- staff
- customer
- reseller

Required entities:
- User/Customer
- Product
- ProductVariant
- Category
- Subcategory
- Attribute
- Size
- Color
- SizeChart
- Inventory
- Cart
- Wishlist
- Order
- OrderItem
- Payment
- Invoice
- Shipment
- Review
- ReturnRequest
- Coupon
- Homepage
- HeroBanner
- Reseller
- Commission

Do not create unnecessary models.

Explain which GreenTree models can be reused and which must be redesigned.

Create:
- ER-style relationship description.
- API endpoint map.
- Folder structure.
- Data ownership rules.
- Product/variant rules.
- Order/payment/shipping rules.

Important:
Admin-created orders and customer-created orders must use the same Order model.

Product price, stock, payment amount and commission must be validated by the backend.

Finish with an implementation checklist for Phase 2.
```

------------------------------------------------------------------------

# 47. PHASE 2 --- AUTH + CUSTOMER FOUNDATION

## Objective

Implement authentication, customer management and roles.

## Agent Prompt

``` text
Implement YOUNORA authentication and customer foundation.

First compare the required implementation with GreenTree authentication and reuse stable code where appropriate.

Implement:
- login
- logout
- protected routes
- role-based authorization
- customer creation by admin
- customer profile
- temporary password flow
- secure password storage
- customer list
- customer search
- pagination
- customer details

Roles:
admin
staff
customer
reseller

Admin must be able to create:
- name
- mobile
- basic details
- temporary password

Never store plaintext passwords.

Backend must enforce authorization.

Do not implement product, cart, order or reseller business logic yet.

Preserve the project's existing authentication conventions where they are sound.

Test:
- admin login
- staff authorization
- customer login
- unauthorized API request
- invalid credentials
- customer creation
- duplicate mobile/email handling if applicable.
```

------------------------------------------------------------------------

# 48. PHASE 3 --- CATEGORY + ATTRIBUTE + SIZE + COLOR SYSTEM

## Objective

Build the catalog foundation before product creation.

## Agent Prompt

``` text
Implement the YOUNORA catalog configuration system.

Build:
- categories
- subcategories
- attribute definitions
- category-specific attribute mapping
- global sizes
- colors
- global size charts
- custom product size-chart support

Requirements:

Category:
Men
Women
Accessories
etc.

Subcategory:
T-Shirts
Shirts
Jeans
etc.

Category-specific attributes must be configurable.

Examples:
T-Shirt:
Fabric, Fit, Neck, Sleeve, Pattern, Gender

Jeans:
Fabric, Fit, Rise, Waist, Length, Pattern

Shoes:
Material, Sole Material, Closure, Toe Shape

Do not hardcode category-specific attributes into React.

Admin should configure them.

Global size charts should be reusable by multiple products.

Do not build product variants yet unless needed for testing the catalog configuration.

Use GreenTree category architecture only where reusable; do not force its old product assumptions into the new system.

Implement validation and pagination where appropriate.

End with API documentation for the catalog configuration endpoints.
```

------------------------------------------------------------------------

# 49. PHASE 4 --- PRODUCT + VARIANT + INVENTORY

## Objective

Build the central product system.

## Agent Prompt

``` text
Implement the YOUNORA product system.

This is a critical phase.

Build:
- Product
- ProductVariant
- productCode
- SKU
- images
- category
- subcategory
- dynamic attributes
- sizes
- colors
- size chart
- pricing
- discount pricing
- stock
- status
- tags
- brand
- slug

Rules:

1. productCode is the business-facing global product identifier.
2. MongoDB _id remains internal.
3. SKU identifies a specific purchasable variant.
4. Size/color combinations become variants.
5. Variant-level stock is supported.
6. Product-level stock must not override variant stock when variants exist.
7. Backend validates all price and stock values.

Example:
Black / M
Black / L
White / M

Each variant must have its own SKU and stock.

Admin product form must dynamically show fields based on category/subcategory.

Variant combinations should be generated from selected options.

Support:
- main image
- gallery
- variant images
- mobile image if existing architecture supports it

Reuse/refactor GreenTree image and inventory code where appropriate.

Do not build customer storefront yet.

Test:
- product creation
- variant generation
- SKU uniqueness
- productCode uniqueness
- stock update
- category-specific attributes
- size chart assignment
- invalid variant data.
```

------------------------------------------------------------------------

# 50. PHASE 5 --- CUSTOMER STOREFRONT

## Objective

Build the modern ecommerce UI using the Luxora reference as design
inspiration.

## Agent Prompt

``` text
Build the YOUNORA customer storefront.

Use the supplied Luxora reference image for visual direction.

Do not copy its branding or exact assets.

Required pages:
- Home
- Shop
- Category
- Product Listing
- Product Details
- Search
- Cart
- Wishlist
- Checkout

Home:
- header
- search
- navigation
- hero
- category showcase
- featured products
- new arrivals
- best sellers
- promotional sections
- footer

All product/category/content data must come from backend APIs.

Do not hardcode products.

Product listing:
- filters
- sorting
- pagination
- search
- size
- color
- category
- price
- availability

Product card:
- image
- badge
- name
- price
- discount
- rating
- wishlist
- quick action where appropriate

Product details:
- image gallery
- product name
- rating
- price
- discount
- color
- size
- size guide
- quantity
- add to cart
- buy now
- delivery information
- details
- attributes
- reviews
- shipping/returns

Selected variant must control SKU, price, stock and image.

Use existing GreenTree frontend patterns only where they make sense.

Do not copy the GreenTree visual design.

Responsive requirements:
- mobile
- tablet
- desktop

Keep the design clean and simple rather than over-designed.
```

------------------------------------------------------------------------

# 51. PHASE 6 --- CART + WISHLIST + CHECKOUT

## Objective

Connect storefront to real backend commerce flows.

## Agent Prompt

``` text
Implement customer commerce flows.

Reuse GreenTree cart/wishlist logic where appropriate, but adapt cart items for ProductVariant.

Cart item must contain:
- productId
- variantId
- quantity

Display:
- product
- variant
- size
- color
- price
- quantity
- subtotal

Implement:
- add to cart
- update quantity
- remove
- wishlist
- move wishlist item to cart
- checkout

Before order creation, backend must verify:
- current product exists
- variant exists
- stock is sufficient
- current price
- discount rules

Never trust frontend totals.

Do not create the final payment integration if it belongs in the next phase.
```

------------------------------------------------------------------------

# 52. PHASE 7 --- ORDERS + ADMIN ORDERS + INVOICES

## Objective

Connect customer orders and admin-created orders.

## Agent Prompt

``` text
Implement the order and invoice system.

Use GreenTree order/invoice architecture as the primary reference.

Important:
Customer-created and admin-created orders must use the same Order model.

Order source:
- customer
- admin
- reseller

Admin must be able to:
- select customer
- add product
- select variant
- set quantity
- apply allowed discount
- calculate totals
- record payment
- calculate due
- create invoice

Customer order flow must create the same order structure.

Order items must store historical snapshots:
- productId
- variantId
- productCode
- productName
- SKU
- size
- color
- quantity
- price
- discount
- finalPrice
- image

Implement:
- order list
- order details
- status
- payment summary
- paid amount
- due amount
- invoice
- invoice PDF/print

Prevent duplicate order creation.

Preserve GreenTree business behavior where appropriate.

Do not redesign the order lifecycle without documenting why.
```

------------------------------------------------------------------------

# 53. PHASE 8 --- RAZORPAY

## Objective

Reuse GreenTree's working Razorpay implementation.

## Agent Prompt

``` text
Integrate Razorpay using the existing GreenTree implementation as the primary reference.

First inspect:
- Razorpay frontend integration
- backend order creation
- signature verification
- payment confirmation
- webhook handling if present
- payment status update
- failure handling

Reuse stable code where possible.

Adapt it to YOUNORA's new Order and Payment models.

Required states:
- pending
- paid
- partially_paid
- failed
- refunded

Requirements:
- backend validates payment
- frontend never controls payment status
- frontend never controls final payable amount
- secrets remain server-side
- duplicate callbacks/webhooks must not create duplicate payment records

Support:
- customer checkout payment
- admin-recorded payment where applicable
- due payment tracking

Test successful, failed, duplicate and partial payment scenarios.
```

------------------------------------------------------------------------

# 54. PHASE 9 --- BIGSHIP SHIPPING

## Objective

Reuse the GreenTree BigShip flow.

## Agent Prompt

``` text
Implement YOUNORA shipping using GreenTree BigShip implementation as the primary reference.

First inspect every GreenTree shipping-related:
- service
- controller
- route
- model
- frontend page
- status handling
- manual AWB handling

Reuse stable integration code.

Requirements:
- carrier name
- AWB
- shipment status
- tracking information
- customer tracking
- admin shipment management

Support manual:
Carrier
AWB

Order lifecycle should follow the proven GreenTree behavior unless a documented requirement requires change.

Customer should see:
Confirmed
Packed
Shipped
In Transit
Out for Delivery
Delivered

Do not create a second unrelated shipping architecture.
```

------------------------------------------------------------------------

# 55. PHASE 10 --- REVIEWS + RETURNS

## Objective

Implement simple review moderation and phone-based returns.

## Agent Prompt

``` text
Implement reviews and returns.

REVIEWS

Customer can submit:
- star rating
- comment

No image upload.

Review status:
- pending
- approved
- rejected

Only approved reviews appear publicly.

Admin can:
- view
- approve
- reject

Prevent duplicate review behavior according to the chosen business rule.

RETURNS

Requirement:
Returns are handled through phone support.

Customer:
Order
→ Request Return
→ Reason
→ Submit

Admin:
View request
→ Contact customer by phone
→ Approve or Reject
→ Update status

Statuses:
requested
contacted
approved
rejected
completed
refunded

Do not build automated reverse logistics in V2.

Reuse GreenTree patterns only where they are relevant.
```

------------------------------------------------------------------------

# 56. PHASE 11 --- RESELLER SYSTEM

## Objective

Build a simple Meesho-inspired reseller system.

## Agent Prompt

``` text
Implement the YOUNORA reseller system.

Do not copy Meesho's entire business model.

Implement a simple production-ready reseller foundation.

Flow:

Customer
→ Apply for reseller
→ Admin approval
→ Reseller account

Admin can configure reseller pricing/margin.

Potential model:

Normal price: ₹999
Reseller price: ₹799

Reseller can share product links.

Shared link must preserve reseller attribution.

When customer purchases:
Order
→ product
→ reseller
→ commission

Backend must calculate commission.

Frontend must not be trusted for commission.

Implement:
- reseller application
- approval/rejection
- reseller profile
- reseller status
- reseller pricing/margin
- reseller order attribution
- commission
- commission history
- admin management

Keep the first version simple.

Do not implement complex payout automation unless explicitly required.

Use existing authentication/customer architecture.
```

------------------------------------------------------------------------

# 57. PHASE 12 --- DYNAMIC HOMEPAGE CMS

## Objective

Make homepage content fully admin-controlled.

## Agent Prompt

``` text
Implement dynamic homepage management.

Reuse GreenTree homepage/banner management where appropriate.

Admin must manage:

Hero banners
Category sections
Featured products
New arrivals
Best sellers
Sale sections
Custom product sections

Each section should support:
- title
- products
- order
- active/inactive

Hero banner:
- title
- subtitle
- desktop image
- mobile image where supported
- button text
- button URL
- order
- active
- optional scheduling

Customer homepage must retrieve this configuration from API.

Do not hardcode homepage product lists.

Do not require redeployment to change homepage content.
```

------------------------------------------------------------------------

# 58. PHASE 13 --- SEARCH + FILTERS + SEO

## Objective

Make catalog discoverable and production-ready.

## Agent Prompt

``` text
Implement production-ready product search and filtering.

Global search should support:
- product name
- productCode / batch number
- SKU
- brand
- category
- tags

Example:
GT-TS-000123
must find the product.

Example:
GT-TS-000123-BLK-M
should identify the related variant/product.

Use one global search interface.

Do not create separate batch-number search.

Implement filters:
- category
- subcategory
- size
- color
- brand
- price
- rating
- availability

Use server-side pagination/filtering.

Add appropriate MongoDB indexes based on actual query patterns.

SEO:
- slug
- SEO title
- meta description
- canonical URL

Do not overbuild SEO before core commerce is stable.
```

------------------------------------------------------------------------

# 59. PHASE 14 --- ADMIN DASHBOARD + REPORTS

## Objective

Adapt GreenTree dashboard into YOUNORA.

## Agent Prompt

``` text
Build the YOUNORA admin dashboard using the GreenTree CRM dashboard as the functional reference.

Keep the interface simple.

Show:
- total sales
- total orders
- customers
- products
- low stock
- revenue
- paid
- due
- pending orders
- returns
- pending reviews
- resellers

Recent orders:
- order ID
- customer
- items
- amount
- paid
- due
- status
- shipping
- action

Use real backend data.

Do not hardcode dashboard numbers.

Reuse GreenTree dashboard components where practical but adapt the visual structure to the new project.
```

------------------------------------------------------------------------

# 60. PHASE 15 --- SECURITY + PRODUCTION HARDENING

## Objective

Prepare the application for real users.

## Agent Prompt

``` text
Perform a production-readiness review of YOUNORA.

Inspect:
- authentication
- authorization
- JWT handling
- password security
- input validation
- API security
- CORS
- rate limiting where appropriate
- file upload security
- payment verification
- webhook verification
- stock validation
- price validation
- reseller commission validation
- MongoDB query safety
- error handling
- logging
- sensitive environment variables

Check that:
- admin-only endpoints cannot be called by customers
- customer cannot modify another customer's order
- frontend cannot change product price
- frontend cannot increase available stock
- frontend cannot create arbitrary commission
- payment status cannot be spoofed

Remove:
- console secrets
- hardcoded credentials
- unnecessary debug logs
- dead code

Do not introduce large infrastructure changes unless necessary.

Provide a security findings report before fixing high-risk issues.
```

------------------------------------------------------------------------

# 61. PHASE 16 --- TESTING

## Objective

Test the complete business flow.

## Agent Prompt

``` text
Test YOUNORA end-to-end.

Create a test matrix for:

AUTH
- admin
- staff
- customer
- reseller

PRODUCT
- product
- variants
- size
- color
- SKU
- productCode
- stock

CUSTOMER
- admin creation
- login
- profile

CART
- add
- update
- remove
- variant selection

WISHLIST
- add
- remove

ORDER
- customer-created
- admin-created
- reseller-created
- duplicate prevention

PAYMENT
- success
- failure
- partial
- duplicate webhook
- refund

INVOICE
- generation
- PDF
- paid/due

SHIPPING
- carrier
- AWB
- status updates
- customer tracking

REVIEW
- submission
- moderation
- public display

RETURN
- request
- phone handling status
- approval/rejection
- refund

RESELLER
- application
- approval
- share
- attribution
- commission

SEARCH
- name
- productCode
- SKU
- category

HOMEPAGE
- banner
- product sections
- active/inactive

Responsive test:
- mobile
- tablet
- desktop

Fix only confirmed issues.
Do not refactor unrelated code during testing.
```

------------------------------------------------------------------------

# 62. PHASE 17 --- DEPLOYMENT

## Objective

Prepare production deployment.

## Agent Prompt

``` text
Prepare YOUNORA for production deployment.

Frontend:
- production environment variables
- API base URL
- build verification
- routing configuration
- asset handling

Backend:
- production environment
- MongoDB connection
- CORS
- secure secrets
- logging
- error handling

External services:
- Razorpay production credentials
- BigShip production credentials
- image storage
- email/SMS

Verify:
- HTTPS
- API connectivity
- authentication
- payment
- webhook
- shipping
- image uploads
- product routes
- admin routes
- customer routes

Do not expose secrets in frontend build.

Provide:
- deployment checklist
- environment variable checklist
- rollback considerations
- post-deployment smoke-test checklist.
```

------------------------------------------------------------------------

# 63. PHASE 18 --- FINAL DOCUMENTATION

## Objective

Create maintainable project documentation.

## Agent Prompt

``` text
Create final YOUNORA documentation.

Include:

1. Project overview.
2. Technology stack.
3. Folder structure.
4. Authentication.
5. Roles.
6. Product architecture.
7. Variant system.
8. Category/attribute system.
9. Size charts.
10. Inventory.
11. Cart.
12. Wishlist.
13. Orders.
14. Admin-created orders.
15. Invoices.
16. Razorpay.
17. BigShip.
18. Reviews.
19. Returns.
20. Reseller system.
21. Commission.
22. Homepage CMS.
23. Search.
24. API endpoints.
25. Environment variables.
26. Deployment.
27. Testing.
28. Known limitations.
29. Future improvements.

Also create a GreenTree Reuse Map documenting:
- what was reused
- what was refactored
- what was rebuilt
- why each decision was made.
```

------------------------------------------------------------------------

# 64. IMPORTANT IMPLEMENTATION RULE FOR ANTIGRAVITY

Never ask the coding agent to complete all phases in one request.

Use:

``` text
Phase 0
↓
Review result
↓
Phase 1
↓
Review result
↓
Phase 2
↓
...
```

After each phase:

1.  Run the application.
2.  Test the affected feature.
3.  Check backend APIs.
4.  Check browser console.
5.  Check server logs.
6.  Check database changes.
7.  Review modified files.
8.  Fix issues.
9.  Commit the phase.

Do not start the next phase if the current phase has unresolved critical
errors.

------------------------------------------------------------------------

# 65. CODE QUALITY RULES

The agent must:

-   Use meaningful names.
-   Keep controllers thin when services are appropriate.
-   Avoid duplicated business logic.
-   Reuse utilities.
-   Keep API response structures consistent.
-   Validate request data.
-   Handle async errors.
-   Avoid giant React components.
-   Extract reusable components.
-   Avoid unnecessary global state.
-   Keep secrets server-side.
-   Add comments only where logic needs explanation.
-   Do not rewrite working code without reason.

------------------------------------------------------------------------

# 66. DO NOT DO THESE THINGS

Never:

-   Copy the entire GreenTree project blindly.
-   Change the technology stack without reason.
-   Replace JavaScript with TypeScript.
-   Hardcode products.
-   Hardcode prices.
-   Hardcode inventory.
-   Trust frontend payment data.
-   Trust frontend commission calculations.
-   Create separate admin/customer order models unnecessarily.
-   Create separate batch-number search.
-   Create separate products for each size/color.
-   Build image reviews.
-   Build complex return logistics in V2.
-   Build unnecessary microservices.
-   Add unnecessary dependencies.
-   Rewrite Razorpay or BigShip if GreenTree implementation is stable.
-   Break existing GreenTree business behavior without documenting the
    reason.

------------------------------------------------------------------------

# 67. BUSINESS RULES TO CONFIRM BEFORE FINAL IMPLEMENTATION

If the owner has not yet defined these rules, keep them configurable or
mark them as assumptions.

### Reseller

-   Who can become a reseller?
-   Does admin approve manually?
-   Fixed reseller price or percentage discount?
-   Commission based on product or order?
-   When does commission become payable?
-   Can reseller place an order for their customer?

### Returns

-   Return period?
-   Which products are returnable?
-   Who pays return shipping?
-   Refund method?
-   Partial return allowed?

### Product

-   Is productCode globally unique?
-   Is SKU required for every variant?
-   Can a product have no size?
-   Can a product have no color?
-   Can one product use multiple size charts?

### Orders

-   Can admin edit an order after creation?
-   Can admin partially fulfill an order?
-   Can an order contain products from multiple categories?
-   Can an order be partially paid?

### Shipping

-   One shipment per order or multiple shipments?
-   Can admin manually update every status?
-   Is BigShip always used or only for selected orders?

### Payment

-   Can admin record cash/bank/UPI payment manually?
-   Can customers pay partial amounts?
-   How are refunds recorded?

These decisions should be documented before implementing the affected
business rule.

------------------------------------------------------------------------

# 68. DEFINITION OF DONE

YOUNORA V2 is not considered complete merely because the frontend looks
correct.

A phase is complete only when:

``` text
UI works
+
API works
+
Database works
+
Validation works
+
Authorization works
+
Error handling works
+
Existing related flows remain intact
```

For example, Product Management is not complete when the admin can
create a product visually.

It is complete when:

``` text
Admin creates product
        ↓
Backend validates
        ↓
MongoDB saves product
        ↓
Variants saved
        ↓
SKU/productCode unique
        ↓
Stock saved
        ↓
Customer API retrieves product
        ↓
Product listing displays it
        ↓
Product details displays it
        ↓
Variant selection works
        ↓
Cart receives correct variant
```

------------------------------------------------------------------------

# 69. FINAL DEVELOPMENT ORDER

Use this exact order:

``` text
PHASE 0
GreenTree Audit

        ↓

PHASE 1
Architecture + Database Foundation

        ↓

PHASE 2
Auth + Customer

        ↓

PHASE 3
Category + Attribute + Size + Color

        ↓

PHASE 4
Product + Variant + Inventory

        ↓

PHASE 5
Customer Storefront

        ↓

PHASE 6
Cart + Wishlist + Checkout

        ↓

PHASE 7
Orders + Admin Orders + Invoice

        ↓

PHASE 8
Razorpay

        ↓

PHASE 9
BigShip Shipping

        ↓

PHASE 10
Reviews + Returns

        ↓

PHASE 11
Reseller System

        ↓

PHASE 12
Homepage CMS

        ↓

PHASE 13
Search + Filters + SEO

        ↓

PHASE 14
Admin Dashboard

        ↓

PHASE 15
Security + Production Hardening

        ↓

PHASE 16
Testing

        ↓

PHASE 17
Deployment

        ↓

PHASE 18
Documentation
```

------------------------------------------------------------------------

# 70. FINAL INSTRUCTION TO THE AI AGENT

``` text
You are not allowed to skip architectural reasoning just to produce code quickly.

The GreenTree source code is the reference implementation for reusable business flows, not the architecture of the entire new application.

YOUNORA must have a clean product/variant architecture suitable for garments and future product categories.

Reuse working GreenTree functionality where appropriate.

Refactor GreenTree functionality where the new data model requires it.

Rebuild functionality where YOUNORA's requirements are fundamentally different.

Keep the system simple, understandable and production-ready.

Do not over-engineer.

Do not hardcode business data.

Do not invent missing business rules silently.

Work phase by phase.

Before every phase:
- inspect dependencies
- identify reusable code
- identify required changes
- state the implementation plan

After every phase:
- report changed files
- report API changes
- report database changes
- report tests performed
- report unresolved issues
- wait for approval before moving to the next phase.

The final result must be a working ecommerce + CRM platform, not just a visually complete frontend.
```

------------------------------------------------------------------------

## End of YOUNORA V2 Master Implementation Plan
