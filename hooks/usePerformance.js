import { useEffect, useRef, useState, useCallback } from 'react';

export function usePerformanceMonitor(componentName) {
  const [metrics, setMetrics] = useState({
    renderCount: 0,
    lastRenderTime: null,
    avgRenderTime: 0,
    peakRenderTime: 0,
    totalRenderTime: 0
  });
  
  const renderTimes = useRef([]);
  const startTime = useRef(null);

  useEffect(() => {
    startTime.current = performance.now();
    
    return () => {
      const endTime = performance.now();
      const renderTime = endTime - startTime.current;
      
      renderTimes.current.push(renderTime);
      
      if (renderTimes.current.length > 100) {
        renderTimes.current.shift();
      }
      
      const totalTime = renderTimes.current.reduce((a, b) => a + b, 0);
      const avgTime = totalTime / renderTimes.current.length;
      const peakTime = Math.max(...renderTimes.current);
      
      setMetrics(prev => ({
        renderCount: prev.renderCount + 1,
        lastRenderTime: renderTime,
        avgRenderTime: avgTime,
        peakRenderTime: peakTime,
        totalRenderTime: totalTime
      }));
      
      if (typeof window !== 'undefined' && window.performance && window.performance.measure) {
        try {
          window.performance.measure(
            `${componentName}-render`,
            `${componentName}-start`,
            `${componentName}-end`
          );
        } catch (e) {
          console.warn('Performance measurement failed:', e);
        }
      }
    };
  });

  const logMetrics = useCallback(() => {
    console.table({
      Component: componentName,
      'Render Count': metrics.renderCount,
      'Last Render (ms)': metrics.lastRenderTime?.toFixed(2),
      'Avg Render (ms)': metrics.avgRenderTime.toFixed(2),
      'Peak Render (ms)': metrics.peakRenderTime.toFixed(2),
      'Total Time (ms)': metrics.totalRenderTime.toFixed(2)
    });
  }, [componentName, metrics]);

  return {
    metrics,
    logMetrics
  };
}

export function useMemoryMonitor() {
  const [memoryInfo, setMemoryInfo] = useState(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'memory' in performance) {
      const updateMemory = () => {
        const memory = performance.memory;
        setMemoryInfo({
          usedJSHeapSize: (memory.usedJSHeapSize / 1048576).toFixed(2),
          totalJSHeapSize: (memory.totalJSHeapSize / 1048576).toFixed(2),
          jsHeapSizeLimit: (memory.jsHeapSizeLimit / 1048576).toFixed(2),
          percentUsed: ((memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100).toFixed(2)
        });
      };

      updateMemory();
      intervalRef.current = setInterval(updateMemory, 5000);

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
      };
    }
  }, []);

  return memoryInfo;
}

export function useNetworkStatus() {
  const [networkStatus, setNetworkStatus] = useState({
    online: true,
    effectiveType: 'unknown',
    downlink: null,
    rtt: null,
    saveData: false
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateNetworkStatus = () => {
      const connection = navigator.connection || 
                        navigator.mozConnection || 
                        navigator.webkitConnection;

      setNetworkStatus({
        online: navigator.onLine,
        effectiveType: connection?.effectiveType || 'unknown',
        downlink: connection?.downlink || null,
        rtt: connection?.rtt || null,
        saveData: connection?.saveData || false
      });
    };

    updateNetworkStatus();

    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);
    
    if (navigator.connection) {
      navigator.connection.addEventListener('change', updateNetworkStatus);
    }

    return () => {
      window.removeEventListener('online', updateNetworkStatus);
      window.removeEventListener('offline', updateNetworkStatus);
      
      if (navigator.connection) {
        navigator.connection.removeEventListener('change', updateNetworkStatus);
      }
    };
  }, []);

  return networkStatus;
}

export function useFPS() {
  const [fps, setFps] = useState(0);
  const frameRef = useRef(0);
  const lastTimeRef = useRef(performance.now());

  useEffect(() => {
    let animationId;

    const measureFPS = () => {
      frameRef.current++;
      const currentTime = performance.now();
      
      if (currentTime >= lastTimeRef.current + 1000) {
        setFps(Math.round((frameRef.current * 1000) / (currentTime - lastTimeRef.current)));
        frameRef.current = 0;
        lastTimeRef.current = currentTime;
      }
      
      animationId = requestAnimationFrame(measureFPS);
    };

    animationId = requestAnimationFrame(measureFPS);

    return () => {
      if (animationId) {
        cancelAnimationFrame(animationId);
      }
    };
  }, []);

  return fps;
}

export function useIntersectionObserver(options = {}) {
  const [isIntersecting, setIsIntersecting] = useState(false);
  const [entry, setEntry] = useState(null);
  const elementRef = useRef(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsIntersecting(entry.isIntersecting);
        setEntry(entry);
      },
      {
        threshold: 0.1,
        rootMargin: '0px',
        ...options
      }
    );

    observer.observe(elementRef.current);

    return () => {
      if (elementRef.current) {
        observer.unobserve(elementRef.current);
      }
    };
  }, [options.threshold, options.root, options.rootMargin]);

  return { elementRef, isIntersecting, entry };
}

export function useIdleCallback(callback, delay = 2000) {
  const callbackRef = useRef(callback);
  const timeoutRef = useRef(null);
  const idleCallbackRef = useRef(null);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    const handleIdleCallback = () => {
      callbackRef.current();
    };

    if ('requestIdleCallback' in window) {
      idleCallbackRef.current = window.requestIdleCallback(handleIdleCallback, {
        timeout: delay
      });
    } else {
      timeoutRef.current = setTimeout(handleIdleCallback, delay);
    }

    return () => {
      if (idleCallbackRef.current) {
        window.cancelIdleCallback(idleCallbackRef.current);
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [delay]);
}

export function useWebVitals() {
  const [vitals, setVitals] = useState({
    FCP: null,
    LCP: null,
    FID: null,
    CLS: null,
    TTFB: null
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const observer = new PerformanceObserver((entryList) => {
      for (const entry of entryList.getEntries()) {
        if (entry.entryType === 'paint') {
          if (entry.name === 'first-contentful-paint') {
            setVitals(prev => ({ ...prev, FCP: entry.startTime }));
          }
        }
        
        if (entry.entryType === 'largest-contentful-paint') {
          setVitals(prev => ({ ...prev, LCP: entry.startTime }));
        }
        
        if (entry.entryType === 'first-input') {
          setVitals(prev => ({ ...prev, FID: entry.processingStart - entry.startTime }));
        }
        
        if (entry.entryType === 'layout-shift' && !entry.hadRecentInput) {
          setVitals(prev => ({ 
            ...prev, 
            CLS: (prev.CLS || 0) + entry.value 
          }));
        }
      }
    });

    try {
      observer.observe({ entryTypes: ['paint', 'largest-contentful-paint', 'first-input', 'layout-shift'] });
    } catch (e) {
      console.warn('Performance Observer not supported:', e);
    }

    const navEntry = performance.getEntriesByType('navigation')[0];
    if (navEntry) {
      setVitals(prev => ({ 
        ...prev, 
        TTFB: navEntry.responseStart - navEntry.requestStart 
      }));
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  return vitals;
}