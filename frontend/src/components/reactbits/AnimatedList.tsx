import React, { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';

export interface AnimatedListItemProps {
  children: React.ReactNode;
  index?: number;
  delayStep?: number;
  className?: string;
}

export function AnimatedListItem({
  children,
  index = 0,
  delayStep = 0.035,
  className = '',
}: AnimatedListItemProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.2, once: true });
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 8 }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
      transition={{
        duration: 0.22,
        delay: Math.min(index, 10) * delayStep,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedList<T>({
  items,
  keyExtractor,
  renderItem,
  className = '',
  itemClassName = '',
  delayStep = 0.03,
}: {
  items: T[];
  keyExtractor: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => React.ReactNode;
  className?: string;
  itemClassName?: string;
  delayStep?: number;
}) {
  return (
    <div className={className}>
      {items.map((item, index) => (
        <AnimatedListItem
          key={keyExtractor(item, index)}
          index={index}
          delayStep={delayStep}
          className={itemClassName}
        >
          {renderItem(item, index)}
        </AnimatedListItem>
      ))}
    </div>
  );
}

export default AnimatedList;
