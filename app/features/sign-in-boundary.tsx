import Link from "next/link";
import { Heading, Panel } from "./ui";

export function SignInBoundary({ role, href, businessSetup = false }: { role: "Personal" | "Business"; href: string; businessSetup?: boolean }) {
  const returnTo = encodeURIComponent(href);
  return <div className="booking-confirmation"><Panel className="demo-stack">
    <Heading title={"Sign in to your " + role + " account"} />
    <p>{businessSetup ? "Sign in or create a business account to continue setup." : "Sign in to continue to your " + role.toLowerCase() + " account."}</p>
    <div className="demo-actions"><Link href={"/sign-in?returnTo=" + returnTo} className="primary-button">Go to sign in</Link>
      {businessSetup ? <Link href={"/sign-up?type=business&returnTo=" + returnTo} className="secondary-button">Create a business account</Link> :
        <Link href="/search" className="secondary-button">Explore services</Link>}</div>
  </Panel></div>;
}

