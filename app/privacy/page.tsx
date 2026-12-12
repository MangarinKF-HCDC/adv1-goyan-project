import { LegalDraft } from "../features/legal-draft";

export const metadata = { robots: { index: false, follow: false } };
export default function Page() {
  return <LegalDraft type="privacy" />;
}

