// Local mocks only. This test never calls the hosted Supabase project.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

function moduleAt(file, imports) {
  const source = fs.readFileSync(file, "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, require: name => {
    if (name === "react/jsx-runtime") return requireReactJsx;
    if (!(name in imports)) throw new Error(`Unmocked import ${name}`);
    return imports[name];
  }, process, console, URL, Request, Response, setTimeout, clearTimeout });
  return exports;
}
const requireReactJsx = await import("react/jsx-runtime");
const { RequestError } = moduleAt("app/data/db.ts", {});
const config = moduleAt("app/data/oauth-config.ts", {});
const oldVercel = process.env.VERCEL_ENV;
process.env.VERCEL_ENV = "production";
assert.equal(config.authCallbackUrl("http://localhost:3000/sign-in", "oauth"),
  "https://adv1-goyan.vercel.app/auth/callback?flow=oauth");
process.env.VERCEL_ENV = oldVercel;
delete process.env.GOYAN_OAUTH_GOOGLE_ENABLED;
process.env.GOYAN_OAUTH_FACEBOOK_ENABLED = "1";
assert.equal(JSON.stringify(config.enabledSocialProviders()), JSON.stringify({ google: false }));

const calls = [];
let user = { id: "existing", role: "business", email: "existing@local.invalid" };
const cloud = { auth: {
  signInWithOAuth: async payload => { calls.push(["oauth", payload]); return { data: { url: "https://provider.example/authorize" }, error: null }; },
  signInWithPassword: async payload => { calls.push(["password", payload]); return { error: null }; },
  signUp: async payload => { calls.push(["signup", payload]); return { data: { session: null }, error: null }; },
  resetPasswordForEmail: async (...payload) => { calls.push(["recovery", payload]); return { error: null }; },
} };
const cookieWrites = [];
const jar = { get: () => null, delete: () => {}, set: (...args) => cookieWrites.push(args) };
const auth = moduleAt("app/data/cloud-auth.ts", {
  "next/headers": { cookies: async () => jar },
  "./supabase-client": { stagingSupabase: async () => cloud },
  "./cloud-runtime": { cloudUser: async () => user, cloudError: e => { throw e; } },
  "./input": { email: v => v, phone: v => v, text: v => v },
  "./db": { RequestError }, "./oauth-config": config,
});
const request = new Request("http://localhost:3000/api/auth");
await assert.rejects(auth.cloudAuth({ action: "oauth", provider: "google" }, request), /unavailable/);
await assert.rejects(auth.cloudAuth({ action: "oauth", provider: "facebook" }, request), /supported/);
process.env.GOYAN_OAUTH_GOOGLE_ENABLED = "1";
const oauth = await auth.cloudAuth({ action: "oauth", provider: "google" }, request);
assert.equal(oauth.url, "https://provider.example/authorize");
assert.equal(calls.at(-1)[1].options.redirectTo, "http://localhost:3000/auth/callback?flow=oauth");
assert.equal(calls.at(-1)[1].options.skipBrowserRedirect, true);
assert.equal("data" in calls.at(-1)[1].options, false);
await auth.cloudAuth({ action: "sign-in", email: "existing@local.invalid", password: "old-pass" }, request);
assert.equal(calls.at(-1)[0], "password");
await auth.cloudAuth({ action: "forgot-password", email: "existing@local.invalid" }, request);
assert.equal(calls.at(-1)[1][1].redirectTo, "http://localhost:3000/auth/callback?flow=recovery");
await auth.cloudAuth({ action: "sign-up", role: "personal", consent: true, email: "new@local.invalid", password: "new-password", name: "New", mobile: "+639123456789" }, request);
assert.equal(calls.at(-1)[1].options.emailRedirectTo, "http://localhost:3000/auth/callback?flow=signup");

const redirect = url => ({ location: String(url) });
let exchange = { error: null, data: { user: { id: "existing" } } };
const setup = moduleAt("app/data/business-setup.ts", {});
let workspaceSettings = {};
let onboarding = { step: 0, complete: false };
let stateFails = false;
const callback = moduleAt("app/auth/callback/route.ts", {
  "next/server": { connection: async () => {}, NextResponse: { redirect } },
  "next/headers": { cookies: async () => jar },
  "../../data/supabase-client": { stagingSupabase: async () => ({ auth: { exchangeCodeForSession: async () => exchange, verifyOtp: async () => exchange } }) },
  "../../data/cloud-runtime": { cloudUser: async () => user, cloudState: async () => {
    if (stateFails) throw new Error("State unavailable");
    return { user, workspaceSettings, onboarding };
  } },
  "../../data/business-setup": setup,
});
let result = await callback.GET(new Request("http://localhost:3000/auth/callback?flow=oauth&code=mock"));
assert.equal(result.location, "http://localhost:3000/business");
user = { ...user, role: "personal" };
result = await callback.GET(new Request("http://localhost:3000/auth/callback?flow=oauth&code=mock"));
assert.equal(result.location, "http://localhost:3000/account/bookings");
result = await callback.GET(new Request("http://localhost:3000/auth/callback?flow=oauth&error=access_denied"));
assert.equal(result.location, "http://localhost:3000/sign-in?oauth=cancelled");
exchange = { error: { code: "bad_code" }, data: { user: null } };
result = await callback.GET(new Request("http://localhost:3000/auth/callback?flow=oauth&code=bad"));
assert.equal(result.location, "http://localhost:3000/sign-in?oauth=error");
exchange = { error: null, data: { user: { id: "existing" } } };
result = await callback.GET(new Request("http://localhost:3000/auth/callback?flow=signup&code=signup"));
assert.equal(result.location, "http://localhost:3000/sign-in?confirmed=1");
result = await callback.GET(new Request("http://localhost:3000/auth/callback?flow=recovery&code=recovery"));
assert.equal(result.location, "http://localhost:3000/forgot-password?token=recovery");
assert.equal(cookieWrites.at(-1)[0], "goyan-recovery");
user = { ...user, role: "business" };
const businessSignUp = suffix => callback.GET(new Request("http://localhost:3000/auth/callback?" + suffix));
assert.equal((await businessSignUp("flow=signup&code=verified")).location, "http://localhost:3000/business/onboarding");
assert.equal((await businessSignUp("type=email&token_hash=verified")).location, "http://localhost:3000/business/onboarding");
workspaceSettings = { phone: "+639123456789", address: "Test Street", city: "Test City" };
onboarding = { step: 1, complete: false };
assert.equal((await businessSignUp("flow=signup&code=verified")).location, "http://localhost:3000/business/onboarding/verification");
onboarding = { step: 2, complete: false, verificationId: "test-doc" };
assert.equal((await businessSignUp("type=email&token_hash=verified")).location, "http://localhost:3000/business/onboarding/first-listing");
onboarding = { ...onboarding, complete: true };
assert.equal((await businessSignUp("flow=signup&code=verified")).location, "http://localhost:3000/business");
stateFails = true;
assert.equal((await businessSignUp("type=email&token_hash=verified")).location, "http://localhost:3000/sign-in?confirmed=1");
stateFails = false;
exchange = { error: { code: "otp_expired" }, data: { user: null } };
assert.equal((await businessSignUp("type=email&token_hash=expired")).location, "http://localhost:3000/sign-in?link=expired");
user = { ...user, role: "personal" };
exchange = { error: null, data: { user: { id: "existing" } } };
process.env.VERCEL_ENV = "production";
result = await callback.GET(new Request("http://localhost:3000/auth/callback?flow=oauth&code=mock"));
assert.equal(result.location, "https://adv1-goyan.vercel.app/account/bookings");
result = await callback.GET(new Request("http://localhost:3000/auth/callback?flow=oauth&error=access_denied"));
assert.equal(result.location, "https://adv1-goyan.vercel.app/sign-in?oauth=cancelled");
process.env.VERCEL_ENV = oldVercel;

function mock(name) {
  function MockComponent({ children, ...props }) {
    delete props.unoptimized;
    return React.createElement(name, props, children);
  }
  MockComponent.displayName = 'Mock' + name;
  return MockComponent;
}
const UI = { Heading: ({ title }) => React.createElement("h1", null, title), Panel: mock("section") };
const { AuthExperience } = moduleAt("app/features/auth-experience.tsx", {
  "next/image": mock("img"), "next/link": mock("a"),
  "next/navigation": { useRouter: () => ({ replace() {}, refresh() {} }) },
  "react": React, "./business-category-fields": { BusinessCategoryFields: () => null },
  "./store": { refreshState: async () => {}, getDemoData: () => ({}) }, "./ui": UI,
  "../data/business-setup": setup,
});
const props = { mode: "sign-in", initialRole: "personal", returnTo: "", token: "", notice: "", mailEnabled: true };
let html = renderToStaticMarkup(React.createElement(AuthExperience, { ...props, socialProviders: { google: false } }));
assert.doesNotMatch(html, /Continue with Google|Continue with Facebook/);
html = renderToStaticMarkup(React.createElement(AuthExperience, { ...props, socialProviders: { google: true } }));
assert.match(html, /Continue with Google/); assert.doesNotMatch(html, /Continue with Facebook/);
html = renderToStaticMarkup(React.createElement(AuthExperience, { ...props, mode: "sign-up", socialProviders: { google: true } }));
assert.match(html, /Continue with Google/); assert.doesNotMatch(html, /Continue with Facebook/);
html = renderToStaticMarkup(React.createElement(AuthExperience, { ...props, mode: "sign-up", initialRole: "business", socialProviders: { google: true } }));
assert.doesNotMatch(html, /Continue with Google|Continue with Facebook/);
console.log("PASS: flags default off, provider visibility, PKCE OAuth start/callback, cancel/error, production origin, and email/password/recovery separation.");
