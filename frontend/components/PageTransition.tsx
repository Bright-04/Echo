'use client';

import { motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';

interface PageTransitionProps {
  children: ReactNode;
}

export function PageTransition({ children }: PageTransitionProps) {
  const pathname = usePathname();
  const [displayChildren, setDisplayChildren] = useState(children);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [previousPathname, setPreviousPathname] = useState(pathname);

  useEffect(() => {
    if (pathname !== previousPathname) {
      // Trigger exit animation when route changes
      queueMicrotask(() => setIsTransitioning(true));

      // Wait for exit animation + loading overlay before showing new content
      const timeout = setTimeout(() => {
        setDisplayChildren(children);
        setIsTransitioning(false);
        setPreviousPathname(pathname);
      }, 350);

      return () => clearTimeout(timeout);
    } else {
      // Initial load - no transition
      queueMicrotask(() => setDisplayChildren(children));
    }
  }, [pathname, children, previousPathname]);

  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 10 }}
      animate={{
        opacity: isTransitioning ? 0 : 1,
        y: isTransitioning ? -10 : 0,
      }}
      transition={{
        duration: 0.25,
        ease: 'easeInOut',
      }}
      className="h-full"
    >
      {displayChildren}
    </motion.div>
  );
}
