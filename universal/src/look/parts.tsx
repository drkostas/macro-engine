import { Children, useState, type ComponentProps, type ReactNode } from "react";
import { Modal, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import colours from "./colours.json";
import { PLAIN, Words, type Tone } from "./words";

/** The pieces that every page is made of, after components/look/parts.tsx and globals.css of the website. */

const KINDS = {
  /** The one to press first. */
  hot: { box: "border-hot bg-hot", tone: "ink" },
  plain: { box: "border-on bg-on", tone: "ink" },
  /** An outline, for every other one. */
  ghost: { box: "border-soft", tone: "on" },
} as const;

export function Button({ label, onPress, kind = "plain", disabled = false, wide = false }: { label: string; onPress: () => void; kind?: keyof typeof KINDS; disabled?: boolean; wide?: boolean }) {
  const { box, tone } = KINDS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-[46px] justify-center rounded-[10px] border-2 px-5 py-2 active:opacity-70 ${disabled ? "border-line bg-line" : box} ${wide ? "" : "self-start"}`}
    >
      <Words strong tone={disabled ? "on" : tone} className="text-center">
        {label}
      </Words>
    </Pressable>
  );
}

/** One of several things that can be on or off. */
export function Chip({ label, on, onPress, disabled = false }: { label: string; on: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={on} aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-[44px] justify-center rounded-[10px] border-2 px-[14px] py-1.5 active:opacity-70 ${on ? "border-green bg-green" : "border-line"} ${disabled ? "opacity-50" : ""}`}
    >
      <Words size={16} strong tone={on ? "ink" : "on"}>
        {label}
      </Words>
    </Pressable>
  );
}

/** One thing of a few. */
export function Choice<T extends string>({ name, options, value, onChange }: { name?: string; options: readonly (readonly [T, string])[]; value: T; onChange: (key: T) => void }) {
  return (
    <View>
      {name ? <Words className="mb-2">{name}</Words> : null}
      <View className="flex-row flex-wrap gap-2">
        {options.map(([key, label]) => (
          <Chip key={key} label={label} on={key === value} onPress={() => onChange(key)} />
        ))}
      </View>
    </View>
  );
}

export function TextLink({ label, onPress, disabled = false, tone = "on", strong = false }: { label: string; onPress: () => void; disabled?: boolean; tone?: Tone; strong?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} hitSlop={6} className={`min-h-[40px] justify-center active:opacity-70 ${disabled ? "opacity-50" : ""}`}>
      <Words tone={tone} strong={strong} style={{ textDecorationLine: "underline" }}>
        {label}
      </Words>
    </Pressable>
  );
}

/** Less or more, in a round button. */
export function Round({ sign, says, onPress, quiet = false, disabled = false }: { sign: "less" | "more"; says: string; onPress: () => void; quiet?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={says}
      disabled={disabled}
      onPress={onPress}
      className={`items-center justify-center rounded-full active:opacity-70 ${quiet ? "h-11 w-11 border-2 border-soft" : "h-14 w-14 bg-hot"} ${disabled ? "opacity-50" : ""}`}
    >
      <Svg width={22} height={22} viewBox="0 0 22 22">
        <Path d={sign === "less" ? "M2 11h18" : "M2 11h18M11 2v18"} stroke={quiet ? colours.on : colours.ink} strokeWidth={quiet ? 2.6 : 3.4} strokeLinecap="round" />
      </Svg>
    </Pressable>
  );
}

/** A field. With a name it stands above it, and without one the name is only for a screen reader. */
export function Field({ label, bare = false, style, ...rest }: ComponentProps<typeof TextInput> & { label: string; bare?: boolean }) {
  const [here, setHere] = useState(false);
  return (
    <View className={bare ? "" : "flex-1"}>
      {bare ? null : <Words className="mb-1.5">{label}</Words>}
      <TextInput
        accessibilityLabel={label}
        autoCorrect={false}
        maxFontSizeMultiplier={1.5}
        placeholderTextColor={colours.soft}
        selectionColor={colours.hot}
        cursorColor={colours.hot}
        keyboardAppearance="dark"
        onFocus={() => setHere(true)}
        onBlur={() => setHere(false)}
        {...rest}
        style={[
          { minHeight: 46, borderRadius: 10, borderWidth: 2, outlineStyle: "solid", outlineWidth: 0, borderColor: here ? colours.hot : colours.line, backgroundColor: colours.raised, paddingHorizontal: 14, paddingVertical: 8, fontFamily: PLAIN, fontSize: 17, color: colours.on, fontVariant: ["tabular-nums"] },
          style,
        ]}
      />
    </View>
  );
}

/** A part of a page with its own heading. */
export function Part({ title, under, children }: { title: string; under?: string; children?: ReactNode }) {
  return (
    <View>
      <Words size={24} strong accessibilityRole="header">
        {title}
      </Words>
      {under ? (
        <Words tone="soft" className="mt-1.5">
          {under}
        </Words>
      ) : null}
      <View className="mt-5">{children}</View>
    </View>
  );
}

export interface Fact {
  name: string;
  value: string;
  unit?: string;
  under?: string;
  tone?: Tone;
}

/** A few numbers beside each other, each under its name. */
export function Facts({ facts }: { facts: readonly Fact[] }) {
  return (
    <View className="flex-row flex-wrap gap-x-10 gap-y-5">
      {facts.map((f) => (
        <View key={f.name} accessible>
          <Words size={15} tone="soft">
            {f.name}
          </Words>
          <Words size={22} strong tone={f.tone}>
            {f.value}
            {f.unit ? <Words size={16} tone={f.tone}>{` ${f.unit}`}</Words> : null}
          </Words>
          {f.under ? (
            <Words size={15} tone="soft">
              {f.under}
            </Words>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** Things below each other, with a line between them and no box around them. */
export function Rows({ children }: { children: ReactNode }) {
  return (
    <View>
      {Children.toArray(children).map((child, i) => (
        <View key={i} className={i > 0 ? "border-t-[1.5px] border-line" : ""}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** A line that opens what belongs to it. */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} className="min-h-[52px] flex-row items-center justify-between gap-4 py-2 active:opacity-70">
        <Words strong className="flex-1">
          {title}
        </Words>
        <View style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }}>
          <Svg width={14} height={14} viewBox="0 0 14 14">
            <Path d="M4 1.5L9.5 7L4 12.5" fill="none" stroke={colours.soft} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </View>
      </Pressable>
      {open ? <View className="pb-5 pt-1">{children}</View> : null}
    </>
  );
}

/** Words about something that needs attention. */
export function Note({ tone, children }: { tone: "green" | "hot" | "alarm"; children: string }) {
  return (
    <View accessibilityRole="alert" style={{ borderLeftWidth: 5, borderLeftColor: colours[tone] }} className="py-0.5 pl-4">
      <Words>{children}</Words>
    </View>
  );
}

/** What opens over a page, at the lower end of the screen. */
export function Sheet({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(18, 4, 24, 0.72)" }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} className="absolute inset-0" />
        <View className="rounded-t-2xl bg-raised px-6 pt-[26px]" style={{ paddingBottom: 26 + bottom }}>
          <Words size={30} strong accessibilityRole="header">
            {title}
          </Words>
          {children}
        </View>
      </View>
    </Modal>
  );
}
