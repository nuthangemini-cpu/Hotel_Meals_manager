import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChefHat, Sparkles } from 'lucide-react';
import { HERO_DINING_IMAGE } from '../../data/seedData';
import { BlurText } from '../reactbits/BlurText';
import CountUp from '../reactbits/CountUp';
import { DotGrid } from '../reactbits/DotGrid';

interface LoginShowcasePanelProps {
  hotelName: string;
  address: string;
  gstin: string;
  tableCount: number;
  roomCount: number;
  menuCount: number;
}

export function LoginShowcasePanel({
  hotelName,
  address,
  gstin,
  tableCount,
  roomCount,
  menuCount,
}: LoginShowcasePanelProps) {
  const prefersReduced = useReducedMotion();
  const [imageError, setImageError] = useState(false);

  return (
    <aside
      aria-label="Hotel overview"
      className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative bg-[#172B3A] overflow-hidden flex-col justify-between p-10 xl:p-14 text-white select-none"
    >
      {/* Boutique Hotel Dining Backdrop with Fallback Surface */}
      <div
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_#1e3a4e_0%,_#172B3A_55%,_#10202b_100%)]"
        aria-hidden="true"
      />

      {!imageError ? (
        <motion.img
          src={HERO_DINING_IMAGE}
          alt={`${hotelName} dining interior`}
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          initial={prefersReduced ? false : { scale: 1.07, opacity: 0.2 }}
          animate={prefersReduced ? { opacity: 0.34 } : { scale: 1, opacity: 0.36 }}
          transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 w-full h-full object-cover will-change-transform"
        />
      ) : (
        <div
          className="absolute inset-0 flex items-center justify-center opacity-15 pointer-events-none"
          aria-hidden="true"
        >
          <Sparkles className="w-40 h-40 text-[#DFF3ED]" />
        </div>
      )}

      {/* Measured Scrim & Subtle Teal Ambient Overlay */}
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#172B3A] via-[#172B3A]/78 to-[#172B3A]/52"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_18%_24%,rgba(22,140,120,0.22),transparent_52%)] pointer-events-none"
        aria-hidden="true"
      />

      {/* Interactive React Bits DotGrid */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <DotGrid
          dotSize={3}
          gap={26}
          baseColor="#168C78"
          activeColor="#DFF3ED"
          opacity={0.28}
          proximity={130}
          glow={0.4}
          fade={0.28}
        />
      </div>

      {/* Top Brand Lockup */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex items-center gap-3.5"
      >
        <div className="w-11 h-11 rounded-xl bg-[#168C78] ring-1 ring-white/20 flex items-center justify-center shadow-sm">
          <ChefHat className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="font-display text-lg font-bold tracking-tight text-white">
            Hotel Meals Manager
          </p>
          <p className="text-xs font-normal text-[#DFF3ED]/85">{hotelName}</p>
        </div>
      </motion.div>

      {/* Center Editorial Welcome Copy & Live Property Numbers */}
      <div className="relative z-10 max-w-xl space-y-6 my-auto py-10">
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-center gap-2.5 text-[13px] font-medium text-[#DFF3ED]/90"
        >
          <span>Welcome back</span>
          <span aria-hidden="true" className="text-white/40">
            ·
          </span>
          <span className="text-white/75">Hospitality Financial &amp; Dining Suite</span>
        </motion.div>

        <BlurText
          as="h1"
          text="Precision dining, room service, and margin control in one calm workspace."
          delay={34}
          stepDuration={0.25}
          blur={4}
          distance={12}
          trigger="load"
          className="font-display text-3xl xl:text-[40px] font-bold leading-[1.14] text-balance text-white"
        />

        <motion.p
          initial={prefersReduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="text-[15px] font-normal text-white/82 leading-relaxed max-w-lg"
        >
          Built for fast table and in-room order billing at the front desk, paired with unified
          expense tracking, supplier rate comparisons, staff payroll approvals, and 7-day demand
          forecasting for ownership.
        </motion.p>

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15"
        >
          <div>
            <p className="font-mono text-2xl font-bold text-[#DFF3ED] tabular-nums">
              <CountUp to={tableCount} duration={0.7} trigger="load" suffix=" Tables" />
            </p>
            <p className="text-xs font-normal text-white/70 mt-1">Active dining floor</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-[#DFF3ED] tabular-nums">
              <CountUp to={roomCount} duration={0.75} trigger="load" suffix=" Rooms" />
            </p>
            <p className="text-xs font-normal text-white/70 mt-1">Room-service folios</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-[#DFF3ED] tabular-nums">
              <CountUp to={menuCount} duration={0.8} trigger="load" suffix=" Dishes" />
            </p>
            <p className="text-xs font-normal text-white/70 mt-1">Indian &amp; Continental</p>
          </div>
        </motion.div>
      </div>

      {/* Bottom Property Footer */}
      <div className="relative z-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-normal text-white/70">
        <span>{address}</span>
        {gstin && (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">GSTIN {gstin}</span>
          </>
        )}
      </div>
    </aside>
  );
}
