import React from 'react';

const CONFETTI_DOTS = [
  // Left side arcs
  { tx: '-28px', ty: '-42px', bg: '#D4AF37', size: '7px', shape: 'rounded-full', delay: '0ms' },
  { tx: '-48px', ty: '-32px', bg: '#10B981', size: '6px', shape: 'rounded-xs', delay: '25ms' },
  { tx: '-62px', ty: '-22px', bg: '#CA9338', size: '7px', shape: 'rounded-full', delay: '15ms' },
  { tx: '-38px', ty: '-56px', bg: '#001244', size: '6px', shape: 'rounded-xs rotate-12', delay: '35ms' },
  { tx: '-18px', ty: '-50px', bg: '#FFE7A8', size: '5px', shape: 'rounded-full', delay: '10ms' },
  // Center fountain arcs
  { tx: '-8px', ty: '-64px', bg: '#10B981', size: '7px', shape: 'rounded-xs', delay: '20ms' },
  { tx: '8px', ty: '-68px', bg: '#D4AF37', size: '8px', shape: 'rounded-full', delay: '5ms' },
  { tx: '0px', ty: '-58px', bg: '#C05638', size: '6px', shape: 'rounded-full', delay: '30ms' },
  // Right side arcs
  { tx: '18px', ty: '-52px', bg: '#FFE7A8', size: '5px', shape: 'rounded-full', delay: '15ms' },
  { tx: '32px', ty: '-46px', bg: '#001244', size: '7px', shape: 'rounded-xs rotate-45', delay: '0ms' },
  { tx: '48px', ty: '-34px', bg: '#10B981', size: '6px', shape: 'rounded-full', delay: '25ms' },
  { tx: '62px', ty: '-24px', bg: '#D4AF37', size: '7px', shape: 'rounded-xs', delay: '10ms' },
  { tx: '40px', ty: '-58px', bg: '#CA9338', size: '6px', shape: 'rounded-full', delay: '40ms' },
  // Subtle downward / wide pops
  { tx: '-44px', ty: '-14px', bg: '#E84E1B', size: '5px', shape: 'rounded-full', delay: '30ms' },
  { tx: '42px', ty: '-16px', bg: '#10B981', size: '5px', shape: 'rounded-xs', delay: '20ms' },
  { tx: '0px', ty: '-40px', bg: '#D4AF37', size: '6px', shape: 'rounded-full', delay: '15ms' },
];

export function ConfettiPop({ active }) {
  if (!active) return null;

  return (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-visible z-30">
      {CONFETTI_DOTS.map((dot, idx) => (
        <span
          key={idx}
          className="confetti-x"
          style={{
            '--tx': dot.tx,
            animationDelay: dot.delay,
          }}
        >
          <span
            className={`confetti-y ${dot.shape}`}
            style={{
              '--ty': dot.ty,
              backgroundColor: dot.bg,
              width: dot.size,
              height: dot.size,
              animationDelay: dot.delay,
            }}
          />
        </span>
      ))}
    </div>
  );
}

export default ConfettiPop;
