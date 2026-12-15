import type { Metadata } from 'next';
import Link from 'next/link';
import { LEGAL_CONTACT, LegalPage } from '@/features/public/Legal';

export const metadata: Metadata = {
  title: 'Terms of use',
  description: 'The rules for using the learning platform: accounts, payments, lessons and teachers.',
};

export default function Page() {
  return (
    <LegalPage
      title="Terms of use"
      intro="These terms are the agreement between you and the institute that runs this learning platform. By creating an account you accept them. If you are under 18, a parent or guardian must agree to them for you."
    >
      <h2>Your account</h2>
      <ul>
        <li>Give true details when you sign up and keep them up to date.</li>
        <li>An account is for one person. Keep your password private; you are responsible for what happens in your account.</li>
        <li>Tell us straight away if you think someone else has used your account.</li>
      </ul>

      <h2>Buying lessons</h2>
      <ul>
        <li>Prices are in Sri Lankan rupees and shown before you pay. You can buy one unit at a time, or all units together where a subject offers that.</li>
        <li>You pay by bank deposit or transfer and upload your slip. Units unlock once our team has checked the slip, usually within a day.</li>
        <li>A slip can be rejected if it doesn’t match the price, can’t be read or has been used before. You’ll see the reason and can upload a new one.</li>
        <li>If you paid for the wrong unit, paid twice or a subject is withdrawn, contact {LEGAL_CONTACT} and we’ll put it right.</li>
        <li>Access to a subject you bought lasts as long as the subject is offered on the platform.</li>
      </ul>

      <h2>Using the lessons</h2>
      <ul>
        <li>Lessons and materials are for your own study only.</li>
        <li>Don’t record, copy, download, share, sell or publish lessons, handouts or video links, and don’t let others use your account to watch them.</li>
        <li>Paid lessons carry your name and mobile number as a watermark. We may suspend accounts that share content.</li>
      </ul>

      <h2>Teachers</h2>
      <ul>
        <li>Teacher accounts are checked by our team before they can publish.</li>
        <li>Teachers must own, or have permission to use, everything they upload, and keep it accurate and suitable for students.</li>
        <li>Teachers keep the rights to their content and allow us to show it to the students who have access. Earnings are paid as agreed with the institute.</li>
        <li>We may unpublish content that breaks these terms or the law.</li>
      </ul>

      <h2>Behaviour</h2>
      <p>Don’t misuse the platform: no attempts to get into other accounts or parts of the system, no harmful files, no harassment and nothing illegal. We may suspend or close accounts that do.</p>

      <h2>Availability</h2>
      <p>We work to keep the platform running, but it may sometimes be unavailable for maintenance or reasons outside our control. Lessons are teaching aids; exam results depend on many things, so we can’t promise a particular result.</p>

      <h2>Liability</h2>
      <p>As far as the law allows, we aren’t responsible for indirect losses from using the platform. Nothing in these terms limits rights you have under Sri Lankan consumer law.</p>

      <h2>Closing your account</h2>
      <p>You can ask us to close your account at any time. We may close accounts that break these terms. Our <Link href="/privacy" className="font-semibold text-[var(--ocean)] underline underline-offset-4">privacy policy</Link> explains what happens to your data.</p>

      <h2>Changes and law</h2>
      <p>We may update these terms; the date above shows the latest version, and we’ll tell you on the platform about important changes. These terms are governed by the laws of Sri Lanka.</p>
    </LegalPage>
  );
}
