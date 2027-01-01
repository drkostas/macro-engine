import { useRouter } from "expo-router";
import { Empty } from "../look/page";

export default function NotFound() {
  const router = useRouter();
  return <Empty title="Nothing in here" why="There is no page at this address." between="404" button="Back to today" onPress={() => router.replace("/dashboard")} />;
}
