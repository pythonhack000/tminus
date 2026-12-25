import { motion } from 'motion/react';
import { POUR, SOFT } from './ui.jsx';

/** Строка о выкинутом: пять секунд его можно вернуть. */
export function Gone({ name, onBack }) {
  return (
    <motion.div className="line gone" {...POUR} transition={SOFT}>
      <span className="grow">Выкинула: {name}</span>
      <button className="btn sm" data-deed="undo" onClick={onBack}>Вернуть</button>
    </motion.div>
  );
}
