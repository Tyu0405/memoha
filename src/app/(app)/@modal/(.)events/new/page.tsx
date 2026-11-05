"use client";

import { motion, useReducedMotion } from "framer-motion";
import NewEventForm from "../../../events/new/new-event-form.tsx";

export default function NewEventDrawer() {
  const reduceMotion = useReducedMotion();
  return (
    <div className="event-modal-root">
      <motion.div
        className="event-drawer-backdrop"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0 }}
        onMouseDown={event => { if (event.target === event.currentTarget) history.back(); }}
      />
      <motion.div
        className="event-drawer-surface"
        initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <NewEventForm drawer />
      </motion.div>
    </div>
  );
}
