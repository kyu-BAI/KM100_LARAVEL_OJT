import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Chart from 'chart.js/auto';

/**
 * Reusable Chart.js <canvas> wrapper for react-native-web.
 * Supports custom Chart.js plugins, smooth animations, and clean lifecycle teardown.
 */
export default function ChartJsCanvas({
  type = 'bar',
  data,
  options,
  plugins = [],
  updateMode,
  height = 230,
  width = '100%',
  style,
  accessibilityLabel,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const dataRef = useRef(data);
  const optionsRef = useRef(options);
  const pluginsRef = useRef(plugins);

  dataRef.current = data;
  optionsRef.current = options;
  pluginsRef.current = plugins;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const chart = new Chart(ctx, {
      type,
      data: dataRef.current,
      options: optionsRef.current,
      plugins: pluginsRef.current || [],
    });
    chartRef.current = chart;

    const raf = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(() => {
        if (chartRef.current === chart) chart.resize();
      })
      : null;

    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => {
        if (chartRef.current === chart) chart.resize();
      });
      observer.observe(containerRef.current);
    }

    return () => {
      if (raf != null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [type]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.data = data;
    chart.options = options;
    chart.update(updateMode);
  }, [data, options, updateMode]);

  return (
    <View
      ref={containerRef}
      style={[
        {
          width,
          height,
          minWidth: 0,
          position: 'relative',
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <canvas
        ref={canvasRef}
        aria-label={accessibilityLabel}
        role={accessibilityLabel ? 'img' : undefined}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
    </View>
  );
}
