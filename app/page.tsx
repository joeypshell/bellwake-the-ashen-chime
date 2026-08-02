import type { Metadata } from "next";
import { BellwakeGame } from "./game/BellwakeGame";

export const metadata: Metadata = {
  title: "Bellwake: The Ashen Chime",
  description:
    "An original pixel-art party JRPG about memory, duty, and a bell that should never ring.",
};

export default function Home() {
  return <BellwakeGame />;
}
