import type { Metadata } from "next";
import TurboShell from "@/turbo-shell";

const title = "Lil Turtle: Turbo Shell | 3D jet skate game";
const description = "Choose one of 40 Lil Turtle riders and race across five tropical levels on a rocket skateboard. Play free and compete on the leaderboard.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play" },
  openGraph: { title, description, url: "/play", siteName: "Lil Turtle", type: "website", images: [{ url: "/turbo-shell/og.jpg", width: 1200, height: 630, alt: "Lil Turtle on a rocket skateboard" }] },
  twitter: { card: "summary_large_image", site: "@lilturtlenft", title, description, images: ["/turbo-shell/og.jpg"] },
};

export default function PlayPage() {
  return <TurboShell homeHref="/" />;
}
