import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Code2, X, Check } from "lucide-react";
import { useState, useEffect } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function Sidebar({ topics, open, onClose, solved = new Set(), query = "" }) {
  const location = useLocation();
  const currentId = location.pathname.startsWith("/program/")
    ? location.pathname.split("/program/")[1]
    : null;

  const defaultOpen = topics.map((t) => t.id);

  const renderHighlighted = (title) => {
    const q = query.trim();
    if (!q) return title;
    const lower = title.toLowerCase();
    const ql = q.toLowerCase();
    const i = lower.indexOf(ql);
    if (i < 0) return title;
    return (
      <>
        {title.slice(0, i)}
        <mark className="bg-[#0055FF]/30 text-white font-bold rounded-sm px-0.5">
          {title.slice(i, i + q.length)}
        </mark>
        {title.slice(i + q.length)}
      </>
    );
  };

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={onClose}
          data-testid="sidebar-overlay"
        />
      )}
      <aside
        data-testid="sidebar"
        className={`
          fixed md:relative z-50 md:z-auto h-full w-72 md:w-64 bg-[#0F0F0F]
          border-r border-[#262626] flex-shrink-0 overflow-y-auto
          transform transition-transform duration-200
          ${open ? "translate-x-0" : "-translate-x-full"} md:translate-x-0
        `}
      >
        <div className="flex items-center justify-between md:hidden px-4 py-3 border-b border-[#262626]">
          <span className="text-sm font-medium">Topics</span>
          <button
            onClick={onClose}
            data-testid="sidebar-close-btn"
            className="text-zinc-400 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4">
          <div className="text-[10px] uppercase tracking-[0.18em] text-zinc-500 mb-3 font-medium">
            Curriculum
          </div>
          <Accordion
            type="multiple"
            key={defaultOpen.join(",")}
            defaultValue={defaultOpen}
            data-testid="topic-accordion"
          >
            {topics.map((topic) => (
              <AccordionItem
                key={topic.id}
                value={topic.id}
                className="border-none"
              >
                <AccordionTrigger
                  data-testid={`topic-${topic.id}-trigger`}
                  className="px-2 py-2 text-sm font-medium hover:no-underline text-zinc-200 hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    {topic.title}
                    <span className="text-[10px] text-zinc-500 font-mono">
                      {topic.programs.length}
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-1">
                  <ul className="space-y-0.5 pl-1">
                    {topic.programs.map((p) => {
                      const active = p.id === currentId;
                      const isSolved = solved.has(p.id);
                      return (
                        <li key={p.id}>
                          <Link
                            to={`/program/${p.id}`}
                            onClick={onClose}
                            data-testid={`program-link-${p.id}`}
                            className={`
                              flex items-center justify-between gap-2 pl-3 pr-2 py-1.5 text-[13px] rounded-none
                              border-l-2 transition-colors duration-150
                              ${
                                active
                                  ? "sidebar-item-active"
                                  : "border-transparent text-zinc-400 hover:text-white hover:bg-[#1A1A1A]"
                              }
                            `}
                          >
                            <span className="flex items-center gap-1.5 min-w-0 flex-1">
                              {isSolved ? (
                                <Check
                                  size={11}
                                  strokeWidth={3}
                                  className="text-emerald-500 shrink-0"
                                  data-testid={`solved-check-${p.id}`}
                                />
                              ) : (
                                <span className="w-[11px] shrink-0" />
                              )}
                              <span className="truncate">{renderHighlighted(p.title)}</span>
                            </span>
                            <span
                              className={`text-[9px] uppercase tracking-wider font-mono ${
                                p.difficulty === "Easy" ? "text-emerald-500" : "text-amber-500"
                              }`}
                            >
                              {p.difficulty === "Easy" ? "E" : "M"}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>

        <div className="px-4 py-4 mt-auto border-t border-[#262626] text-[11px] text-zinc-500" data-testid="sidebar-footer">
          {topics.length} topics · {topics.reduce((n, t) => n + t.programs.length, 0)} programs
        </div>
      </aside>
    </>
  );
}
