import { HOME_TITLE, HOME_DESCRIPTION, LINK_PREVIEW_DESCRIPTION } from "@/lib/site";
import { readServiceConfig } from "@/server/environment";
import {accessMode} from "@/server/environment";
import AccessGate from "@/components/AccessGate";
import { AuthProvider } from "@/lib/auth-context";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  metadataBase: new URL(readServiceConfig().appUrl ?? "http://localhost:3000"),
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  openGraph: { title: HOME_TITLE, description: LINK_PREVIEW_DESCRIPTION, images: ["/api/og"] },
  twitter: { card: "summary_large_image", title: HOME_TITLE, description: LINK_PREVIEW_DESCRIPTION, images: ["/api/og"] },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><AuthProvider mode={accessMode()}><AccessGate mode={accessMode()}>{children}</AccessGate></AuthProvider></body></html>;
}
