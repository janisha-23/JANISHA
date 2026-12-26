import { useState, type FormEvent } from 'react';
import type { StoreSettings } from '../types';
import { MEDIA } from '../utils/format';
import type { RoutePath } from '../components/Header';
import { StudioPhoto } from '../components/JewelleryArt';

export function AboutPage({ onNavigate }: { onNavigate: (next: RoutePath) => void }) {
  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-20 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch mb-20">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#A6823F]">
            About JANORA
          </p>
          <h1 className="font-display text-[40px] lg:text-[52px] font-medium text-[#34291F] leading-[1.08]">
            Everyday Elegance. Lasting Shine.
          </h1>
          <p className="text-[16px] leading-relaxed text-[#5A4B3E]">
            At JANORA, we believe that jewellery is more than just an accessory. It is an
            expression of confidence, individuality and timeless beauty. Our collection is
            designed to bring effortless elegance to your everyday style.
          </p>
          <p className="text-[14px] leading-relaxed text-[#7A6B5D]">
            Curated exclusively across four timeless silhouettes — Necklaces, Rings, Bracelets,
            and Earrings — every piece focuses on wearable proportions, soft champagne tones,
            and protective anti-tarnish finishes made to transition smoothly from workdays to
            celebrations across India.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'shop', category: 'all' })}
              className="px-7 py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.05em] hover:bg-[#C6A15B] transition-colors cursor-pointer"
            >
              Explore the Collection
            </button>
          </div>
        </div>
        <div className="lg:col-span-6 min-h-[360px]">
          <StudioPhoto
            src={MEDIA.packaging}
            alt="JANORA signature ivory keepsake box and everyday jewellery"
            className="w-full h-full"
          />
        </div>
      </div>

      <div className="border-t border-[#E6DDD0] pt-14">
        <h2 className="font-display text-[32px] font-medium text-[#34291F] mb-8">
          Why Choose JANORA?
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8">
          {[
            {
              title: 'Modern Jewellery Designs',
              text: 'Clean lines, sculpted curves, and balanced proportions inspired by contemporary global minimalism.',
            },
            {
              title: 'Anti-Tarnish Collection',
              text: 'Thoughtfully finished everyday fashion jewellery designed to retain its soft champagne warmth with simple care.',
            },
            {
              title: 'Everyday Styling',
              text: 'Lightweight silhouettes created to layer naturally across office wear, casual denim, and festive outfits.',
            },
            {
              title: 'Elegant Packaging',
              text: 'Every order arrives in a minimalist ivory keepsake box with a protective pouch and care guide.',
            },
            {
              title: 'Customer-Focused Service',
              text: 'Dedicated order care, transparent pricing in INR, and responsive support before and after delivery.',
            },
            {
              title: 'Convenient Online Shopping',
              text: 'Simple pincode verification, reliable All-India shipping, and clear order tracking from dispatch to doorstep.',
            },
          ].map((item) => (
            <div key={item.title} className="border-b border-[#EDE3D5] pb-6">
              <h3 className="font-display text-[22px] font-medium text-[#34291F] mb-2">
                {item.title}
              </h3>
              <p className="text-[14px] leading-relaxed text-[#5A4B3E]">{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContactPage({ settings }: { settings: StoreSettings }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('Order Inquiry');
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const resp = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = (await resp.json()) as { message?: string; error?: string };
      if (!resp.ok) {
        setResult({ ok: false, text: data.error || 'Could not send message.' });
      } else {
        setResult({ ok: true, text: data.message || 'Message received.' });
        setName('');
        setEmail('');
        setPhone('');
        setMessage('');
      }
    } catch {
      setResult({ ok: false, text: 'Unable to reach server. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-20 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-6">
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#A6823F]">Contact Us</p>
          <h1 className="font-display text-[40px] font-medium text-[#34291F] leading-tight">
            We are here to assist you.
          </h1>
          <p className="text-[14px] leading-relaxed text-[#5A4B3E]">
            Questions about styling, gifting, order status, or bulk bridal favours? Send our
            customer care team a note and we will respond within one business day.
          </p>
          <div className="border-t border-[#E6DDD0] pt-6 space-y-4 text-[14px]">
            <div>
              <p className="text-[11px] tracking-[0.12em] uppercase text-[#7A6B5D]">Email</p>
              <p className="text-[#34291F] font-medium mt-0.5">{settings.supportEmail}</p>
            </div>
            <div>
              <p className="text-[11px] tracking-[0.12em] uppercase text-[#7A6B5D]">Phone</p>
              <p className="text-[#34291F] font-medium mt-0.5">{settings.supportPhone}</p>
            </div>
            <div>
              <p className="text-[11px] tracking-[0.12em] uppercase text-[#7A6B5D]">Studio</p>
              <p className="text-[#34291F] font-medium mt-0.5">{settings.storeLocation}</p>
            </div>
            <div>
              <p className="text-[11px] tracking-[0.12em] uppercase text-[#7A6B5D]">Instagram</p>
              <a
                href={`https://www.instagram.com/${settings.instagramHandle.replace(/^@/, '')}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#A6823F] font-medium mt-0.5 inline-block hover:text-[#34291F] transition-colors"
              >
                {settings.instagramHandle}
              </a>
            </div>
            <div>
              <p className="text-[11px] tracking-[0.12em] uppercase text-[#7A6B5D]">Dispatch</p>
              <p className="text-[#5A4B3E] mt-0.5">{settings.estimatedDispatchNote}</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <form onSubmit={handleSubmit} className="bg-[#FFFFFF] border border-[#E6DDD0] p-7 sm:p-9 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border border-[#D8CBB8] px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-[#D8CBB8] px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1.5">Phone (Optional)</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full border border-[#D8CBB8] px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1.5">Subject</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full border border-[#D8CBB8] px-3.5 py-2.5 text-[14px] bg-[#FFFFFF] focus:outline-none focus:border-[#C6A15B]"
                >
                  <option>Order Inquiry</option>
                  <option>Product Care & Sizing</option>
                  <option>Returns & Exchange</option>
                  <option>Gifting & Bulk Orders</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1.5">Message</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full border border-[#D8CBB8] px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-7 py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.05em] hover:bg-[#C6A15B] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Sending...' : 'Send Message'}
            </button>
            {result && (
              <p className={`text-[13px] ${result.ok ? 'text-[#5A4B3E]' : 'text-[#9F3A26]'}`}>
                {result.text}
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

export function PolicyPage({
  kind,
  settings,
}: {
  kind: 'privacy' | 'terms' | 'shipping';
  settings: StoreSettings;
}) {
  const title =
    kind === 'privacy'
      ? 'Privacy Policy'
      : kind === 'terms'
      ? 'Terms & Conditions'
      : 'Shipping & Returns Policy';

  const sections =
    kind === 'privacy'
      ? [
          {
            heading: 'Information We Collect',
            body: 'We collect only the contact, delivery address, and order details necessary to fulfil your JANORA purchases, answer customer care messages, and send newsletters you explicitly opt into.',
          },
          {
            heading: 'Payments & Security',
            body: 'JANORA accepts payments strictly through our official owner-uploaded Paytm UPI QR code (JANISHA KAUR ANAND · 9873740730@ptsbi). Payment screenshots submitted for UPI verification are stored privately inside protected server storage and accessed solely by the authorized JANORA Owner. JANORA never asks for or stores card numbers, CVVs, net banking passwords, or UPI PINs.',
          },
          {
            heading: 'Customer Account Protection',
            body: 'Account passwords are stored strictly as salted cryptographic hashes. Contact our care team at ' + settings.supportEmail + ' to request data updates or account removal.',
          },
        ]
      : kind === 'terms'
      ? [
          {
            heading: 'Pricing & Currency',
            body: 'All prices on JANORA are displayed in Indian Rupees (INR, ₹) between ₹350 and ₹999 and include applicable taxes unless stated otherwise at checkout.',
          },
          {
            heading: 'Product Descriptions & Care',
            body: 'JANORA offers modern anti-tarnish fashion jewellery photographed directly from our collection. Jewellery tones may appear slightly warmer or cooler depending on screen brightness and natural lighting. Follow the included care guide to preserve finish longevity.',
          },
          {
            heading: 'Orders & Availability',
            body: 'Order fulfilment is subject to stock availability. Orders are confirmed after manual verification of the UPI QR payment by the JANORA Owner.',
          },
        ]
      : [
          {
            heading: 'All-India Shipping',
            body: `We ship across serviceable Indian pincodes. Standard shipping is ₹${settings.flatShippingCharge}, and orders above ₹${settings.freeShippingThreshold.toLocaleString('en-IN')} qualify for complimentary shipping.`,
          },
          {
            heading: 'Dispatch & Transit Timelines',
            body: `${settings.estimatedDispatchNote}. Metro destinations typically deliver within 2–4 business days; other cities and towns within 4–7 business days.`,
          },
          {
            heading: 'Payment Methods & Returns',
            body: `We accept payments exclusively through our official Paytm UPI QR code. Cash on Delivery, cards, net banking, and third-party wallets are not offered. For hygiene reasons, earrings cannot be returned unless damaged on arrival. Please share an unboxing photo within 48 hours of delivery with ${settings.supportEmail} for damaged-in-transit support.`,
          },
        ];

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-14 lg:py-20 animate-fade-in">
      <p className="text-[12px] tracking-[0.2em] uppercase text-[#A6823F] mb-2">JANORA Policies</p>
      <h1 className="font-display text-[38px] lg:text-[46px] font-medium text-[#34291F] mb-10">
        {title}
      </h1>
      <div className="space-y-8 border-t border-[#E6DDD0] pt-8">
        {sections.map((sec) => (
          <section key={sec.heading}>
            <h2 className="font-display text-[24px] font-medium text-[#34291F] mb-2">
              {sec.heading}
            </h2>
            <p className="text-[15px] leading-relaxed text-[#5A4B3E]">{sec.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
