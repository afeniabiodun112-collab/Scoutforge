import StaticPage from '@/components/StaticPage';
export const metadata = { title: 'FAQ' };
export const FAQS = [
  ['Does Scoutforge send the emails for me?', 'No. Scoutforge prepares each personalised email and opens it in your own email app (Gmail, Outlook, Apple Mail and others). You press send, or let Auto-Scout open them one by one. Sending always happens from your account.'],
  ['Why does my browser ask for permission to open my email app?', 'Browsers ask before handing a link to another app. Choose “Always allow” for this site in your browser settings so Auto-Scout can run without prompts. Installing Scoutforge as an app helps on some devices but does not remove the prompt everywhere.'],
  ['What do the green and yellow emails mean?', 'Green means not opened yet. Yellow means opened in your email app. “Sent” in Scoutforge means the link was opened. It does not confirm that the email was delivered.'],
  ['What are {name} and {website}?', '{name} comes from the Name column in your spreadsheet when you upload one (matched to the corresponding email). If no name is provided it is guessed from the email address (ada.okafor@x.com becomes “Ada”). {website} is the domain of the email, a Website/URL column from your spreadsheet, or the site it was found on when you use URL scouting.'],

  ['What is the daily limit?', 'Each plan has a daily cap on how many email links you can generate. It resets every day. You can see your usage on the dashboard and billing page.'],
  ['What does Elite include?', 'A higher daily limit, AI writing tools, subject analysis, preview and test email, URL scouting, Smart File Upload, saved campaigns, status filters, global search and list sharing with other Elite members.'],
  ['How do referrals work?', 'When 3 friends you invited subscribe to Elite you earn +1 free month. 7 friends gives +3 months in total, 12 gives +6, and the cycle repeats.'],
  ['How do I get a refund or cancel?', 'Elite is prepaid and does not renew automatically. See our Refund Policy for details, or contact us.'],
];
export default function FaqPage() {
  return (
    <StaticPage title="Frequently asked questions">
      <div className="space-y-3 !pl-0">{FAQS.map(([q, a]) => (
        <details key={q} className="group rounded-2xl border border-line bg-card p-4 open:border-accent/40"><summary className="cursor-pointer list-none font-semibold text-ink">{q}</summary><p className="mt-2 text-sm">{a}</p></details>))}</div>
    </StaticPage>
  );
}
