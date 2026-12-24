import { motion } from 'motion/react';
import { SOFT } from './ui.jsx';

/** Строка о выкинутом: пять секунд его можно вернуть. */
export function Gone({ name, onBack }) {
  return (
    <motion.div className="line gone" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={SOFT}>
      <span className="grow">Выкинула: {name}</span>
      <button className="btn sm" data-deed="undo" onClick={onBack}>Вернуть</button>
    </motion.div>
  );
}
