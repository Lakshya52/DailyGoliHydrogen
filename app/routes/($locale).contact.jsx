import {useState} from 'react';
import {Link} from 'react-router';
import {
  ArrowUpRight,
  Clock,
  HelpCircle,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  RotateCcw,
  Send,
} from 'lucide-react';

const SUPPORT_EMAIL = 'dailygoli.official@gmail.com';
const SUPPORT_PHONE_DISPLAY = '+91 98189 74293';
const SUPPORT_PHONE_HREF = 'tel:+919818974293';
const WHATSAPP_URL = `https://wa.me/919818974293?text=${encodeURIComponent(
  'Hi DailyGoli team, I have a question about my order.',
)}`;
// const ADDRESS_LINES = [
//   'K Dee Ventures, Shop No-106,',
//   'MC Complex, Sector-15, Noida,',
//   'Uttar Pradesh – 201301',
// ];
// const ADDRESS = ADDRESS_LINES.join(' ');
// const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
//   ADDRESS,
// )}`;

const TOPICS = [
  'Order support',
  'Product question',
  'Returns & refunds',
  'Shipping & delivery',
  'Business enquiry',
  'Something else',
];

export const meta = () => [
  {title: 'DailyGoli | Contact Us'},
  {
    name: 'description',
    content:
      'Contact the DailyGoli team for help with orders, products, shipping, returns, or business enquiries.',
  },
];

export default function Contact() {
  const [status, setStatus] = useState('idle');

  /**
   * The storefront has no contact-form backend, so the form opens the visitor's
   * email app with the message pre-filled. The direct email link stays visible
   * as a fallback for anyone without a configured mail client.
   */
  const handleSubmit = (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get('name') ?? '').trim();
    const email = String(formData.get('email') ?? '').trim();
    const phone = String(formData.get('phone') ?? '').trim();
    const topic = String(formData.get('topic') ?? 'General enquiry').trim();
    const message = String(formData.get('message') ?? '').trim();

    const subject = `[DailyGoli] ${topic}${name ? ` — ${name}` : ''}`;
    const body = [
      `Name: ${name}`,
      `Email: ${email}`,
      phone ? `Phone: ${phone}` : null,
      `Topic: ${topic}`,
      '',
      message,
    ]
      .filter(Boolean)
      .join('\n');

    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(body)}`;

    setStatus('sent');
  };

  return (
    <main className="min-h-screen bg-(--bg-light) pt-[15dvh] pb-24 text-(--color-primary)">
      <section className="mx-auto w-full max-w-6xl px-6 md:px-10">
        {/* Hero */}
        <div className="mx-auto max-w-3xl flex flex-col items-center text-center">
          {/* <span className="inline-flex items-center gap-2 rounded-full border border-(--color-primary)/10 bg-white/80 px-4 py-1.5 text-[11px] font-lex-med uppercase tracking-[0.18em]">
            <MessageCircle size={14} aria-hidden="true" />
            Contact us
          </span> */}
          <h1 className="mt-5 font-lex-med text-4xl leading-[1.05] tracking-tight md:text-6xl">
            We’re here to help.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed opacity-65 md:text-base">
            Questions about your order, the product, or a return? Send us a
            message and our team will get back to you.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          {/* Contact details */}
          <div className="space-y-3">
            <ContactCard
              icon={Mail}
              label="Email us"
              value={SUPPORT_EMAIL}
              href={`mailto:${SUPPORT_EMAIL}`}
            />
            <ContactCard
              icon={Phone}
              label="Call us"
              value={SUPPORT_PHONE_DISPLAY}
              href={SUPPORT_PHONE_HREF}
            />
            <ContactCard
              icon={MessageCircle}
              label="WhatsApp"
              value="Chat with our team"
              href={WHATSAPP_URL}
              external
            />

            <div className="flex items-start gap-4 rounded-2xl bg-(--color-primary) p-5 text-(--accent)">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                <Clock size={20} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-[11px] font-lex-med uppercase tracking-[0.16em] opacity-70">
                  Response time
                </span>
                <span className="mt-1 block text-sm leading-relaxed">
                  We usually reply within one business day.
                </span>
              </span>
            </div>
          </div>

          {/* Form */}
          <form
            onSubmit={handleSubmit}
            className="contact-form w-full rounded-[2rem] border border-(--color-primary)/10 bg-white p-6 shadow-[0_20px_60px_rgba(4,54,26,0.06)] md:p-8"
          >
            <div className="mb-6">
              <h2 className="font-lex-med text-2xl md:text-3xl">
                Send us a message
              </h2>
              <p className="mt-2 text-sm leading-relaxed opacity-60">
                Tell us what you need help with. Include your order number if
                your question is about an existing order.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Full name"
                name="name"
                placeholder="Your name"
                autoComplete="name"
                required
              />
              <Field
                label="Email"
                name="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
              <Field
                label="Phone (optional)"
                name="phone"
                type="tel"
                placeholder="+91 98765 43210"
                autoComplete="tel"
              />

              <div>
                <label
                  htmlFor="topic"
                  className="mb-2 block text-[11px] font-lex-med uppercase tracking-[0.14em] opacity-55"
                >
                  Topic
                </label>
                <select
                  id="topic"
                  name="topic"
                  defaultValue={TOPICS[0]}
                  className="w-full rounded-xl border border-(--color-primary)/15 bg-(--bg-light) px-4 py-3 text-sm text-(--color-primary) outline-none transition focus:border-(--color-primary) focus:bg-white focus:ring-2 focus:ring-(--color-primary)/10"
                >
                  {TOPICS.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="message"
                  className="mb-2 block text-[11px] font-lex-med uppercase tracking-[0.14em] opacity-55"
                >
                  Message <span aria-hidden="true">*</span>
                </label>
                <textarea
                  id="message"
                  name="message"
                  rows={6}
                  required
                  placeholder="How can we help?"
                  className="w-full resize-y rounded-xl border border-(--color-primary)/15 bg-(--bg-light) px-4 py-3 text-sm leading-relaxed text-(--color-primary) outline-none transition placeholder:opacity-50 focus:border-(--color-primary) focus:bg-white focus:ring-2 focus:ring-(--color-primary)/10"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-(--color-primary) px-6 py-3.5 font-lex-med text-(--accent) transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-(--color-primary)/30 focus:ring-offset-2 sm:w-auto"
              >
                Send message
                <Send size={17} aria-hidden="true" />
              </button>
            </div>

            <p className=" text-xs leading-relaxed opacity-55" style={{marginTop: '0.5rem'}}>
              This opens your email app with the message filled in. You can also
              email us directly at{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="underline underline-offset-2"
              >
                {SUPPORT_EMAIL}
              </a>
              .
            </p>

            {status === 'sent' ? (
              <p
                role="status"
                aria-live="polite"
                className="mt-4 rounded-xl border border-green-700/20 bg-green-50 px-4 py-3 text-sm text-green-900"
              >
                Your email app should open now. If it doesn’t, please email us at{' '}
                {SUPPORT_EMAIL}.
              </p>
            ) : null}
          </form>
        </div>

        {/* Quick help */}
        <div className="mt-12">
          <p className="text-[11px] font-lex-med uppercase tracking-[0.18em] opacity-50">
            Quick help
          </p>
          <h2 className="mt-1 font-lex-med text-2xl md:text-3xl">
            Answers before you write
          </h2>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <QuickLink
              to="/#faqs"
              icon={HelpCircle}
              title="FAQs"
              body="Shipping, usage, and product questions."
            />
            <QuickLink
              to="/policies/refund-policy"
              icon={RotateCcw}
              title="Returns & refunds"
              body="Read our refund and return policy."
            />
            <QuickLink
              to="/product"
              icon={Package}
              title="Product details"
              body="Ingredients, capsules, and pricing."
            />
          </div>
        </div>

        {/* Address */}
        <div className="mt-10 flex flex-col gap-5 rounded-[2rem] border border-(--color-primary)/10 bg-white p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-(--bg-light) text-(--color-primary)">
              <MapPin size={20} aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-lex-med uppercase tracking-[0.16em] opacity-50">
                Registered address
              </p>
              <p className="mt-1 text-sm leading-relaxed">
                K Dee Ventures, Shop No-106, MC Complex, Sector-15, Noida, Uttar Pradesh – 201301',
              </p>
              <p className="mt-2 text-xs opacity-50">
                FSSAI License No.: 12724999000202
              </p>
            </div>
          </div>

          {/* <a
            // href={MAPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-(--color-primary) px-4 py-2.5 text-sm font-lex-med text-(--color-primary) transition hover:bg-(--color-primary) hover:text-(--accent)"
          >
            Get directions
            <ArrowUpRight size={16} aria-hidden="true" />
          </a> */}
        </div>
      </section>
    </main>
  );
}

/**
 * @param {{
 *   icon: React.ComponentType<{size?: number; 'aria-hidden'?: boolean}>;
 *   label: string;
 *   value: string;
 *   href?: string;
 *   external?: boolean;
 * }} props
 */
function ContactCard({icon: Icon, label, value, href, external = false}) {
  const content = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-(--bg-light) text-(--color-primary)">
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-lex-med uppercase tracking-[0.16em] opacity-50">
          {label}
        </span>
        <span className="mt-1 block break-words text-sm font-lex-med md:text-[15px]">
          {value}
        </span>
      </span>
    </>
  );

  const className =
    'flex items-start gap-4 rounded-2xl border border-(--color-primary)/10 bg-white p-5 transition duration-200 hover:border-(--color-primary)/30 hover:shadow-[0_12px_30px_rgba(4,54,26,0.08)]';

  if (!href) {
    return <div className={className}>{content}</div>;
  }

  return (
    <a
      href={href}
      className={className}
      {...(external
        ? {target: '_blank', rel: 'noopener noreferrer'}
        : undefined)}
    >
      {content}
    </a>
  );
}

/**
 * @param {{
 *   label: string;
 *   name: string;
 *   type?: string;
 *   placeholder?: string;
 *   autoComplete?: string;
 *   required?: boolean;
 * }} props
 */
function Field({
  label,
  name,
  type = 'text',
  placeholder,
  autoComplete,
  required = false,
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-[11px] font-lex-med uppercase tracking-[0.14em] opacity-55"
      >
        {label}
        {required ? (
          <span aria-hidden="true"> *</span>
        ) : null}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="w-full rounded-xl border border-(--color-primary)/15 bg-(--bg-light) px-4 py-3 text-sm text-(--color-primary) outline-none transition placeholder:opacity-50 focus:border-(--color-primary) focus:bg-white focus:ring-2 focus:ring-(--color-primary)/10"
      />
    </div>
  );
}

/**
 * @param {{
 *   to: string;
 *   icon: React.ComponentType<{size?: number; 'aria-hidden'?: boolean}>;
 *   title: string;
 *   body: string;
 * }} props
 */
function QuickLink({to, icon: Icon, title, body}) {
  return (
    <Link
      to={to}
      className="group flex items-start justify-between gap-4 rounded-2xl border border-(--color-primary)/10 bg-white p-5 transition hover:border-(--color-primary)/30 hover:shadow-sm"
    >
      <span className="flex items-start gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-(--bg-light) text-(--color-primary)">
          <Icon size={18} aria-hidden="true" />
        </span>
        <span>
          <span className="block font-lex-med">{title}</span>
          <span className="mt-1 block text-sm leading-relaxed opacity-60">
            {body}
          </span>
        </span>
      </span>
      <ArrowUpRight
        size={18}
        className="mt-1 shrink-0 opacity-40 transition group-hover:opacity-100"
        aria-hidden="true"
      />
    </Link>
  );
}
