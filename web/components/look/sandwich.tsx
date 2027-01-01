"use client";

import { useWide } from "@/lib/look/use-wide";
import { label, PHONE, sandwich, WIDE, type Shape } from "@/lib/look/sandwich";
import type { State } from "@/lib/look/day";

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

const GREENS = ["var(--green)", "var(--green-2)", "var(--green-3)"];

/** Layers of food between two pieces of bread. The first layer lies at the bottom. */
export function Sandwich({
  layers,
  goal,
  name,
  onOpen,
  empty = "Nothing in it yet",
}: {
  layers: PictureLayer[];
  /** The calories that fill it. */
  goal: number;
  /** What the picture is, for somebody who does not see it. */
  name: string;
  onOpen?: (id: string) => void;
  /** The words between the bread when there is no layer. */
  empty?: string;
}) {
  const size = useWide() ? WIDE : PHONE;
  const shown = layers.length > 0 ? layers : [{ id: "", name: empty, value: "", kcal: 0, shape: "plain" as Shape, state: "later" as State }];
  const drawn = sandwich(shown, goal, size);
  const middle = drawn.width / 2;

  return (
    <svg
      role="group"
      aria-label={name}
      viewBox={`0 0 ${drawn.width} ${Math.ceil(drawn.height)}`}
      className="sandwich mx-auto block h-auto w-full max-w-[400px] overflow-visible md:max-w-[600px]"
    >
      <path d={drawn.upper} fill="var(--bread)" />
      <g fill="var(--green-2)">
        {drawn.seeds.map(([x, y]) => (
          <ellipse key={x} cx={x} cy={y} rx={size.out * 0.5} ry={size.out * 0.27} />
        ))}
      </g>
      {shown.map((layer, i) => {
        const part = drawn.layers[i];
        const room = size.bread - 4 * size.out;
        const opens = onOpen && layer.id !== "";
        return (
          <g
            key={layer.id}
            className="layer"
            data-state={layer.state}
            {...(opens && {
              role: "button",
              tabIndex: 0,
              "aria-label": layer.says ?? `${layer.name}, ${layer.value}`,
              onClick: () => onOpen(layer.id),
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                onOpen(layer.id);
              },
            })}
          >
            <path
              d={part.d}
              fill={layer.state === "next" ? "var(--hot)" : layer.state === "eaten" ? GREENS[i % 3] : "transparent"}
              stroke={layer.state === "later" ? "var(--soft)" : "none"}
              strokeWidth={size.out / 6 + 0.6}
              strokeLinejoin="round"
            />
            <text
              x={middle}
              y={part.name + size.letters * 0.35}
              textAnchor="middle"
              fontSize={size.letters}
              fontWeight={650}
              fill={layer.state === "later" ? "var(--soft)" : "var(--ink)"}
            >
              {label(layer.name, layer.value, room, size.letters)}
            </text>
          </g>
        );
      })}
      <path d={drawn.lower} fill="var(--bread)" />
    </svg>
  );
}
