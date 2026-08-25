import { Link } from "react-router-dom";
import { ArrowRight, Zap, BookOpen, Code, Play } from "lucide-react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import {
  CursorOrb,
  Marquee,
  MagneticWrap,
  TiltCard,
} from "./HomeDynamics";

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

const stagger = (delay = 0, gap = 0.08) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

export function HomePage({ topics }) {
  const totalPrograms = topics.reduce((acc, t) => acc + t.programs.length, 0);
  const scrollRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: scrollRef,
    offset: ["start start", "end start"],
  });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, -80]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.6], [1, 0.35]);
  const marqueeItems = topics.map((t) => t.title);

  return (
    <div className="h-full overflow-y-auto" data-testid="home-page" ref={scrollRef}>
      {/* Hero section with cursor orb + parallax */}
      <div className="relative">
        <CursorOrb />
        <motion.div
          style={{ y: heroY, opacity: heroOpacity }}
          className="relative max-w-5xl mx-auto px-6 md:px-10 pt-12 md:pt-16 pb-8 z-10"
        >
          <motion.div
            variants={stagger(0, 0.09)}
            initial="hidden"
            animate="show"
          >
            <motion.div
              variants={fadeUp}
              className="text-[11px] tracking-[0.22em] uppercase text-[#0055FF] font-medium mb-4 flex items-center gap-3"
            >
              <span className="h-px w-8 bg-[#0055FF]" />
              Phase 2 · Visualizers Live
            </motion.div>
            <motion.h1
              variants={fadeUp}
              className="text-4xl sm:text-5xl md:text-6xl font-medium tracking-tight leading-[1.05] mb-6"
            >
              Learn Java DSA
              <br />
              <span className="text-zinc-500">by writing, running,</span>
              <br />
              <span className="italic font-serif tracking-tighter">and&nbsp;</span>
              <span className="relative inline-block">
                breaking code.
                <motion.span
                  className="absolute -bottom-1 left-0 h-[3px] bg-[#0055FF]"
                  initial={{ width: 0 }}
                  animate={{ width: "100%" }}
                  transition={{ delay: 0.9, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                />
              </span>
            </motion.h1>
            <motion.p
              variants={fadeUp}
              className="text-base md:text-lg text-zinc-400 max-w-2xl leading-relaxed mb-8"
            >
              Every concept is one runnable Java program. You try first, run it in a
              sandboxed compiler, debug your own bugs — and only then reveal the
              solution with a line-by-line walkthrough.
            </motion.p>
            <motion.div variants={fadeUp} className="flex flex-wrap gap-3 items-center">
              {topics[0]?.programs[0] && (
                <MagneticWrap strength={0.25}>
                  <Link
                    to={`/program/${topics[0].programs[0].id}`}
                    data-testid="hero-cta"
                    className="brand-btn inline-flex items-center gap-2 h-11 px-5 text-[13px] font-medium uppercase tracking-wider"
                  >
                    Start with {topics[0].programs[0].title}
                    <ArrowRight size={16} />
                  </Link>
                </MagneticWrap>
              )}
              <MagneticWrap strength={0.2}>
                <a
                  href="#topics"
                  className="inline-flex items-center gap-2 h-11 px-5 border border-[#333] hover:border-[#0055FF] text-zinc-300 text-[13px] font-medium uppercase tracking-wider transition-colors"
                >
                  Browse curriculum
                </a>
              </MagneticWrap>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      <Marquee items={marqueeItems} speed={35} />

      <div className="max-w-5xl mx-auto px-6 md:px-10 py-12 md:py-16">
        {/* Stats strip */}
        <motion.div
          className="grid grid-cols-3 gap-px bg-[#262626] border border-[#262626] mb-16"
          variants={stagger(0.15, 0.08)}
          initial="hidden"
          animate="show"
        >
          {[
            { v: topics.length || 7, label: "Topics" },
            { v: totalPrograms || 26, label: "Programs" },
            { v: "Java 17", label: "Sandboxed" },
          ].map((s, i) => (
            <motion.div
              key={i}
              variants={fadeUp}
              whileHover={{ backgroundColor: "#111", scale: 1.005 }}
              transition={{ duration: 0.25 }}
              className="bg-[#0A0A0A] p-6"
            >
              <div className="mono text-3xl md:text-4xl font-medium text-white">
                {s.v}
              </div>
              <div className="text-[11px] tracking-[0.18em] uppercase text-zinc-500 mt-2">
                {s.label}
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* How it works */}
        <div className="mb-16">
          <h2 className="text-xl md:text-2xl font-medium mb-6 tracking-tight">
            How every lesson works
          </h2>
          <motion.div
            className="grid md:grid-cols-4 gap-px bg-[#262626] border border-[#262626]"
            variants={stagger(0.05, 0.07)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-40px" }}
          >
            {[
              { icon: BookOpen, title: "Read the problem", desc: "Plain English statement with example I/O." },
              { icon: Code, title: "Write your attempt", desc: "The editor gives you a stub, not the solution." },
              { icon: Play, title: "Run & debug", desc: "Sandboxed Java compile + run with stdout/stderr." },
              { icon: Zap, title: "Reveal & compare", desc: "Show Solution unlocks walkthrough + common bugs." },
            ].map((step, i) => (
              <motion.div
                key={i}
                variants={fadeUp}
                whileHover={{ backgroundColor: "#0f0f0f" }}
                transition={{ duration: 0.25 }}
                className="bg-[#0A0A0A] p-5 group cursor-default"
              >
                <motion.div
                  whileHover={{ rotate: -8, scale: 1.15 }}
                  transition={{ type: "spring", stiffness: 300, damping: 15 }}
                  className="inline-block"
                >
                  <step.icon size={16} className="text-[#0055FF] mb-3" />
                </motion.div>
                <div className="mono text-[10px] text-zinc-500 mb-1">
                  0{i + 1}
                </div>
                <div className="font-medium text-[14px] mb-1">{step.title}</div>
                <div className="text-[12px] text-zinc-400 leading-relaxed">
                  {step.desc}
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>

        {/* Topics */}
        <div id="topics" className="mb-16">
          <h2 className="text-xl md:text-2xl font-medium mb-6 tracking-tight">
            Curriculum
          </h2>
          <motion.div
            className="grid md:grid-cols-2 gap-px bg-[#262626] border border-[#262626]"
            variants={stagger(0, 0.08)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-40px" }}
          >
            {topics.map((topic, idx) => (
              <TiltCard
                key={topic.id}
                max={4}
                className="bg-[#0A0A0A]"
                data-testid={`topic-card-${topic.id}`}
              >
                <motion.div
                  variants={fadeUp}
                  className="p-6 h-full"
                  style={{ transform: "translateZ(0)" }}
                >
                  <div className="flex items-baseline justify-between mb-3">
                    <div className="flex items-baseline gap-3">
                      <span className="mono text-[11px] text-zinc-500">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <h3 className="text-lg font-medium tracking-tight">
                        {topic.title}
                      </h3>
                    </div>
                    <span className="mono text-[11px] text-zinc-500">
                      {topic.programs.length} programs
                    </span>
                  </div>
                  <p className="text-[13px] text-zinc-400 mb-4 leading-relaxed">
                    {topic.description}
                  </p>
                  <ul className="space-y-1">
                    {topic.programs.map((p) => (
                      <li key={p.id}>
                        <Link
                          to={`/program/${p.id}`}
                          data-testid={`home-program-link-${p.id}`}
                          className="flex items-center justify-between py-1 text-[13px] text-zinc-300 hover:text-white group"
                        >
                          <span className="flex items-center gap-2">
                            <span className="text-zinc-600 group-hover:text-[#0055FF] group-hover:translate-x-0.5 transition-all">
                              →
                            </span>
                            {p.title}
                          </span>
                          <span
                            className={`text-[10px] mono uppercase tracking-wider ${
                              p.difficulty === "Easy"
                                ? "text-emerald-500"
                                : "text-amber-500"
                            }`}
                          >
                            {p.difficulty}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </TiltCard>
            ))}
          </motion.div>
        </div>

        <div className="text-[11px] text-zinc-600 border-t border-[#262626] pt-6">
          Phase 2 is live. Visualizers, bug highlighter, and 44 programs across 9 topics — with more rolling out.
        </div>
      </div>
    </div>
  );
}
