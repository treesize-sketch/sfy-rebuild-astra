import { Suspense } from "react";

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="flex items-center justify-center min-h-screen"><p>Loading...</p></div>}>{children}</Suspense>;
}
