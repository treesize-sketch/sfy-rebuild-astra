import {accessMode} from "@/server/environment";
import AccessGate from "@/components/AccessGate";
import { AuthProvider } from "@/lib/auth-context";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata = { title: "SFY Coach" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><AuthProvider mode={accessMode()}><AccessGate mode={accessMode()}>{children}</AccessGate></AuthProvider></body></html>;
}
