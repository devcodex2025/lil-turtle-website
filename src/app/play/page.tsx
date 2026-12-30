import type { Metadata } from "next";
import TurboShell from "@/turbo-shell";

const title = "Lil Turtle: Turbo Shell | Free 3D runner";
const description = "Slow by nature. Fast by choice. A free 3D endless runner: dodge, jump, slide and spin through the jungle. No wallet needed.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play" },
  openGraph: { title, description, url: "/play", siteName: "Lil Turtle", type: "website", images: [{ url: "/turbo-shell/og.jpg", width: 1200, height: 630, alt: "Lil Turtle spinning through the jungle in his shell" }] },
  twitter: { card: "summary_large_image", site: "@lilturtlenft", title, description, images: ["/turbo-shell/og.jpg"] },
};

export default function PlayPage() {
  return <TurboShell homeHref="/" />;
}
