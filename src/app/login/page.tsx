import { Suspense } from "react";
import { LoginClient } from "./login-client";

export default function LoginPage() {
  const oauthProviders = {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    github: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET)
  };

  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#071A1F" }} />}>
      <LoginClient oauthProviders={oauthProviders} />
    </Suspense>
  );
}
