import type { Metadata } from "next";
import { PastePage } from "@/components/paste/paste-page";

export const metadata: Metadata = { title: "Read any text" };

export default function Paste() {
  return <PastePage />;
}
