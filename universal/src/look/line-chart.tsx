import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { chart } from "./chart";
import colours from "./colours.json";
import { number } from "./day";
import { Words } from "./words";

const [WIDTH, HEIGHT, PAD] = [290, 130, 8];
/** The room at the left for the numbers of the scale. */
const SCALE = 56;

/** A line over time, with its scale at the left and the first and the last day under it. */
export function LineChart({ values, dots, from, to, says }: {
  values: number[];
  /** What was measured on each day, when the line is an average of it. */
  dots?: number[];
  from: string;
  to: string;
  says: string;
}) {
  // Both stand on one scale.
  const { points, ticks } = chart([...values, ...(dots ?? [])], WIDTH, HEIGHT);
  const x = (i: number) => (values.length === 1 ? WIDTH / 2 : (i / (values.length - 1)) * WIDTH);
  const line = values.map((_, i) => `${i ? "L" : "M"}${x(i)},${points[i][1]}`).join("");
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={says}>
      <View style={{ aspectRatio: (SCALE + WIDTH + PAD) / (HEIGHT + 2 * PAD) }}>
        <Svg width="100%" height="100%" viewBox={`${-SCALE} ${-PAD} ${SCALE + WIDTH + PAD} ${HEIGHT + 2 * PAD}`}>
          {ticks.map((t) => (
            <Path key={t.value} d={`M0,${t.y}H${WIDTH}`} stroke={colours.line} strokeWidth={1} />
          ))}
          {dots?.map((_, i) => (
            <Circle key={i} cx={x(i)} cy={points[values.length + i][1]} r={2.6} fill={colours.bread} />
          ))}
          <Path d={line} fill="none" stroke={colours.green} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
        </Svg>
        {ticks.map((t) => (
          <View key={t.value} className="absolute left-0 h-6 justify-center" style={{ top: `${((t.y + PAD) / (HEIGHT + 2 * PAD)) * 100}%`, marginTop: -12 }}>
            <Words size={14} maxFontSizeMultiplier={1}>
              {Number.isInteger(t.value) ? number(t.value) : t.value.toFixed(1)}
            </Words>
          </View>
        ))}
      </View>
      <View className="mt-1 flex-row justify-between" style={{ paddingLeft: `${(SCALE / (SCALE + WIDTH + PAD)) * 100}%` }}>
        <Words size={14}>{from}</Words>
        <Words size={14}>{to}</Words>
      </View>
    </View>
  );
}
