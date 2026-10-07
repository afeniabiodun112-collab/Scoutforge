import Link from 'next/link';
import { Check, Crown, Send, Zap, Shield, Globe, Shuffle, FileUp, Share2, BarChart3, Gift, ChevronRight } from 'lucide-react';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import Footer from '@/components/Footer';

const FEATURES = [
  [Send, 'text-ok', 'Fast Mail Send', 'Paste your contacts, write once with {name} and {website} tags, and generate a personalised link for every recipient in seconds.'],
  [Zap, 'text-warn', 'Auto-Scout', 'Opens emails in your app on a timer. Set the delay, click start, and walk away. No third-party sending accounts needed.'],
  [Globe, 'text-accent', 'URL Scouting', 'Enter website URLs and Scoutforge reads the public pages to collect contact emails. Each email gets the right website tag automatically.'],
  [Shuffle, 'text-accent', 'Multi-Message Generation', 'Rotate different subject lines and messages across your list so consecutive emails never look identical.'],
  [FileUp, 'text-warn', 'Smart File Upload', 'Drop in a CSV, TXT or Excel file. Scoutforge extracts, deduplicates and validates the addresses.'],
  [Share2, 'text-ok', 'Share Lists (Elite)', 'Send a curated list directly to another Elite member. They can import it in one click. Lists expire after 5 days for security.'],
  [BarChart3, 'text-accent', 'Live Dashboard', 'Campaign progress, daily usage and total outreach at a glance. See what is sent and what is still pending.'],
  [Shield, 'text-ok', 'AI Writing Tools (Elite)', 'Grammar check, spam trigger scan, subject analyser and message rephrasing — all on your message before you generate links.'],
];
const PLANS = [
  { name: 'Free Trial', price: null, note: '7-day trial, no card', limit: '300 emails / day', elite: false, features: ['Basic personalisation · {name} and {website}', 'Manual send from your email app', 'Auto-Scout', 'Email extraction and deduplication tools', '2 saved templates', '31-day access to upload history'] },
  { name: 'Elite', price: 200, note: '₦200/month · best value', limit: 'Unlimited emails / day', elite: true, features: ['Everything in trial plus:', 'Higher daily limit', 'URL scouting', 'Smart File Upload', 'AI writing tools and subject analysis', 'Preview and test email', 'Global email search', 'Save up to 50 campaigns', 'Status filters (sent / pending)', 'Share lists with other Elite members'] },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <nav className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Logo />
          <div className="flex items-center gap-2"><ThemeToggle />
            <Link href="/login/" className="btn btn-ghost px-4 py-2 text-sm">Sign in</Link>
            <Link href="/signup/" className="btn btn-primary px-4 py-2 text-sm">Start free</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="glow relative overflow-hidden px-5 py-20 text-center">
        <div className="mx-auto max-w-3xl">
          <span className="pill bg-accent/15 text-accent mb-6 inline-block px-4 py-1.5 text-sm">Priced in Naira · No card needed to start</span>
          <h1 className="text-5xl font-extrabold leading-tight tracking-tight sm:text-6xl">
            Personalised email outreach.<br /><span className="text-accent">At scale.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
            Write once. Scoutforge personalises every email with the recipient's name and website,
            then opens each one in your own email app so you stay in control of your sending reputation.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/signup/" className="btn btn-primary px-8 py-3.5 text-base sm:w-auto w-full">
              Start your free trial <ChevronRight className="h-5 w-5" />
            </Link>
            <Link href="#features" className="btn btn-ghost px-8 py-3.5 text-base sm:w-auto w-full">See features</Link>
          </div>
          <p className="mt-5 text-sm text-muted">7-day free trial · 300 emails/day · no card required</p>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-3xl px-5 py-16">
        <h2 className="mb-10 text-center text-3xl font-extrabold">How it works</h2>
        <div className="space-y-6">
          {[['1. Paste your contacts', 'Drop in emails from any source. Scoutforge cleans, deduplicates and validates them instantly.'],
            ['2. Write your message once', 'Use {name} and {website} to personalise. Add alternatives for Multi-Message rotation.'],
            ['3. Generate personalised links', 'One click creates a mailto link for every recipient with their own subject and body.'],
            ['4. Let Auto-Scout do the rest', 'Set a delay and Scoutforge opens each email in your app on a timer while you do other things.'],
          ].map(([title, body]) => (
            <div key={title} className="card flex items-start gap-4">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 font-bold text-accent">{title[0]}</span>
              <div><div className="font-bold">{title.slice(3)}</div><div className="mt-1 text-sm text-muted">{body}</div></div>
            </div>))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 bg-surface/60 px-5 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-10 text-center text-3xl font-extrabold">Everything you need</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map(([Icon, cls, title, body]) => (
              <div key={title} className="card">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-current/15 ${cls} mb-3`}><Icon className="h-5 w-5" /></span>
                <div className="font-bold">{title}</div><div className="mt-1.5 text-sm text-muted">{body}</div>
              </div>))}
        </div></div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-20 mx-auto max-w-3xl px-5 py-16">
        <h2 className="mb-2 text-center text-3xl font-extrabold">Simple, Naira pricing</h2>
        <p className="mb-10 text-center text-muted">Start free. Upgrade when you are ready.</p>
        <div className="grid gap-6 sm:grid-cols-2">
          {PLANS.map((p) => (
            <div key={p.name} className={`card flex flex-col ${p.elite ? 'border-accent/40 bg-accent/5' : ''}`}>
              {p.elite && <span className="pill bg-accent/15 text-accent mb-4 self-start"><Crown className="mr-1 h-3 w-3" />Best value</span>}
              <div className="text-2xl font-extrabold">{p.name}</div>
              <div className="mt-1 text-3xl font-extrabold">{p.price ? `₦${p.price.toLocaleString()}` : 'Free'}</div>
              <div className="text-sm text-muted">{p.note}</div>
              <div className="mt-3 inline-block rounded-full bg-surface px-3 py-1 text-sm font-semibold">{p.limit}</div>
              <ul className="mt-5 flex-1 space-y-2.5">
                {p.features.map((f) => <li key={f} className="flex items-start gap-2.5 text-sm text-muted"><Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" />{f}</li>)}
              </ul>
              <Link href="/signup/" className={`btn mt-6 w-full py-3 ${p.elite ? 'btn-primary' : 'btn-ghost'}`}>
                {p.elite ? <><Crown className="h-4 w-4" /> Get Elite</> : 'Start free trial'}
              </Link>
            </div>))}
        </div>
      </section>

      {/* Referral callout */}
      <section className="bg-accent/10 px-5 py-12 text-center">
        <div className="mx-auto max-w-xl">
          <Gift className="mx-auto mb-4 h-10 w-10 text-accent" />
          <h2 className="text-2xl font-extrabold">Earn free Elite months</h2>
          <p className="mt-3 text-muted">When 3 of your invited friends subscribe to Elite you get +1 free month. 7 friends → +3 months. 12 friends → +6 months. The cycle repeats.</p>
          <Link href="/signup/" className="btn btn-primary mt-6 px-8 py-3 text-base">Start and get your referral link</Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
