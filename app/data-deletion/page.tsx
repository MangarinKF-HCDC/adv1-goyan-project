import Link from "next/link";
import { Shell } from "../discovery/shell";
import { Heading, Panel } from "../features/ui";

export const metadata = { title: "GoYan! Data Deletion Instructions" };

const supportEmail = "kylefrancis.mangarin@hcdc.edu.ph";

export default function DataDeletionPage() {
  return (
    <Shell experience variant="contained">
      <div className="legal-frame">
        <p className="public-kicker">Privacy and account access</p>
        <Heading title="Data Deletion Instructions" />
        <Panel className="legal-content">
          <section>
            <h2>Request deletion of your GoYan data</h2>
            <p>You can request deletion of your GoYan account and associated data, including data GoYan received through Facebook Login. You do not need to sign in to send a request.</p>
            <ol>
              <li>Email <a href={`mailto:${supportEmail}?subject=GoYan%20data%20deletion%20request`}>{supportEmail}</a> with the subject <strong>GoYan data deletion request</strong>.</li>
              <li>Include the email linked to your GoYan account and say whether you want to delete your whole account or only the information GoYan received through Facebook Login. If you no longer have access to that email, say so in your message.</li>
              <li>GoYan will verify that the account is yours before acting and reply with the outcome. Some records may need to be retained where required by law.</li>
            </ol>
            <p>Do not send passwords, login codes, payment details, or identity documents with your initial request.</p>
          </section>
          <section>
            <h2>Remove GoYan from Facebook</h2>
            <p>You can also remove GoYan from Facebook’s Apps and Websites settings. That removes GoYan’s Facebook access but does not delete data already stored by GoYan. Use the request above for that.</p>
          </section>
          <Link className="secondary-button" href="/privacy">Read the Privacy Policy</Link>
        </Panel>
      </div>
    </Shell>
  );
}
