import { useEffect, useState } from 'react';
import { warn as loggerWarn } from '../utils/logger';

// Performance monitoring hook
export function usePerformanceMonitoring() {
  const [performanceError, setPerformanceError] = useState(null);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production') {
      try {
        import('web-vitals').then(({ getCLS, getFID, getFCP, getLCP, getTTFB }) => {
          const sendToAnalytics = (metric) => {
            try {
              if (window.gtag) {
                window.gtag('event', 'web_vitals', {
                  metric_name: metric.name,
                  metric_value: Math.round(metric.value),
                  metric_id: metric.id
                });
              }
            } catch (error) {
                              loggerWarn('PerformanceMonitoring', 'Analytics metric send failed', { error });
            }
          };

          // Add error handling for each metric
          try {
            getCLS(sendToAnalytics);
          } catch (error) {
            loggerWarn('PerformanceMonitoring', 'CLS measurement failed', { error });
          }

          try {
            getFID(sendToAnalytics);
          } catch (error) {
            loggerWarn('PerformanceMonitoring', 'FID measurement failed', { error });
          }

          try {
            getFCP(sendToAnalytics);
          } catch (error) {
            loggerWarn('PerformanceMonitoring', 'FCP measurement failed', { error });
          }

          try {
            getLCP(sendToAnalytics);
          } catch (error) {
            loggerWarn('PerformanceMonitoring', 'LCP measurement failed', { error });
          }

          try {
            getTTFB(sendToAnalytics);
          } catch (error) {
            loggerWarn('PerformanceMonitoring', 'TTFB measurement failed', { error });
          }
        }).catch(error => {
          loggerWarn('PerformanceMonitoring', 'Web Vitals kunde inte laddas', { error });
          setPerformanceError(error);
        });
      } catch (error) {
        loggerWarn('PerformanceMonitoring', 'Web Vitals import misslyckades', { error });
        setPerformanceError(error);
      }
    }
  }, []);

  return { performanceError };
}

export default usePerformanceMonitoring; 