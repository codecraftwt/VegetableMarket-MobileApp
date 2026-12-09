import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Line, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

const TICKS = 4;
const MAX_X_LABELS = 7; // up to a week: every date is labelled

// Round an axis max up to a "nice" number so ticks read well (e.g. 0, 1250, 2500…)
const niceStep = (max, integer) => {
  if (max <= 0) return 1;
  const raw = max / TICKS;
  if (integer) return Math.max(1, Math.ceil(raw)); // e.g. 6 orders -> 0,2,4,6,8
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / mag;
  const nice = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => f <= n);
  return nice * mag;
};

const formatTick = (v) => {
  if (v >= 100000) return `${+(v / 100000).toFixed(2)}L`;
  if (v >= 1000) return `${+(v / 1000).toFixed(2)}k`;
  return `${+v.toFixed(0)}`;
};

// Smooth line through points without overshooting below the baseline
const linePath = (pts) =>
  pts.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [px, py] = pts[i - 1];
    const mx = (px + x) / 2;
    return `${d} C${mx},${py} ${mx},${y} ${x},${y}`;
  }, '');

/**
 * Two series with independent y-axes (left + right), fitted to the card width.
 * labels: string[]; left/right: { label, color, values: number[], prefix? }
 */
const DualAxisChart = ({ labels, left, right, height = p(220) }) => {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(null);

  const n = labels.length;
  const axisW = p(36);
  const topPad = p(10);
  const bottomPad = p(24);
  const plotH = height - topPad - bottomPad;
  const plotW = Math.max(0, width - axisW * 2);
  const sidePad = p(8);
  const baseY = topPad + plotH;

  const scale = useMemo(() => {
    const lStep = niceStep(Math.max(...left.values, 0), false);
    const rStep = niceStep(Math.max(...right.values, 0), true);
    return { lMax: lStep * TICKS, lStep, rMax: rStep * TICKS, rStep };
  }, [left.values, right.values]);

  const xAt = (i) => (n <= 1 ? plotW / 2 : sidePad + (i * (plotW - sidePad * 2)) / (n - 1));
  const yAt = (v, max) => topPad + plotH - (v / max) * plotH;

  const leftPts = left.values.map((v, i) => [xAt(i), yAt(v, scale.lMax)]);
  const rightPts = right.values.map((v, i) => [xAt(i), yAt(v, scale.rMax)]);
  const area = (pts) =>
    pts.length ? `${linePath(pts)} L${pts[pts.length - 1][0]},${baseY} L${pts[0][0]},${baseY} Z` : '';

  const ticks = Array.from({ length: TICKS + 1 }, (_, i) => i);

  // Show ~6 date labels, anchored so the last day is always labelled
  const labelEvery = Math.max(1, Math.ceil(n / MAX_X_LABELS));
  const showLabel = (i) => (n - 1 - i) % labelEvery === 0;
  // Dots only where there is data (or for short ranges) to keep long ranges clean
  const showDot = (i, values) => n <= 14 || values[i] > 0 || selected === i;

  // Tap anywhere: pick the nearest day
  const handleTouch = (x) => {
    if (n === 0 || plotW <= 0) return;
    const i = n <= 1 ? 0 : Math.round(((x - sidePad) / (plotW - sidePad * 2)) * (n - 1));
    const idx = Math.min(n - 1, Math.max(0, i));
    setSelected(prev => (prev === idx ? null : idx));
  };

  const renderAxis = (side) => (
    <View style={{ width: axisW, height }}>
      {ticks.map((i) => {
        const isLeft = side === 'left';
        const value = (isLeft ? scale.lStep : scale.rStep) * i;
        const max = isLeft ? scale.lMax : scale.rMax;
        return (
          <Text
            key={i}
            style={[
              styles.tick,
              { top: yAt(value, max) - p(7), color: isLeft ? left.color : right.color },
              isLeft ? styles.tickLeft : styles.tickRight,
            ]}
          >
            {formatTick(value)}
          </Text>
        );
      })}
    </View>
  );

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* Selected day summary */}
      <View style={styles.tooltip}>
        {selected != null ? (
          <>
            <Text style={styles.tooltipDate}>{labels[selected]}</Text>
            <Text style={[styles.tooltipValue, { color: left.color }]}>
              {left.prefix || ''}{left.values[selected].toLocaleString('en-IN')}
            </Text>
            <Text style={[styles.tooltipValue, { color: right.color }]}>
              {right.values[selected]} {right.label.toLowerCase()}
            </Text>
          </>
        ) : (
          <Text style={styles.tooltipHint}>Tap the chart to see a day's details</Text>
        )}
      </View>

      {width > 0 && (
        <View style={styles.row}>
          {renderAxis('left')}

          <View
            style={{ width: plotW, height }}
            onStartShouldSetResponder={() => true}
            onResponderRelease={(e) => handleTouch(e.nativeEvent.locationX)}
          >
            <Svg width={plotW} height={height}>
              <Defs>
                <LinearGradient id="gl" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={left.color} stopOpacity="0.28" />
                  <Stop offset="1" stopColor={left.color} stopOpacity="0.02" />
                </LinearGradient>
                <LinearGradient id="gr" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={right.color} stopOpacity="0.22" />
                  <Stop offset="1" stopColor={right.color} stopOpacity="0.02" />
                </LinearGradient>
              </Defs>

              {ticks.map((i) => {
                const y = yAt(scale.lStep * i, scale.lMax);
                return <Line key={i} x1={0} x2={plotW} y1={y} y2={y} stroke="#EFEFEF" strokeWidth={1} />;
              })}

              {selected != null && (
                <Line
                  x1={xAt(selected)}
                  x2={xAt(selected)}
                  y1={topPad}
                  y2={baseY}
                  stroke="#BDBDBD"
                  strokeDasharray="4 4"
                />
              )}

              <Path d={area(leftPts)} fill="url(#gl)" />
              <Path d={area(rightPts)} fill="url(#gr)" />
              <Path d={linePath(leftPts)} stroke={left.color} strokeWidth={2.2} fill="none" />
              <Path d={linePath(rightPts)} stroke={right.color} strokeWidth={2.2} fill="none" />

              {leftPts.map(([x, y], i) =>
                showDot(i, left.values) ? (
                  <Circle key={`l${i}`} cx={x} cy={y} r={selected === i ? 5 : 3.5} fill={left.color} stroke="#fff" strokeWidth={1.5} />
                ) : null,
              )}
              {rightPts.map(([x, y], i) =>
                showDot(i, right.values) ? (
                  <Circle key={`r${i}`} cx={x} cy={y} r={selected === i ? 5 : 3.5} fill={right.color} stroke="#fff" strokeWidth={1.5} />
                ) : null,
              )}
            </Svg>

            {labels.map((label, i) =>
              showLabel(i) ? (
                <Text
                  key={label + i}
                  numberOfLines={1}
                  style={[
                    styles.xLabel,
                    { left: Math.min(Math.max(xAt(i) - p(24), 0), plotW - p(48)) },
                    selected === i && styles.xLabelActive,
                  ]}
                >
                  {label}
                </Text>
              ) : null,
            )}
          </View>

          {renderAxis('right')}
        </View>
      )}

      <View style={styles.legend}>
        {[left, right].map((s) => (
          <View key={s.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: s.color }]} />
            <Text style={styles.legendText}>{s.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  tick: { position: 'absolute', fontSize: p(10), fontFamily: 'Poppins-SemiBold' },
  tickLeft: { right: p(6), textAlign: 'right' },
  tickRight: { left: p(6) },
  xLabel: {
    position: 'absolute',
    bottom: p(2),
    width: p(48),
    textAlign: 'center',
    fontSize: p(10),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
  },
  xLabelActive: { fontFamily: 'Poppins-Bold', color: COLORS.text },
  tooltip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(12),
    minHeight: p(30),
    backgroundColor: COLORS.bg,
    borderRadius: p(10),
    paddingHorizontal: p(12),
    marginBottom: p(10),
  },
  tooltipDate: { fontSize: p(12), fontFamily: 'Poppins-Bold', color: COLORS.text },
  tooltipValue: { fontSize: p(12), fontFamily: 'Poppins-SemiBold' },
  tooltipHint: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: p(20), marginTop: p(8) },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: p(6) },
  legendDot: { width: p(10), height: p(10), borderRadius: p(5) },
  legendText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
});

export default DualAxisChart;
