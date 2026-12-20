import Link from "next/link";
import { Compass, Mail, MessageCircle, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0D5C58] text-white">
                <Compass className="h-4 w-4" />
              </div>
              <span className="font-serif-display text-xl font-bold text-slate-900">
                Lumina<span className="text-[#0D5C58]">Stay</span>
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-600 leading-relaxed">
              Full-stack Hotel &amp; Travel Booking Platform built with Next.js, TypeScript, Django REST Framework,
              and PostgreSQL—featuring interactive maps, multi-currency checkout, AI trip planning, and automated
              Email &amp; WhatsApp concierge updates.
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0D5C58]" /> Secure Payments
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1">
                <Mail className="h-3.5 w-3.5 text-[#0D5C58]" /> Automated Email
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1">
                <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> WhatsApp Updates
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link href="/" className="hover:text-[#0D5C58]">Hotel Discovery &amp; Map</Link></li>
              <li><Link href="/planner" className="hover:text-[#0D5C58]">AI Trip Planner</Link></li>
              <li><Link href="/account" className="hover:text-[#0D5C58]">Customer Account</Link></li>
              <li><Link href="/admin" className="hover:text-[#0D5C58]">Admin Dashboard</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Tech Stack</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>Next.js 15 &amp; TypeScript</li>
              <li>Django 5 &amp; REST Framework</li>
              <li>PostgreSQL 16 Database</li>
              <li>Leaflet Interactive Maps</li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-slate-100 pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} LuminaStay. Crafted for seamless global travel.</span>
          <span>Promo codes: <strong className="text-[#0D5C58]">WELCOME10</strong> · <strong className="text-[#0D5C58]">LUMINA15</strong> · <strong className="text-[#0D5C58]">SUMMER20</strong></span>
        </div>
      </div>
    </footer>
  );
}
