import { redirect } from "next/navigation";

// The dashboard checks for a session and sends signed-out visitors to /login.
export default function Home() {
  redirect("/dashboard");
}
