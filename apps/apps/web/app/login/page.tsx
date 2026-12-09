import { GuestOnly } from "@/components/auth/guest-only";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <GuestOnly>
      <LoginForm />
    </GuestOnly>
  );
}
