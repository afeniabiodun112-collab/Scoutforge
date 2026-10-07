import StaticPage from '@/components/StaticPage';
export const metadata = { title: 'Privacy Policy' };
export default function PrivacyPage() {
  return (
    <StaticPage title="Privacy Policy" updated="October 2026">
      <p>This policy explains what Scoutforge collects and why. It is a starting template. Have it reviewed against the laws that apply to you (for example the NDPR/NDPA in Nigeria) before you rely on it.</p>
      <h2>What we collect</h2>
      <ul>
        <li><b>Account data:</b> your name, email address and a hashed password.</li>
        <li><b>Your content:</b> email lists you paste or upload, subject lines, messages, templates, campaign status and upload history.</li>
        <li><b>Usage data:</b> daily counts, days active and plan information.</li>
        <li><b>Payments:</b> handled by Paystack. We store the reference, plan and amount, never your card details.</li>
      </ul>
      <h2>How we use it</h2>
      <p>To run the service, enforce plan limits, send account emails (confirmation and password reset) and provide support. We do not sell your data.</p>
      <h2>How sending works</h2>
      <p>Scoutforge opens emails in your own email app. Campaign emails are sent from your account by your email provider and do not pass through our servers. Elite features that read websites fetch only the public pages you enter.</p>
      <h2>Service providers</h2>
      <p>We use MongoDB for storage, Resend to deliver account emails and Paystack to process payments. Each handles data under its own terms.</p>
      <h2>Sharing lists</h2>
      <p>Lists you share with another Elite member are visible to that member and are deleted automatically after 5 days.</p>
      <h2>Your rights</h2>
      <p>You can change your name and password, or delete your account and all associated data, from Settings. For anything else, <a href="/contact/">contact us</a>.</p>
      <h2>Your responsibility</h2>
      <p>You are responsible for having a lawful basis to contact the people on your lists and for following anti-spam rules that apply to you.</p>
    </StaticPage>
  );
}
