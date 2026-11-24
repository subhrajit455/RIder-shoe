import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  Heart,
  Star,
} from 'lucide-react';
import { useCart, setPendingAction } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { formatPaise, useToast } from '@younora/shared-ui';
import { resolveImageUrl } from '../../utils/imageUrl';

/**
 * FeaturedCarousel — 3D Infinite Coverflow Carousel
 * Built using hardware-accelerated 3D transforms (translateX, translateZ, rotateY)
 * with real pointer capture, inertia drag, tap detection, and luxury styling.
 */
export function FeaturedCarousel({
  products = [],
  tag = 'Our Collection',
  title = 'Featured Products',
  subtitle = 'Explore our most popular creations loved by customers.',
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated } = useCustomerAuth();
  const { addToCart, toggleWishlist, isInWishlist } = useCart();

  const [selected, setSelected] = useState(0);

  const frameRef = useRef(null);
  const cardRefs = useRef([]);

  const positionRef = useRef(0);
  const targetRef = useRef(0);

  const widthRef = useRef(0);
  const animationRef = useRef(null);

  const dragRef = useRef(null);

  /*
   * 3D Coverflow Configuration
   */
  const ROTATE = 42;
  const DEPTH = 0.55;
  const PERSPECTIVE = 3;
  const FALLOFF = 0.62;
  const FADE = 0.12;
  const GAP = 0.08;

  // Below this much pointer movement (px), a press+release is treated as a tap/click
  const TAP_THRESHOLD = 6;

  /*
   * Responsive card width:
   * Mobile: ~160px - 180px
   * Tablet: ~240px - 260px
   * Desktop: ~300px
   */
  const CARD_WIDTH = 'clamp(160px, 36vw, 300px)';

  const count = products.length;

  const getIndex = useCallback(
    (position) => {
      if (!count) return 0;
      return ((Math.round(position) % count) + count) % count;
    },
    [count]
  );

  // 3D Card Math & Painting
  const paintCards = useCallback(() => {
    const width = widthRef.current;
    if (!width || !count) return;

    const pitch = width * (1 + GAP);
    const position = positionRef.current;

    cardRefs.current.forEach((card, index) => {
      if (!card) return;

      let offset = index - position;

      /*
       * Infinite coverflow wrap around circle
       */
      if (count > 1) {
        offset = ((offset % count) + count) % count;
        if (offset > count / 2) {
          offset -= count;
        }
      }

      const distance = Math.abs(offset);

      // Ramp: outer cards fall off progressively
      const ramp = Math.pow(distance, FALLOFF);

      // Rotate side cards
      const tilt = Math.min(ROTATE * ramp, 82) * Math.sign(offset);

      // 3D depth
      const translateZ = -DEPTH * width * ramp;

      // Side cards are clearly visible and fully interactive, matching the middle card
      const isVisible = count <= 2 || distance <= count / 2;
      card.style.opacity = isVisible ? '1' : '0';
      card.style.filter = 'none';
      card.style.pointerEvents = isVisible ? 'auto' : 'none';

      card.style.transform = `
        translateX(calc(-50% + ${offset * pitch}px))
        translateZ(${translateZ}px)
        rotateY(${-tilt}deg)
      `;

      card.style.zIndex = String(100 - Math.round(distance));
    });
  }, [count]);

  const settle = useCallback(
    (target) => {
      if (animationRef.current !== null) {
        window.cancelAnimationFrame(animationRef.current);
      }

      targetRef.current = target;
      setSelected(getIndex(target));

      const animate = () => {
        const current = positionRef.current;
        const remaining = target - current;

        if (Math.abs(remaining) < 0.0005) {
          positionRef.current = target;
          paintCards();
          animationRef.current = null;
          return;
        }

        positionRef.current += remaining * 0.16;
        paintCards();
        animationRef.current = window.requestAnimationFrame(animate);
      };

      animationRef.current = window.requestAnimationFrame(animate);
    },
    [getIndex, paintCards]
  );

  const move = useCallback(
    (amount) => {
      if (!count) return;
      const target = Math.round(targetRef.current) + amount;
      settle(target);
    },
    [count, settle]
  );

  const goTo = useCallback(
    (index) => {
      if (!count) return;
      const current = targetRef.current;
      const closestTarget =
        index + Math.round((current - index) / count) * count;
      settle(closestTarget);
    },
    [count, settle]
  );

  const lastClickRef = useRef(0);
  const handleProductClick = useCallback(
    (product) => {
      if (!product?.slug) return;
      const now = Date.now();
      if (now - lastClickRef.current < 300) return;
      lastClickRef.current = now;
      navigate(`/products/${product.slug}`);
    },
    [navigate]
  );

  // Pointer event handlers for gesture & drag
  const handlePointerDown = (event) => {
    if (!count) return;

    // Do not capture pointer if interacting with buttons, links, or inputs
    if (event.target.closest('button, a, input, select, textarea')) {
      return;
    }

    if (animationRef.current !== null) {
      window.cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    const cardEl = event.target.closest('[data-product-index]');
    const tappedIndex = cardEl
      ? Number(cardEl.getAttribute('data-product-index'))
      : null;

    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPosition: positionRef.current,
      velocity: 0,
      previousPosition: positionRef.current,
      previousTime: window.performance.now(),
      tappedIndex,
      moved: false,
    };
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;

    const width = widthRef.current;
    if (!width) return;

    const pitch = width * (1 + GAP);
    const now = window.performance.now();
    const previous = positionRef.current;

    positionRef.current =
      drag.startPosition - (event.clientX - drag.startX) / pitch;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > TAP_THRESHOLD) {
      drag.moved = true;
    }

    const elapsed = Math.max(now - drag.previousTime, 1);
    drag.velocity = ((positionRef.current - previous) / elapsed) * 1000;
    drag.previousTime = now;
    drag.previousPosition = positionRef.current;

    const currentIndex = getIndex(positionRef.current);
    if (currentIndex !== selected) {
      setSelected(currentIndex);
    }

    paintCards();
  };

  const handlePointerUp = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;

    dragRef.current = null;

    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    // A tap on a card without dragging navigates to product details
    if (!drag.moved && drag.tappedIndex !== null) {
      const product = products[drag.tappedIndex];
      if (product) {
        handleProductClick(product);
      }
      return;
    }

    // Inertia release
    const carried = Math.max(-2, Math.min(2, drag.velocity * 0.18));
    const target = Math.round(positionRef.current + carried);
    settle(target);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      move(-1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      move(1);
    }
  };

  // Measurement observer
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof window === 'undefined') return;

    const measure = () => {
      const firstCard = cardRefs.current[0];
      if (!firstCard) return;
      widthRef.current = firstCard.offsetWidth;
      paintCards();
    };

    measure();
    const ResizeObserverClass = window.ResizeObserver;
    if (!ResizeObserverClass) return;

    const observer = new ResizeObserverClass(measure);
    observer.observe(frame);

    return () => {
      observer.disconnect();
    };
  }, [count, paintCards]);

  useEffect(() => {
    return () => {
      if (animationRef.current !== null) {
        window.cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!count) return;
    window.requestAnimationFrame(() => {
      paintCards();
    });
  }, [count, paintCards]);

  if (!count) {
    return null;
  }

  const activeProduct = products[selected];

  return (
    <section className="w-full overflow-hidden bg-gradient-to-b from-[#FAF6F1] via-[#F7F2EB] to-[#FAF6F1] px-4 py-12 border-y border-[#EDE8DF]/60 sm:px-6 md:py-16 lg:py-20 select-none">
      <div className="mx-auto w-full max-w-7xl">
        {/* Section Header */}
        <div className="mb-4 text-center sm:mb-8">
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#8C6D58] sm:text-xs">
            {tag}
          </p>

          <h2 className="  text-2xl xs:text-3xl font-medium leading-snug tracking-[-0.02em] text-[#2B231F] sm:text-[2.3rem] md:text-[2.7rem] lg:text-[3rem] sm:leading-none">
            {title}
          </h2>

          {subtitle && (
            <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#7D746D] sm:mt-3 sm:text-sm md:text-base">
              {subtitle}
            </p>
          )}
        </div>

        {/* -----------------------------------------
            3D COVERFLOW
        ------------------------------------------ */}
        <div className="relative w-full">
          {/* LEFT BUTTON */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => move(-1)}
            aria-label="Previous collection"
            className="absolute left-1 sm:left-4 top-1/2 z-[40] -translate-y-1/2 rounded-full border border-white/80 bg-white/85 p-2 sm:p-3 text-[#2B231F] shadow-[0_5px_20px_rgba(0,0,0,0.12)] backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white hover:text-[#8C6D58] hover:shadow-[0_8px_25px_rgba(0,0,0,0.18)] active:scale-95 pointer-events-auto cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" />
          </button>

          {/* ---------------------------------------
              FRAME
          ---------------------------------------- */}
          <div
            ref={frameRef}
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label="Featured luxury products"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleKeyDown}
            className="relative mx-auto w-full cursor-grab overflow-hidden py-8 outline-none focus-visible:ring-2 focus-visible:ring-[#8C6D58] active:cursor-grabbing sm:py-10 md:py-12"
            style={{
              perspective: `calc(${CARD_WIDTH} * ${PERSPECTIVE})`,
              touchAction: 'pan-y',
            }}
          >
            {/* ---------------------------------------
                3D STAGE
            ---------------------------------------- */}
            <div
              className="relative mx-auto h-[290px] select-none sm:h-[400px] md:h-[450px] lg:h-[490px]"
              style={{
                transformStyle: 'preserve-3d',
              }}
            >
              {products.map((product, index) => {
                const rawImg =
                  product.colors?.[0]?.images?.[0]?.url ||
                  product.media?.images?.[0] ||
                  product.primaryImage ||
                  '/placeholder-garment.jpg';
                const pImg = resolveImageUrl(rawImg, '/placeholder-garment.jpg');

                const pPrice =
                  product.pricing?.sellingPrice ??
                  product.priceRange?.minSelling ??
                  0;
                const pMrp =
                  product.pricing?.mrp ?? product.priceRange?.minMrp ?? 0;
                const hasDiscount = pMrp > pPrice && pPrice > 0;

                const isCenter = index === selected;

                return (
                  <div
                    key={product._id || product.id || index}
                    ref={(node) => {
                      cardRefs.current[index] = node;
                    }}
                    data-product-index={index}
                    role="group"
                    aria-roledescription="slide"
                    aria-label={`${index + 1} of ${products.length}`}
                    onClick={() => handleProductClick(product)}
                    className="group absolute left-1/2 top-0 h-[290px] cursor-pointer overflow-hidden rounded-[20px] bg-[#EDE8DF] shadow-[0_20px_45px_rgba(43,35,31,0.22)] will-change-transform sm:h-[400px] sm:rounded-[24px] md:h-[450px] lg:h-[490px]"
                    style={{
                      width: CARD_WIDTH,
                      transformStyle: 'preserve-3d',
                      backfaceVisibility: 'hidden',
                    }}
                  >
                    {/* PRODUCT IMAGE */}
                    <img
                      src={pImg}
                      alt={product.name || product.title}
                      draggable={false}
                      className="absolute inset-0 h-full w-full select-none object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src =
                          'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80';
                      }}
                    />

                    {/* DARK GRADIENT OVERLAY */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1F1713]/95 via-[#2B231F]/30 to-transparent pointer-events-none" />

                    {/* TOP BADGE & WISHLIST */}
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between z-20 sm:top-4 sm:inset-x-4 pointer-events-auto">
                      <span className="px-2.5 py-0.5 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider bg-white/85 backdrop-blur-sm text-[#8C6D58] rounded-full shadow-xs">
                        {isCenter
                          ? 'BEST SELLER'
                          : index % 3 === 0
                            ? 'TRENDING'
                            : 'NEW'}
                      </span>

                      <button
                        type="button"
                        aria-label="Wishlist"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isAuthenticated) {
                            setPendingAction({
                              type: 'wishlist',
                              product,
                              redirectTo: '/',
                            });
                            toast.info(
                              'Please sign in to save items to your wishlist.'
                            );
                            navigate('/login?redirect=/');
                            return;
                          }
                          toggleWishlist(product);
                        }}
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all duration-200 active:scale-90 pointer-events-auto cursor-pointer ${isInWishlist(product._id || product.id)
                          ? 'bg-red-50 text-[#C05638]'
                          : 'bg-white/80 text-slate-600 hover:text-[#8C6D58] hover:bg-white'
                          }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2] ${isInWishlist(product._id || product.id)
                            ? 'fill-[#C05638] text-[#C05638]'
                            : ''
                            }`}
                        />
                      </button>
                    </div>

                    {/* BOTTOM CONTENT */}
                    <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-5 md:p-6 z-20 pointer-events-auto">
                      <div className="flex items-end justify-between gap-2 sm:gap-3">
                        {/* NAME & PRICE */}
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate   text-sm font-semibold leading-tight text-white sm:text-lg md:text-xl">
                            {product.name || product.title}
                          </h3>

                          {/* Star Rating */}
                          <div className="flex items-center gap-1 mt-1 text-amber-400">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            <span className="text-[10px] text-white/90 font-medium">
                              {(product.rating?.avg || 4.8).toFixed(1)}
                            </span>
                            <span className="text-[9px] text-white/60">
                              ({product.rating?.count || 120})
                            </span>
                          </div>

                          <div className="mt-1.5 flex items-baseline gap-2">
                            <span className="text-xs sm:text-base font-bold text-white">
                              {formatPaise(pPrice)}
                            </span>
                            {hasDiscount && (
                              <span className="text-[10px] sm:text-xs text-white/60 line-through">
                                {formatPaise(pMrp)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* ARROW / QUICK ACTION */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`Add ${product.name} to Cart`}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(event) => {
                              event.stopPropagation();
                              if (!isAuthenticated) {
                                setPendingAction({
                                  type: 'add_to_cart',
                                  product,
                                  variant: null,
                                  qty: 1,
                                  redirectTo: '/cart',
                                });
                                toast.info(
                                  'Please sign in to add items to your cart.'
                                );
                                navigate('/login?redirect=/cart');
                                return;
                              }
                              addToCart(product, null, 1);
                            }}
                            className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white/95 text-[#2B231F] shadow-lg transition-all duration-300 hover:scale-110 hover:bg-[#8C6D58] hover:text-white active:scale-95 pointer-events-auto cursor-pointer"
                          >
                            <ShoppingCart className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          </button>

                          <button
                            type="button"
                            aria-label={`Explore ${product.name}`}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(event) => {
                              event.stopPropagation();
                              handleProductClick(product);
                            }}
                            className="hidden xs:flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white/95 text-[#2B231F] shadow-lg transition-all duration-300 hover:scale-110 hover:bg-[#8C6D58] hover:text-white active:scale-95 pointer-events-auto cursor-pointer"
                          >
                            <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT BUTTON */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => move(1)}
            aria-label="Next collection"
            className="absolute right-1 sm:right-4 top-1/2 z-[40] -translate-y-1/2 rounded-full border border-white/80 bg-white/85 p-2 sm:p-3 text-[#2B231F] shadow-[0_5px_20px_rgba(0,0,0,0.12)] backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-white hover:text-[#8C6D58] hover:shadow-[0_8px_25px_rgba(0,0,0,0.18)] active:scale-95 pointer-events-auto cursor-pointer"
          >
            <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" />
          </button>
        </div>

        {/* -----------------------------------------
            ACTIVE PRODUCT LABEL
        ------------------------------------------ */}
        {activeProduct && (
          <div className="mt-3 text-center">
            <p className="text-[11px]   font-medium uppercase tracking-[0.2em] text-[#8C6D58] sm:text-xs">
              {activeProduct.name || activeProduct.title}
            </p>
          </div>
        )}

        {/* -----------------------------------------
            PAGINATION INDICATORS
        ------------------------------------------ */}
        <div className="mt-4 flex items-center justify-center gap-1.5 sm:mt-6 sm:gap-2">
          {products.map((product, index) => (
            <button
              key={product._id || product.id || index}
              type="button"
              aria-label={`Go to ${product.name}`}
              aria-current={index === selected}
              onClick={() => goTo(index)}
              className={`rounded-full transition-all duration-300 ${index === selected
                ? 'h-1.5 w-6 bg-[#8C6D58] sm:w-8'
                : 'h-1.5 w-1.5 bg-[#C8B5A2] hover:bg-[#8C6D58]'
                }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default FeaturedCarousel;
