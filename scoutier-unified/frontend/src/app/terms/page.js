import StaticPage from '@/components/StaticPage';
export const metadata = { title: 'Terms of Service' };
export default function TermsPage() {
  return (
    <StaticPage title="Terms of Service" updated="October 2026">
      <p>These terms are a starting template. Have them reviewed by a lawyer before launch.</p>
      <h2>Using Scoutforge</h2>
      <p>You must be old enough to form a binding contract and provide accurate account details. You are responsible for activity on your account and for keeping your password safe.</p>
      <h2>Acceptable use</h2>
      <ul>
        <li>Do not send unlawful, deceptive, harassing or unsolicited bulk messages that break anti-spam laws.</li>
        <li>Do not scrape sites in ways that violate their terms or the law, or try to disrupt the service.</li>
        <li>Do not share your account or resell access.</li>
      </ul>
      <p>We may suspend accounts that break these rules.</p>
      <h2>Plans and limits</h2>
      <p>Free trials and Elite plans have daily limits shown in the app. Elite is prepaid for the period you choose and does not renew automatically.</p>
      <h2>Your content</h2>
      <p>You keep ownership of your lists and messages. You give us permission to store and process them to provide the service.</p>
      <h2>No guarantees about delivery</h2>
      <p>Because emails are sent from your own account, delivery depends on your email provider and the recipients’ servers. “Sent” in Scoutforge means a link was opened, not that an email was delivered or read.</p>
      <h2>Liability</h2>
      <p>The service is provided “as is”. To the extent the law allows, we are not liable for indirect losses, lost profits or deliverability issues.</p>
      <h2>Contact</h2>
      <p>Questions? <a href="/contact/">Contact us</a>.</p>
    </StaticPage>
  );
}
