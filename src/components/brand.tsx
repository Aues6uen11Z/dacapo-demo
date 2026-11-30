import { useId } from "react";
import { motion } from "framer-motion";
import { spring } from "./ui";
import { cn } from "@/utils/cn";

export function StarGlint({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 0c1 7.3 4.7 11 12 12-7.3 1-11 4.7-12 12C11 16.7 7.3 13 0 12 7.3 11 11 7.3 12 0Z" />
    </svg>
  );
}

/** A crescent and one small star. The star is the only part that carries colour. */
export function MoonMark({ size = 40, halo = false, drawHalo = false, className }: { size?: number; halo?: boolean; drawHalo?: boolean; className?: string }) {
  const id = `mark${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--pink)" />
          <stop offset="1" stopColor="var(--accent)" />
        </linearGradient>
      </defs>
      {halo && (
        <motion.circle
          cx="20" cy="20" r="18" stroke="currentColor" strokeWidth="0.65"
          initial={drawHalo ? { pathLength: 0, opacity: 0 } : false} animate={{ pathLength: 1, opacity: 0.3 }}
          transition={{ duration: 0.8, ease: [0.2, 0.75, 0.3, 1] }}
        />
      )}
      <path d="M23.4 8.1a11.9 11.9 0 1 0 8.5 15.1A10.6 10.6 0 0 1 23.4 8.1Z" fill="currentColor" />
      <path d="M29 5.6c.4 2.1 1.2 2.9 3.3 3.3-2.1.4-2.9 1.2-3.3 3.3-.4-2.1-1.2-2.9-3.3-3.3 2.1-.4 2.9-1.2 3.3-3.3Z" fill={`url(#${id})`} />
    </svg>
  );
}

export function AppMark({ className }: { className?: string }) {
  return (
    <span className={cn("app-brand-icon size-8 shrink-0 rounded-[10px]", className)} aria-hidden="true">
      <MoonMark size={25} className="size-3/4 text-white" />
    </span>
  );
}

/**
 * Moon phase for instance readiness:
 *   ready     -> full moon (softly shaded lunar limb + a tiny companion star glint at upper-left)
 *   not ready -> slender waning crescent with the dark limb faintly traced
 * Toggling slides the earth-shadow across the disk so the moon waxes or wanes smoothly.
 */
export function InstanceGlyph({ ready, size = 20, className }: { ready: boolean; size?: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const maskId = `ph${uid}`;
  const gradId = `lg${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="5" y1="5" x2="19.5" y2="19.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="currentColor" stopOpacity="1" />
          <stop offset="0.68" stopColor="currentColor" stopOpacity="0.92" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.62" />
        </linearGradient>
        <mask id={maskId}>
          <rect width="24" height="24" fill="black" />
          <circle cx="12.6" cy="12.6" r="7.5" fill="white" />
          <motion.circle
            cy={10.6}
            r={6.9}
            fill="black"
            initial={false}
            animate={{ cx: ready ? 28 : 15.35 }}
            transition={spring}
          />
        </mask>
      </defs>
      {/* Faint dark-limb arc when waning so the crescent still reads as a phase of the full disk. */}
      <circle
        cx="12.6"
        cy="12.6"
        r="7.2"
        stroke="currentColor"
        strokeWidth="1"
        opacity={ready ? 0 : 0.18}
        style={{ transition: "opacity .25s ease" }}
      />
      <g mask={`url(#${maskId})`}>
        <circle cx="12.6" cy="12.6" r="7.5" fill={`url(#${gradId})`} />
        {/* Subtle lunar terminator shading along the lower-right limb when full, so it reads as a sphere, not a flat dot. */}
        <path
          d="M16.8 6.4A7.6 7.6 0 0 1 7.4 18.2 7.5 7.5 0 1 0 16.8 6.4Z"
          fill="var(--surface-solid)"
          opacity={ready ? 0.18 : 0}
          style={{ transition: "opacity .25s ease" }}
        />
      </g>
      {/* Tiny companion four-point star at upper-left when the moon is full. */}
      <motion.path
        d="M5.2 3.2c.28 1.48.92 2.12 2.4 2.4-1.48.28-2.12.92-2.4 2.4-.28-1.48-.92-2.12-2.4-2.4 1.48-.28 2.12-.92 2.4-2.4Z"
        fill="currentColor"
        initial={false}
        animate={{ scale: ready ? 1 : 0.3, opacity: ready ? 0.85 : 0 }}
        transition={spring}
        style={{ transformOrigin: "5.2px 5.6px" }}
      />
    </svg>
  );
}
