import { AuthProvider } from "@/lib/auth-context";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata = { title: "SFY Coach" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><AuthProvider>{children}</AuthProvider></body></html>;
}
