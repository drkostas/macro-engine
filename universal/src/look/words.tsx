import { Text, type TextProps } from "react-native";
import colours from "./colours.json";

/** Archivo, the letters of the website, in the two weights that the app uses. */
export const PLAIN = "Archivo-450";
export const STRONG = "Archivo-650";

export type Tone = "on" | "soft" | "green" | "hot" | "alarm" | "ink";

export interface WordsProps extends TextProps {
  size?: number;
  strong?: boolean;
  tone?: Tone;
}

/** Words on a page. Numbers get digits of one width, so they stand under each other. */
export function Words({ size = 17, strong = false, tone = "on", style, ...rest }: WordsProps) {
  return (
    <Text
      maxFontSizeMultiplier={1.5}
      {...rest}
      style={[
        {
          color: colours[tone],
          fontFamily: strong ? STRONG : PLAIN,
          fontSize: size,
          // A large letter needs a line of 1.15, or Android cuts its lower end.
          lineHeight: Math.round(size * (size > 20 ? 1.15 : 1.4)),
          letterSpacing: size > 30 ? -0.03 * size : size > 20 ? -0.015 * size : 0,
          fontVariant: ["tabular-nums"],
        },
        style,
      ]}
    />
  );
}
