'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, X } from 'lucide-react';
import type { Project } from '@/lib/content';
import { workDetails } from '@/lib/work-catalog';
import { EditorialMediaFrame } from './EditorialMediaFrame';
import { useExperience } from './ExperienceProvider';

type Props = {
  project: Project;
  onComplete: (reference: Project | null) => void;
};

export function ConceptBlueprintDrawer({ project, onComplete }: Props) {
  const { paused, reduced } = useExperience();
  const [visible, setVisible] = useState(true);
  const panel = useRef<HTMLDialogElement>(null);
  const pending = useRef<Project | null>(null);
  const closed = useRef(false);
  const { title, detail, scope } = workDetails(project);
  const animated = !paused && !reduced;

  useEffect(() => {
    const element = panel.current;
    if (!element?.open) element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  function complete() {
    if (closed.current) return;
    closed.current = true;
    panel.current?.close();
    onComplete(pending.current);
  }

  function dismiss(reference: Project | null = null) {
    pending.current = reference;
    if (animated) setVisible(false);
    else complete();
  }

  return (
    <dialog
      className="blueprint-drawer"
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
      aria-labelledby="blueprint-title"
      aria-describedby="blueprint-description"
      ref={panel}
    >
      <AnimatePresence onExitComplete={complete}>
        {visible && (
          <motion.section
            key="blueprint"
            className="blueprint-panel"
            data-lenis-prevent
            initial={animated ? { x: 45, opacity: 0 } : false}
            animate={{ x: 0, opacity: 1 }}
            exit={animated ? { x: 35, opacity: 0, transition: { duration: .18 } } : undefined}
            transition={{ type: 'spring', stiffness: 300, damping: 34 }}
          >
            <header>
              <div><p className="blueprint-kicker">Concept blueprint</p><h2 id="blueprint-title">{title}</h2></div>
              <button type="button" autoFocus className="blueprint-close" aria-label="Close concept blueprint" onClick={() => dismiss()}><X size={22} aria-hidden="true" /></button>
            </header>
            <EditorialMediaFrame project={project} sizes="(max-width: 760px) 93vw, 660px" drawer />
            <p id="blueprint-description">{project.description}</p>
            <dl>
              <div><dt>Ideal for</dt><dd>{detail}</dd></div>
              <div><dt>Estimated turnaround</dt><dd>7–10 days for a focused build after content and scope are ready.</dd></div>
              <div><dt>Included direction</dt><dd>{scope}.</dd></div>
              <div><dt>Starting tier</dt><dd>Focused website, with a fixed-price quote before work begins.</dd></div>
            </dl>
            <footer>
              <button type="button" onClick={() => dismiss(project)} className="blueprint-primary">
                Adapt this system for my brand <ArrowRight size={18} aria-hidden="true" />
              </button>
              <a href={project.href} className="blueprint-demo">Explore the concept <ArrowUpRight size={17} aria-hidden="true" /></a>
            </footer>
          </motion.section>
        )}
      </AnimatePresence>
    </dialog>
  );
}
