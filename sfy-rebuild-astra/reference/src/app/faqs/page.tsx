import { redirect } from "next/navigation";

// /faqs was never a real route (404 on main). Header and old copy sometimes
// used the plural; send it to the canonical /faq.
export default function FaqsRedirect() {
  redirect("/faq");
}
