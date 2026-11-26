import React from 'react';

export function AuthPromoPanel({
  headingLine1 = 'Discover Your Style,',
  headingLine2 = 'Own Every Moment.',
  description = 'Experience curated luxury Indian haute couture, authentic handwoven silks, and bespoke atelier creations.',
  imageUrl = 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80',
}) {
  return (
    <div className="relative w-full rounded-[24px] sm:rounded-[28px] bg-gradient-to-br from-[#FF5C26] via-[#F24E18] to-[#E03F08] text-white p-7 sm:p-9 flex flex-col justify-between overflow-hidden shadow-lg shrink-0 min-h-[460px] lg:min-h-[500px]">
      {/* Decorative Subtle Background Curves */}
      <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-64 h-64 rounded-full bg-amber-400/15 blur-2xl pointer-events-none" />

      {/* Top Typography Area (Matching Reference Image) */}
      <div className="relative z-10">
        <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-extrabold text-white leading-[1.2] tracking-tight">
          {headingLine1}
          <br />
          <span className="relative inline-block mt-1">
            {headingLine2}
            {/* Curved underline matching reference image */}
            <svg
              className="absolute -bottom-2 left-0 w-full h-3 text-amber-200/90"
              viewBox="0 0 200 12"
              fill="none"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M2 9C50 2 150 2 198 9"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </h2>

        <p className="text-xs sm:text-sm text-white/90 leading-relaxed mt-4 font-normal max-w-xs">
          {description}
        </p>
      </div>

      {/* Bottom Fashion Model Visual (Emerging seamlessly from the bottom edge of the card) */}
      <div className="relative z-10 mt-6 -mb-7 -mx-7 sm:-mb-9 sm:-mx-9 flex justify-center items-end pointer-events-none overflow-hidden">
        <img
          src={imageUrl}
          alt="Younora Fashion"
          className="w-full h-56 sm:h-64 lg:h-72 object-cover object-top drop-shadow-2xl"
          onError={(e) => {
            e.target.src =
              'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80';
          }}
        />
        {/* Soft bottom vignette overlay */}
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/25 to-transparent" />
      </div>
    </div>
  );
}

export default AuthPromoPanel;
