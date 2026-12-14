import Link from 'next/link';
import { Apple, ArrowRight, BadgeCheck, Boxes, Check, FileText, GitBranch, Moon, Printer, Receipt, ScanLine, ShieldCheck, Users, WifiOff } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import Logo from '@/components/Logo';
import { CountUp, Reveal, SalesChart, StockBars } from './Bits';
import PhoneDemo from './PhoneDemo';

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
const SUPPORT_WHATSAPP = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP; // digits only, e.g. 2547XXXXXXXX
const SHOPS = ['Butcheries', 'Fish sellers', 'Cereal shops', 'Groceries', 'Laundries', 'Gas refills', 'Any shop that sells by weight or count'];

const FAQ = [
  ['Do I need internet to sell?', 'No. Sales are saved on your phone and upload by themselves when you are back online. Stock and prices are kept in step the next time you connect.'],
  ['Which printers work?', 'Bluetooth thermal receipt printers. You pair the printer once in the app, then every sale can print a receipt with the cash given and the change.'],
  ['What happens after the 7 days?', 'You choose a monthly or yearly plan and pay by M-Pesa to the till number shown in the app. Ask us if you need more time.'],
  ['Can I have more than one shop or branch?', 'Yes. Each branch has its own stock, prices and sales, and you see them together as the owner. Extra branches and cashier accounts are part of the paid plans.'],
  ['Can my staff use it too?', 'Yes. You add cashiers with their own login. They can sell, and you decide what they can see.'],
  ['Can I delete my account and my data?', 'Yes, at any time from the Account page in the app or on the website.'],
];

function Section({ id, children, className = '' }: { id?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`mx-auto w-full max-w-6xl px-5 ${className}`}>
      {children}
    </section>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-600">{children}</p>;
}

// The Play Store badge says "Coming soon" until the app is public. Then set NEXT_PUBLIC_PLAY_STORE_URL on Vercel and it becomes a link.
const PLAY_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL || '';

export default function Landing() {
  return (
    <div className="overflow-x-clip">
      {/* NAV */}
      <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-3">
          <Link href="/" className="flex items-center gap-2.5 font-bold">
            <Logo size={36} /> Kilo Pay POS
          </Link>
          <nav className="mx-auto hidden items-center gap-1 rounded-full border border-stone-200 bg-surface p-1 text-sm text-stone-600 md:flex">
            {[['Features', '#features'], ['How it works', '#how'], ['Pricing', '#pricing'], ['Questions', '#faq']].map(([l, h]) => (
              <a key={h} href={h} className="rounded-full px-4 py-1.5 hover:bg-brand-50 hover:text-brand-700">{l}</a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <ThemeToggle />
            <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 sm:block">Log in</Link>
            <Link href="/signup" className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#065F46]">Start free trial</Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <div className="lp-hero-bg">
        <div className="lp-grid-bg" aria-hidden />
        <Section className="grid items-center gap-10 pb-16 pt-14 md:grid-cols-[1.1fr_.9fr] md:pt-20">
          <div>
            <Eyebrow>Sales and stock for shops that weigh</Eyebrow>
            <h1 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Sell by weight.<br />Print the receipt.<br /><span className="font-display text-[1.1em] font-normal italic tracking-normal text-brand-600">Know your stock.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-stone-600">
              Kilo Pay POS is a simple till for butcheries, fish sellers, cereal shops and groceries. It works on your smartphone, prints on a Bluetooth printer, and keeps selling when the internet is off.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3 font-semibold text-white shadow-lg shadow-brand-600/25 hover:bg-[#065F46]">
                Start your 7-day free trial <ArrowRight size={18} />
              </Link>
              <a href="#how" className="inline-flex items-center rounded-full border border-stone-300 bg-surface px-6 py-3 font-semibold text-stone-700 hover:border-brand-600">See how it works</a>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-stone-600">
              {['No card needed', 'Works offline', 'Cancel any time'].map((t) => (
                <li key={t} className="flex items-center gap-1.5"><Check size={16} className="text-brand-600" /> {t}</li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              {PLAY_URL ? (
                <a href={PLAY_URL} target="_blank" rel="noopener noreferrer" aria-label="Get Kilo Pay POS on Google Play" className="flex items-center gap-2.5 rounded-xl bg-[#111111] px-4 py-2 text-white ring-1 ring-white/15 transition-transform hover:-translate-y-0.5">
                  <svg width="24" height="26" viewBox="0 0 24 26" aria-hidden="true"><path d="M1 1.2v23.6c0 .5.5.8.9.5L22 13.6c.4-.2.4-.8 0-1L1.9.7C1.5.4 1 .7 1 1.2Z" fill="#34D399" /><path d="M1 1.2 13 13 1 24.8" fill="none" /><path d="m1 1.2 12 11.8 4-4L1.9.7C1.5.4 1 .7 1 1.2Z" fill="#6EE7B7" /><path d="m1 24.8 12-11.8 4 4-15.1 7.8c-.4.3-.9 0-.9-.5Z" fill="#059669" /></svg>
                  <span className="text-left leading-tight"><span className="block text-[10px] uppercase tracking-wide text-white/70">Get it on</span><span className="block text-base font-semibold">Google Play</span></span>
                </a>
              ) : (
                <span aria-label="Google Play version coming soon" className="flex cursor-default items-center gap-2.5 rounded-xl bg-[#111111] px-4 py-2 text-white opacity-60 ring-1 ring-white/15">
                  <svg width="24" height="26" viewBox="0 0 24 26" aria-hidden="true"><path d="M1 1.2v23.6c0 .5.5.8.9.5L22 13.6c.4-.2.4-.8 0-1L1.9.7C1.5.4 1 .7 1 1.2Z" fill="#34D399" /><path d="M1 1.2 13 13 1 24.8" fill="none" /><path d="m1 1.2 12 11.8 4-4L1.9.7C1.5.4 1 .7 1 1.2Z" fill="#6EE7B7" /><path d="m1 24.8 12-11.8 4 4-15.1 7.8c-.4.3-.9 0-.9-.5Z" fill="#059669" /></svg>
                  <span className="text-left leading-tight"><span className="block text-[10px] uppercase tracking-wide text-white/70">Coming soon on</span><span className="block text-base font-semibold">Google Play</span></span>
                </span>
              )}
              <span aria-label="App Store version coming soon" className="flex cursor-default items-center gap-2.5 rounded-xl bg-[#111111] px-4 py-2 text-white opacity-60 ring-1 ring-white/15">
                <Apple size={26} fill="currentColor" />
                <span className="text-left leading-tight"><span className="block text-[10px] uppercase tracking-wide text-white/70">Coming soon on the</span><span className="block text-base font-semibold">App Store</span></span>
              </span>
            </div>
          </div>
          <div className="relative">
            <div className="lp-blob absolute -right-6 top-6 h-64 w-64 rounded-full bg-brand-200/60 blur-3xl" />
            <PhoneDemo />
            <div className="lp-float-slow absolute -left-2 top-16 hidden rounded-2xl border border-stone-200 bg-surface px-4 py-3 shadow-xl sm:block">
              <div className="text-[11px] text-stone-500">Today</div>
              <div className="text-lg font-bold">KES <CountUp to={48250} duration={2200} /></div>
            </div>
            <div className="lp-float absolute -right-2 bottom-24 hidden items-center gap-2 rounded-2xl border border-stone-200 bg-surface px-4 py-3 text-sm shadow-xl sm:flex">
              <Printer size={18} className="text-brand-600" /> Receipt printed
            </div>
          </div>
        </Section>
      </div>

      {/* SHOP TYPES MARQUEE */}
      <div className="border-y border-stone-200 bg-stone-50 py-6">
        <p className="mb-4 text-center text-sm text-stone-500">Built for shops that sell by weight or count</p>
        <div className="lp-marquee-wrap overflow-hidden">
          <div className="lp-marquee flex w-max gap-4">
            {[...SHOPS, ...SHOPS].map((s, i) => (
              <span key={i} className="whitespace-nowrap rounded-full border border-stone-200 bg-surface px-5 py-2 text-sm font-medium text-stone-700">{s}</span>
            ))}
          </div>
        </div>
      </div>

      {/* STATS */}
      <Section className="py-20">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <Reveal>
            <Eyebrow>Made for the counter</Eyebrow>
            <h2 className="text-3xl font-bold leading-tight sm:text-4xl">Simple enough for a busy Saturday morning.</h2>
            <p className="mt-4 text-stone-600">Pick an item, type the weight, take the cash and print. No training course, no computer, and no waiting for network.</p>
          </Reveal>
          <div className="grid grid-cols-2 gap-4">
            {[
              [7, '', ' days', 'free trial, no card'],
              [499, 'KES ', '', 'a month for one shop'],
              [3, '', ' steps', 'from signup to first sale'],
              [6, '', '+', 'kinds of shops supported'],
            ].map(([n, p, s, l], i) => (
              <Reveal key={l as string} delay={i * 90}>
                <div className="lp-cardgrid rounded-2xl border border-stone-200 bg-surface p-5 text-center shadow-sm">
                  <div className="text-3xl font-bold text-brand-600"><CountUp to={n as number} prefix={p as string} suffix={s as string} /></div>
                  <div className="mt-1 text-xs uppercase tracking-wider text-stone-500">{l as string}</div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </Section>

      {/* FEATURE CARDS */}
      <Section id="features" className="pb-20">
        <Reveal>
          <div className="mb-10 max-w-2xl">
            <Eyebrow>Core features</Eyebrow>
            <h2 className="text-3xl font-bold sm:text-4xl">Everything the shop needs, nothing it does not.</h2>
          </div>
        </Reveal>
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: ScanLine, t: 'Fast sales', d: 'Choose the item, enter the weight, and the price is worked out. Take cash and see the change straight away.', pts: ['Weight or count', 'Cash received and change'] },
            { icon: Boxes, t: 'Stock you can trust', d: 'Add stock when it arrives, record what is spoilt, correct the count, and see what is left after every sale.', pts: ['What is left after every sale', 'Restock, spoilage and corrections'] },
            { icon: Users, t: 'Customers and credit', d: 'Keep a list of customers, sell on credit, and record their payments when they come.', pts: ['Who owes what', 'Payment history'] },
          ].map((f, i) => (
            <Reveal key={f.t} delay={i * 110}>
              <div className="lp-card lp-cardgrid h-full rounded-3xl border border-stone-200 bg-surface p-6 shadow-sm">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><f.icon size={24} /></span>
                <h3 className="text-xl font-semibold">{f.t}</h3>
                <p className="mt-2 text-sm text-stone-600">{f.d}</p>
                <ul className="mt-4 space-y-2 text-sm">
                  {f.pts.map((p) => <li key={p} className="flex items-center gap-2"><BadgeCheck size={16} className="text-brand-600" /> {p}</li>)}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* REAL SCREENS */}
      <Section className="pb-24">
        <Reveal>
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <Eyebrow>See it in action</Eyebrow>
            <h2 className="text-3xl font-bold sm:text-4xl">Real screens from the app.</h2>
            <p className="mt-3 text-stone-600">Weigh, add to the cart, take payment, print, and check your sales. All on one phone.</p>
          </div>
        </Reveal>
        <div className="grid items-start gap-10 sm:grid-cols-3 sm:gap-6">
          {[
            ['sell', 'Weigh and sell', 'Pick the item, put it on the scale, add it to the cart.', 'sm:mt-10'],
            ['receipt', 'Print the receipt', 'Print on a Bluetooth printer, or share it.', ''],
            ['sales', 'Know your sales', 'Charts by day, branch and item.', 'sm:mt-16'],
          ].map(([img, t, d, mt], i) => (
            <Reveal key={img} delay={i * 140} className={mt}>
              <div className="text-center">
                <div className={`${i === 1 ? 'lp-float' : i === 0 ? 'lp-float-slow' : 'lp-float'} mx-auto w-[220px] rounded-[30px] bg-[#111827] p-2.5 shadow-2xl shadow-black/25 ring-1 ring-white/10 transition-transform duration-300 hover:scale-105 sm:w-full sm:max-w-[250px]`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/shots/${img}.jpg`} alt={t as string} width={600} height={1277} loading="lazy" className="block h-auto w-full rounded-[22px]" />
                </div>
                <h3 className="mt-5 font-semibold">{t as string}</h3>
                <p className="mx-auto mt-1 max-w-[240px] text-sm text-stone-600">{d as string}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* ANALYTICS SHOWCASE */}
      <div className="bg-stone-50 py-20">
        <Section>
          <Reveal>
            <div className="mx-auto mb-10 max-w-2xl text-center">
              <Eyebrow>Know your day</Eyebrow>
              <h2 className="text-3xl font-bold sm:text-4xl">See what you sold, and what is left.</h2>
              <p className="mt-3 text-stone-600">Your sales and stock update as you sell, so closing the day takes minutes and not an evening.</p>
            </div>
          </Reveal>
          <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <Reveal>
              <div className="h-full rounded-3xl border border-stone-200 bg-surface p-6 shadow-sm">
                <div className="mb-2 flex items-end justify-between">
                  <div>
                    <div className="text-sm text-stone-500">Sales this week</div>
                    <div className="text-3xl font-bold">KES <CountUp to={287400} duration={2000} /></div>
                  </div>
                  <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">Sample data</span>
                </div>
                <SalesChart />
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="h-full rounded-3xl border border-stone-200 bg-surface p-6 shadow-sm">
                <div className="mb-4 text-sm font-semibold">Stock on the shelf</div>
                <StockBars />
                <div className="mt-6 rounded-2xl bg-brand-50 p-3 text-sm text-brand-800">Each sale takes stock off the shelf automatically.</div>
              </div>
            </Reveal>
          </div>
        </Section>
      </div>

      {/* HOW IT WORKS */}
      <Section id="how" className="py-20">
        <Reveal>
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <Eyebrow>How it works</Eyebrow>
            <h2 className="text-3xl font-bold sm:text-4xl">From signup to first sale in three steps.</h2>
          </div>
        </Reveal>
        <div className="relative grid gap-6 md:grid-cols-3">
          <div className="lp-line absolute left-[16%] right-[16%] top-7 hidden h-0.5 md:block" />
          {[
            ['1', 'Create your account', 'Sign up with your email, confirm it with the code we send, and you are in.'],
            ['2', 'Set up your shop', 'Choose your kind of shop, name it, and add your items with their prices.'],
            ['3', 'Start selling', 'Add stock, pair your printer, and make your first sale. It works offline too.'],
          ].map(([n, t, d], i) => (
            <Reveal key={n} delay={i * 160}>
              <div className="relative text-center">
                <div className="lp-step relative z-10 mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-xl font-bold text-white shadow-lg shadow-brand-600/30" style={{ animationDelay: `${i * 0.5}s` }}>{n}</div>
                <h3 className="text-lg font-semibold">{t}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm text-stone-600">{d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* MORE FEATURES */}
      <div className="bg-stone-50 py-20">
        <Section>
          <Reveal>
            <div className="mb-10 max-w-2xl">
              <Eyebrow>And more</Eyebrow>
              <h2 className="text-3xl font-bold sm:text-4xl">Ready as your shop grows.</h2>
            </div>
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              [WifiOff, 'Works offline', 'Sell with no internet. Everything uploads when you are back online.'],
              [Printer, 'Bluetooth receipts', 'Print on a thermal printer, with cash given and change on the slip.'],
              [GitBranch, 'Branches', 'Each branch has its own stock, prices and sales. You see them all.'],
              [Users, 'Cashiers', 'Give staff their own login and control what they can do.'],
              [FileText, 'PDF statements', 'Download sales and expense statements for any dates you choose, on the website.'],
              [Moon, 'Dark mode', 'Easy on the eyes for the late shift. Switch any time.'],
              [Receipt, 'Expenses and day close', 'Record what you spent and count the till at the end of the day.'],
              [ShieldCheck, 'Your data is yours', 'Delete your account and data whenever you want.'],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof Printer;
              return (
                <Reveal key={t as string} delay={(i % 3) * 90}>
                  <div className="lp-card lp-cardgrid flex h-full gap-4 rounded-2xl border border-stone-200 bg-surface p-5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><I size={22} /></span>
                    <div>
                      <h3 className="font-semibold">{t as string}</h3>
                      <p className="mt-1 text-sm text-stone-600">{d as string}</p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </Section>
      </div>

      {/* PRICING */}
      <Section id="pricing" className="py-20">
        <Reveal>
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <Eyebrow>Pricing</Eyebrow>
            <h2 className="text-3xl font-bold sm:text-4xl">Start free. Pay when you are ready.</h2>
            <p className="mt-3 text-stone-600">7 days free to try everything for one shop. Then pick the plan that fits the number of branches. Pay a year and get 2 months free.</p>
          </div>
        </Reveal>
        <div className="grid gap-5 md:grid-cols-3">
          {[
            ['1 branch', 499, 'For a single shop', false],
            ['2 branches', 799, 'For a shop with a second outlet', true],
            ['3 branches', 999, 'Then KES 250 for each extra branch', false],
          ].map(([t, p, d, hot], i) => (
            <Reveal key={t as string} delay={i * 110}>
              <div className={`lp-card relative h-full rounded-3xl border p-7 ${hot ? 'border-brand-600 bg-brand-50 shadow-xl shadow-brand-600/10' : 'border-stone-200 bg-surface'}`}>
                {hot ? <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white">Popular</span> : null}
                <div className="text-sm font-semibold text-stone-500">{t as string}</div>
                <div className="mt-2 text-4xl font-bold">KES <CountUp to={p as number} /></div>
                <div className="text-sm text-stone-500">a month</div>
                <p className="mt-3 text-sm text-stone-600">{d as string}</p>
                <ul className="mt-5 space-y-2 text-sm">
                  {['Sales, items and stock', 'Offline selling and receipts', 'Stock, customers and reports', 'Cashier accounts'].map((x) => (
                    <li key={x} className="flex items-center gap-2"><Check size={16} className="text-brand-600" /> {x}</li>
                  ))}
                </ul>
                <Link href="/signup" className={`mt-6 block rounded-full py-3 text-center font-semibold ${hot ? 'bg-brand-600 text-white hover:bg-[#065F46]' : 'border border-stone-300 bg-transparent hover:border-brand-600'}`}>Start free trial</Link>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-stone-500">Pay by M-Pesa. Cashier accounts and extra branches need a paid plan; during the trial you sell on your own.</p>
      </Section>

      {/* FAQ */}
      <div className="bg-stone-50 py-20">
        <Section id="faq" className="max-w-3xl">
          <Reveal>
            <div className="mb-8 text-center">
              <Eyebrow>Questions</Eyebrow>
              <h2 className="text-3xl font-bold sm:text-4xl">Good to know</h2>
            </div>
          </Reveal>
          <div className="space-y-3">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group rounded-2xl border border-stone-200 bg-surface p-5 open:shadow-sm">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q}
                  <span className="text-xl text-brand-600 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm text-stone-600">{a}</p>
              </details>
            ))}
          </div>
        </Section>
      </div>

      {/* CTA */}
      <Section className="py-20">
        <Reveal>
          <div className="lp-cta lp-cardgrid-w relative overflow-hidden rounded-[2rem] px-6 py-14 text-center text-white">
            <h2 className="text-3xl font-bold sm:text-4xl">Start your 7-day free trial</h2>
            <p className="mx-auto mt-3 max-w-xl text-white/90">Set up your shop in a few minutes. No card needed.</p>
            <Link href="/signup" className="lp-pulse mt-7 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 font-semibold text-[#065F46]">Create my account <ArrowRight size={18} /></Link>
          </div>
        </Reveal>
      </Section>

      {/* FOOTER */}
      <footer className="border-t border-stone-200 bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5 font-bold"><Logo size={34} /> Kilo Pay POS</div>
            <p className="mt-3 max-w-xs text-sm text-stone-600">Simple sales and stock for shops that sell by weight or count.</p>
          </div>
          <div className="text-sm">
            <div className="mb-3 font-semibold">Product</div>
            <ul className="space-y-2 text-stone-600">
              <li><a href="#features" className="hover:text-brand-700">Features</a></li>
              <li><a href="#pricing" className="hover:text-brand-700">Pricing</a></li>
              <li><Link href="/login" className="hover:text-brand-700">Log in</Link></li>
              <li><Link href="/signup" className="hover:text-brand-700">Sign up</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <div className="mb-3 font-semibold">Company</div>
            <ul className="space-y-2 text-stone-600">
              <li><Link href="/terms" className="hover:text-brand-700">Terms</Link></li>
              <li><Link href="/privacy" className="hover:text-brand-700">Privacy policy</Link></li>
              <li><Link href="/delete-account" className="hover:text-brand-700">Delete your account</Link></li>
              {SUPPORT_EMAIL ? <li><a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-brand-700">{SUPPORT_EMAIL}</a></li> : null}
              {SUPPORT_WHATSAPP ? <li><a href={`https://wa.me/${SUPPORT_WHATSAPP}`} className="hover:text-brand-700">WhatsApp us</a></li> : null}
            </ul>
          </div>
        </div>
        <div className="border-t border-stone-200 py-5 text-center text-xs text-stone-500">© {new Date().getFullYear()} Kilo Pay POS. All rights reserved.</div>
      </footer>
    </div>
  );
}
