"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { Role, User } from "../data/types";
import { BusinessCategoryFields } from "./business-category-fields";
import { getDemoData, refreshState } from "./store";
import { businessSetupPath } from "../data/business-setup";
import { Heading, Panel } from "./ui";
import type { SocialProvider } from "../data/oauth-config";

export type AuthMode = "sign-in" | "sign-up" | "forgot-password" | "verify";
const titles = { "sign-in": "Welcome back", "sign-up": "Create your account", "forgot-password": "Reset your password", verify: "Verify your email" };
const allowedPath = /^\/(?:booking|account|business|businesses|services|profiles)(?:\/|$)/;
const dialingCodes = {
  Philippines: "+63",
  Australia: "+61", Bangladesh: "+880", Brazil: "+55", Canada: "+1", China: "+86", Egypt: "+20",
  France: "+33", Germany: "+49", "Hong Kong": "+852", India: "+91", Indonesia: "+62",
  Italy: "+39", Japan: "+81", Malaysia: "+60", Mexico: "+52", Netherlands: "+31", "New Zealand": "+64",
  Nigeria: "+234", Pakistan: "+92", "Saudi Arabia": "+966", Singapore: "+65", "South Africa": "+27",
  "South Korea": "+82", Spain: "+34", Taiwan: "+886", Thailand: "+66", Turkey: "+90",
  "United Arab Emirates": "+971", "United Kingdom": "+44", "United States": "+1", Vietnam: "+84",
} as const;
type Country = keyof typeof dialingCodes;

function mobileDigits(value: string, country: Country) {
  const code = dialingCodes[country];
  const compact = value.replace(/[\s()-]/g, "");
  const local = compact.startsWith(code) ? compact.slice(code.length) : compact;
  const digits = local.replace(/\D/g, "");
  return country === "Philippines" ? digits.replace(/^0+/, "").slice(0, 10) : digits.slice(0, 16 - code.length);
}

function safeReturn(value: string) {
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\r\n]/.test(value)) return "";
  const url = new URL(value, "https://goyan.example");
  return allowedPath.test(url.pathname) ? url.pathname + url.search : "";
}

export async function authRequest(action: string, fields: Record<string, unknown> = {}) {
  const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fields, action }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not complete your request.");
  return result as { user?: User | null; ok?: boolean; mailEnabled?: boolean; url?: string };
}

export function AuthExperience({ mode, initialRole, returnTo, token, notice, mailEnabled, socialProviders }: {
  mode: AuthMode; initialRole: Role; returnTo: string; token: string; notice: "expired" | "confirmed" | "oauth-cancelled" | "oauth-error" | ""; mailEnabled: boolean; socialProviders: Record<SocialProvider, boolean>;
}) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(initialRole);
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [passwordText, setPasswordText] = useState("");
  const [country, setCountry] = useState<Country>("Philippines");
  const [mobile, setMobile] = useState("");
  const lock = useRef(false);
  const next = safeReturn(returnTo);
  const continuation = next ? "?returnTo=" + encodeURIComponent(next) : "";
  const signInHref = "/sign-in" + continuation;
  const signup = mode === "sign-up";
  const signIn = mode === "sign-in";
  const reset = mode === "forgot-password" && Boolean(token);
  const passwordField = signup || signIn || reset;
  const strength = Number(passwordText.length >= 8) + Number(passwordText.length >= 12)
    + Number(/[a-z]/.test(passwordText) && /[A-Z]/.test(passwordText)) + Number(/[^a-z]/i.test(passwordText));

  async function socialSignIn(provider: SocialProvider) {
    if (lock.current) return;
    lock.current = true; setPending(true); setError("");
    try {
      const response = await authRequest("oauth", { provider });
      if (!response.url) throw new Error("Could not start social sign-in. Try again.");
      window.location.assign(response.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start social sign-in.");
      lock.current = false; setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if ((signup || reset) && fields.password !== fields.confirm) { setError("Your passwords do not match."); return; }
    if (signup) {
      if (country === "Philippines" && !/^9\d{9}$/.test(mobile)) {
        setError("Enter a 10-digit Philippine mobile number starting with 9.");
        return;
      }
      fields.mobile = dialingCodes[country] + mobile;
    }
    lock.current = true;
    setPending(true);
    setError("");
    try {
      const response = await authRequest(reset ? "reset" : mode, { ...fields, role, token, consent: fields.consent === "on" });
      if (signup || signIn) {
        const user = response.user;
        if (!user) { if (signup) { setResult("Confirm your email"); return; } throw new Error("Sign-in did not finish. Please try again."); }
        await refreshState(true);
        const state = getDemoData();
        let destination = user.role === "business"
          ? state.user?.id === user.id ? businessSetupPath(state) : signup ? "/business/onboarding" : "/business"
          : "/account/bookings";
        const business = /^\/business(?:\/|\?|$)/.test(next);
        const personal = /^\/(?:account|booking|profiles)(?:\/|\?|$)/.test(next) && !/^\/account\/saved(?:\?|$)/.test(next);
        // A Business signup always starts setup, even if launched from another page.
        if (next && !(signup && user.role === "business") && (!business || user.role === "business") && (!personal || user.role === "personal")) destination = next;
        router.replace(destination);
        router.refresh();
      } else {
        form.reset();
        setResult(reset ? "Password updated" : mode === "verify" ? "Email verified" : "Check your email");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Try again.");
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  const showForm = mode === "verify" ? Boolean(token) : mode !== "forgot-password" || reset || mailEnabled;
  return <div className="demo-auth" data-mode={mode}><Panel>
    <p className="auth-eyebrow">{signIn ? "Account access" : signup ? "Get started" : "Account security"}</p>
    <Heading title={result || titles[mode]} />
    {result ? <div className="demo-stack">
      {result === "Confirm your email" && <p role="status">Open the confirmation link in your email, then sign in.</p>}
      {result === "Check your email" && <p role="status">If your account is eligible, a reset link will arrive shortly. Open it in the same browser where you requested it.</p>}
      <Link href={signInHref} className="secondary-button">Back to sign in</Link>
    </div> : <>
      {notice === "expired" && <p role="status">This email link could not be used. {signIn ? "Open the newest email in the same browser or use Forgot password below." : "Request a new reset link below and open it in this browser."}</p>}
      {notice === "confirmed" && <p role="status">Email confirmed. You can sign in now.</p>}
      {notice === "oauth-cancelled" && <p role="status">Social sign-in was cancelled. You can try again or use email and password.</p>}
      {notice === "oauth-error" && <p role="alert">Social sign-in could not be completed. Please try again.</p>}
      {signIn && <p>Sign in to manage your bookings and messages.</p>}
      {signup && <><p>Choose how you want to use GoYan!</p>
        <fieldset className="demo-segmented"><legend>Account type</legend>{(["personal", "business"] as const).map((value) => <label key={value}>
          <input type="radio" name="account-type" checked={role === value} onChange={() => setRole(value)} />{value === "personal" ? "Personal" : "Business"}
        </label>)}</fieldset></>}
      {mode === "verify" && <p>{token ? "Confirm your email address." : "Open the verification link sent to your email address."}</p>}
      {mode === "forgot-password" && !showForm && <p>Email delivery is currently unavailable. Contact support for help accessing your account.</p>}
      {showForm && <form className="demo-form" onSubmit={submit} aria-busy={pending}>
        {signup && <label>Full name<input name="name" autoComplete="name" maxLength={80} required /></label>}
        {mode !== "verify" && !reset && <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={180} required /></label>}
        {signup && <fieldset className="auth-phone">
          <legend>Mobile number</legend>
          <div className="auth-phone-fields">
            <label><span className="sr-only">Country code</span>
              <select name="country" autoComplete="tel-country-code" value={country} onChange={(event) => {
                const selected = event.target.value as Country;
                setCountry(selected);
                setMobile(mobileDigits(mobile, selected));
              }}>
                {Object.entries(dialingCodes).map(([name, code]) => <option key={name} value={name}>{name} ({code})</option>)}
              </select>
            </label>
            <label><span className="sr-only">Mobile number without country code</span>
              <input name="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" required
                placeholder={country === "Philippines" ? "9XX XXX XXXX" : "Mobile number"} value={mobile}
                onChange={(event) => setMobile(mobileDigits(event.target.value, country))} />
            </label>
          </div>
        </fieldset>}
        {passwordField && <>
          <label>Password<span className="password-field">
            <input name="password" type={visible ? "text" : "password"} autoComplete={signIn ? "current-password" : "new-password"}
              placeholder={signIn ? undefined : "At least 8 characters"} minLength={signIn ? undefined : 8} maxLength={128}
              aria-describedby={signup ? "password-strength" : undefined} onChange={signup ? (event) => setPasswordText(event.target.value) : undefined} required />
            <button type="button" className="text-button" aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"}</button>
          </span></label>
          {signup && <div className="auth-strength" id="password-strength">
            <div aria-hidden="true">{Array.from({ length: 4 }, (_, index) => <i key={index} data-filled={index < strength} />)}</div>
            <small>Password strength{passwordText ? " · " + (passwordText.length < 8 ? "Too short" : ["Weak", "Fair", "Good", "Strong"][strength - 1]) : ""}</small>
          </div>}
          {(signup || reset) && <label>Confirm password<input name="confirm" type={visible ? "text" : "password"} autoComplete="new-password" maxLength={128} required /></label>}
        </>}
        {signup && role === "business" && <><label>Business name<input name="business" autoComplete="organization" maxLength={80} required /></label><BusinessCategoryFields /></>}
        {signup && <label className="demo-check"><input name="consent" type="checkbox" required />
          <span>I agree to the <Link href="/terms" target="_blank" rel="noopener">Terms</Link> and <Link href="/privacy" target="_blank" rel="noopener">Privacy Policy</Link>.</span></label>}
        {signIn && <Link className="auth-text-link" href={"/forgot-password" + continuation}>Forgot password?</Link>}
        {error && <p className="demo-error" role="alert">{error}</p>}
        <button className="primary-button" disabled={pending}>{pending ? "Please wait…" :
          signIn ? "Sign in" : signup ? "Create account" : reset ? "Update password" : mode === "verify" ? "Verify email" : "Send reset link"}</button>
      </form>}
      {(signIn || signup && role === "personal") && socialProviders.google && <div className="demo-stack">
        <p className="auth-divider"><span>or</span></p>
        <div className="auth-social" aria-label="Social sign-in">
          {socialProviders.google && <button className="secondary-button" type="button" disabled={pending} onClick={() => socialSignIn("google")}><Image src="/global/icons/google.svg" alt="" width={26} height={26} unoptimized />Continue with Google</button>}
        </div>
      </div>}
      {signIn ? <div className="demo-stack">
        <p className="auth-sign-up">New to GoYan! <Link href={"/sign-up" + continuation}>Sign up</Link></p>
      </div> : <p><Link className="auth-text-link" href={signInHref}>{signup ? "Already registered? Sign in" : "Back to sign in"}</Link></p>}
    </>}
  </Panel></div>;
}
