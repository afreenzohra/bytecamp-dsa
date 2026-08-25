import { useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

/**
 * Big blurred gradient orb that follows the cursor with soft spring damping.
 * Sits behind the hero as pure decoration.
 */
export function CursorOrb() {
  const x = useMotionValue(-500);
  const y = useMotionValue(-500);
  const sx = useSpring(x, { stiffness: 60, damping: 20, mass: 1.5 });
  const sy = useSpring(y, { stiffness: 60, damping: 20, mass: 1.5 });

  return (
    <motion.div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set(e.clientX - r.left);
        y.set(e.clientY - r.top);
      }}
      onMouseLeave={() => {
        x.set(-500);
        y.set(-500);
      }}
      className="absolute inset-0 overflow-hidden pointer-events-auto"
      data-testid="cursor-orb-layer"
    >
      <motion.div
        style={{
          x: useTransform(sx, (v) => v - 260),
          y: useTransform(sy, (v) => v - 260),
        }}
        className="absolute h-[520px] w-[520px] rounded-full opacity-60 blur-[110px]"
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              "radial-gradient(circle at center, rgba(0,85,255,0.55) 0%, rgba(0,85,255,0.18) 40%, transparent 70%)",
          }}
        />
      </motion.div>
      <motion.div
        style={{
          x: useTransform(sx, (v) => v - 140),
          y: useTransform(sy, (v) => v - 140),
        }}
        className="absolute h-[280px] w-[280px] rounded-full opacity-70 blur-[70px]"
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              "radial-gradient(circle at center, rgba(255,120,50,0.35) 0%, rgba(255,120,50,0.1) 45%, transparent 70%)",
          }}
        />
      </motion.div>
    </motion.div>
  );
}

/**
 * Infinite marquee of text chunks. Duplicates children so the loop is seamless.
 */
export function Marquee({ items, speed = 40 }) {
  return (
    <div
      className="relative overflow-hidden py-3 border-y border-[#1a1a1a] bg-[#050505]"
      data-testid="marquee-strip"
    >
      <motion.div
        className="flex whitespace-nowrap"
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: speed, ease: "linear", repeat: Infinity }}
      >
        {[...items, ...items].map((label, i) => (
          <div
            key={i}
            className="flex items-center gap-8 px-8 mono text-[13px] uppercase tracking-[0.22em] text-zinc-500"
          >
            <span>{label}</span>
            <span className="text-[#0055FF]">✦</span>
          </div>
        ))}
      </motion.div>
    </div>
  );
}

/**
 * A button that gently follows the cursor while hovered — springy magnetism.
 */
export function MagneticWrap({ children, strength = 0.35 }) {
  const ref = useRef(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 200, damping: 15 });
  const sy = useSpring(y, { stiffness: 200, damping: 15 });

  return (
    <motion.div
      ref={ref}
      style={{ x: sx, y: sy, display: "inline-block" }}
      onMouseMove={(e) => {
        const r = ref.current.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * strength);
        y.set((e.clientY - r.top - r.height / 2) * strength);
      }}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * 3D tilt card — rotates on X/Y based on mouse position over the element.
 */
export function TiltCard({ children, className = "", max = 8, ...rest }) {
  const ref = useRef(null);
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 180, damping: 20 });
  const sry = useSpring(ry, { stiffness: 180, damping: 20 });

  return (
    <motion.div
      ref={ref}
      style={{
        rotateX: srx,
        rotateY: sry,
        transformPerspective: 900,
        transformStyle: "preserve-3d",
      }}
      onMouseMove={(e) => {
        const r = ref.current.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        ry.set(px * max);
        rx.set(-py * max);
      }}
      onMouseLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
