import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { ECElementEvent, ECharts, EChartsOption } from "echarts";

interface EChartBoxProps {
  option: EChartsOption;
  className?: string;
  onItemClick?: (dataIndex: number) => void;
}

export function EChartBox({
  option,
  className = "h-80 w-full",
  onItemClick,
}: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);
  const onItemClickRef = useRef(onItemClick);
  onItemClickRef.current = onItemClick;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = chart;

    const handleResize = () => chart.resize();
    const handleClick = (params: ECElementEvent) => {
      if (typeof params.dataIndex === "number") {
        onItemClickRef.current?.(params.dataIndex);
      }
    };

    const observer = new ResizeObserver(handleResize);
    observer.observe(el);
    window.addEventListener("resize", handleResize);
    chart.on("click", handleClick);

    return () => {
      chart.off("click", handleClick);
      window.removeEventListener("resize", handleResize);
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    chartRef.current?.setOption(option, { notMerge: true });
  }, [option]);

  return (
    <div
      ref={containerRef}
      className={`min-w-0 max-w-full overflow-hidden ${className}`}
    />
  );
}