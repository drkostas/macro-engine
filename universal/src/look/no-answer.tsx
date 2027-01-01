import { useRouter } from "expo-router";
import { API_BASE, type useProfile } from "../lib/api";
import { Empty, Waiting } from "./page";

/** Names the server that gave no answer and the reason. */
export const noAnswer = (error: string) => `Could not read ${API_BASE} (${error}).`;

/** What a page shows while it has no answer: the wait, the way to the first steps, or what went wrong. */
export function NoAnswer({ here, what, reading }: {
  here: "/dashboard" | "/settings";
  /** "The day" */
  what: string;
  reading: Pick<ReturnType<typeof useProfile>, "error" | "missing" | "refetch">;
}) {
  const router = useRouter();
  if (reading.missing) {
    return <Empty here={here} title="Welcome to macro-engine" why="Set up your profile, and it works out your targets." between="Nothing in it yet" button="Get started" onPress={() => router.push("/onboard")} />;
  }
  if (!reading.error) return <Waiting here={here} />;
  return <Empty here={here} title={`${what} did not load`} why={noAnswer(reading.error)} alarm between="No answer" button="Retry" onPress={reading.refetch} />;
}
