import { useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Ellipse, Path } from "react-native-svg";
import colours from "./colours.json";
import type { State } from "./day";
import { label, PHONE, sandwich, type Shape } from "./sandwich";
import { Words } from "./words";

export interface PictureLayer {
  id: string;
  name: string;
  /** What stands behind the name, such as the calories or the grams. */
  value: string;
  kcal: number;
  shape: Shape;
  state: State;
  /** What a screen reader says in place of the short words in the layer. */
  says?: string;
}

const GREENS = [colours.green, colours["green-2"], colours["green-3"]];
const percent = (part: number, all: number) => `${(part / all) * 100}%` as const;

/** Layers of food between two pieces of bread. The first layer lies at the bottom. */
export function SandwichPicture({ layers, goal, name, onOpen, empty = "Nothing in it yet" }: {
  layers: PictureLayer[];
  /** The calories that fill it. */
  goal: number;
  /** What the picture is, for somebody who does not see it. */
  name: string;
  onOpen?: (id: string) => void;
  /** The words between the bread when there is no layer. */
  empty?: string;
}) {
  const [width, setWidth] = useState(0);
  const shown: PictureLayer[] = layers.length > 0 ? layers : [{ id: "", name: empty, value: "", kcal: 0, shape: "plain", state: "later" }];
  const drawn = sandwich(shown, goal, PHONE);
  // The words grow and shrink with the picture, so they always fit in their layer.
  const size = PHONE.letters * (width > 0 ? width / drawn.width : 1);

  return (
    <View accessibilityLabel={name} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} className="w-full max-w-[400px] self-center" style={{ aspectRatio: drawn.width / drawn.height }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${drawn.width} ${drawn.height}`}>
        <Path d={drawn.upper} fill={colours.bread} />
        {drawn.seeds.map(([x, y]) => (
          <Ellipse key={x} cx={x} cy={y} rx={PHONE.out * 0.5} ry={PHONE.out * 0.27} fill={colours["green-2"]} />
        ))}
        {shown.map((layer, i) => (
          <Path
            key={layer.id}
            d={drawn.layers[i].d}
            fill={layer.state === "next" ? colours.hot : layer.state === "eaten" ? GREENS[i % 3] : "none"}
            stroke={layer.state === "later" ? colours.soft : "none"}
            strokeWidth={PHONE.out / 6 + 0.6}
            strokeLinejoin="round"
          />
        ))}
        <Path d={drawn.lower} fill={colours.bread} />
      </Svg>
      {/* The words lie over the drawing and not in it, so the phone draws them with the letters of the app. */}
      {shown.map((layer, i) => {
        const part = drawn.layers[i];
        const half = Math.min(part.name - part.top, part.top + part.height - part.name);
        const opens = onOpen !== undefined && layer.id !== "";
        return (
          <Pressable
            key={layer.id}
            disabled={!opens}
            accessibilityRole={opens ? "button" : undefined}
            accessibilityLabel={layer.says ?? label(layer.name, layer.value, Infinity, PHONE.letters)}
            onPress={() => onOpen?.(layer.id)}
            className="absolute left-0 right-0 active:opacity-60"
            style={{ top: percent(part.top, drawn.height), height: percent(part.height, drawn.height) }}
          >
            <View className="absolute left-0 right-0 items-center justify-center" style={{ top: percent(part.name - half - part.top, part.height), height: percent(2 * half, part.height) }}>
              <Words size={size} strong tone={layer.state === "later" ? "soft" : "ink"} numberOfLines={1} maxFontSizeMultiplier={1}>
                {label(layer.name, layer.value, PHONE.bread - 4 * PHONE.out, PHONE.letters)}
              </Words>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
