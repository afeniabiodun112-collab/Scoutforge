import StaticPage from '@/components/StaticPage';
export const metadata = { title: 'Refund Policy' };
export default function RefundPage() {
  return (
    <StaticPage title="Refund Policy" updated="October 2026">
      <p>This is a template. Adjust it to match the policy you actually intend to offer.</p>
      <h2>Free trial</h2>
      <p>Try Scoutforge free before paying. No card is needed to start.</p>
      <h2>Elite plans</h2>
      <p>Elite is prepaid and does not renew automatically. If something is wrong with a payment (for example a duplicate charge, or Elite not activating), <a href="/contact/">contact us</a> within 7 days with your payment reference and we will fix it or refund you.</p>
      <h2>Not covered</h2>
      <ul>
        <li>Change of mind after using Elite features for a significant part of the period.</li>
        <li>Account suspension caused by breaking the Terms of Service.</li>
        <li>Email delivery problems that come from your own email provider or account.</li>
      </ul>
      <h2>How refunds are paid</h2>
      <p>Approved refunds go back to the original payment method through Paystack. Timing depends on your bank.</p>
    </StaticPage>
  );
}
