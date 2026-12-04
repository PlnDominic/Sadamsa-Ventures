import { Suspense } from "react";
import { LoginForm } from "./LoginForm";
export const metadata = { title: "Sign in" };
export default function Login() {
  return <div className="container narrow"><h1 className="page-title">Sign in with your phone</h1><p className="lede">We&apos;ll text you a one-time code. No password needed.</p><Suspense><LoginForm /></Suspense></div>;
}
