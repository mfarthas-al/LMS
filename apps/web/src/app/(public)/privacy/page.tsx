import type { Metadata } from 'next';
import Link from 'next/link';
import { LEGAL_CONTACT, LegalPage } from '@/features/public/Legal';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What personal data the learning platform collects, why, who can see it and your rights.',
};

export default function Page() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="This policy explains what personal data we collect when you use this learning platform, why we need it, who can see it and the choices you have. We follow Sri Lanka’s Personal Data Protection Act, No. 9 of 2022."
    >
      <h2>Who we are</h2>
      <p>The platform is run by the institute named on this website. In this policy “we” means that institute. For any question about your data, contact {LEGAL_CONTACT}.</p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your name, email address, password (stored only in a scrambled, one-way form we can’t read), mobile number and gender.</li>
        <li><strong>Study details (students):</strong> your grade, A/L stream and medium, so we can show the right subjects.</li>
        <li><strong>Postal address:</strong> only if you ask for printed handouts, so they can be posted to you.</li>
        <li><strong>Payments:</strong> the photo or PDF of your bank slip, the reference number, amount and date you enter, and whether the payment was approved.</li>
        <li><strong>Learning activity:</strong> which lessons you open and how far you watch, so you can continue where you left off.</li>
        <li><strong>Security records:</strong> the devices you’re signed in on, IP addresses and a log of sign-ins and important actions, to keep accounts safe and investigate misuse.</li>
      </ul>

      <h2>Students under 18</h2>
      <p>Many of our students are under 18. If you are under 18, please create your account with a parent or guardian, who agrees to this policy and the terms of use for you. A parent or guardian can contact us at any time to see, correct or delete their child’s data.</p>

      <h2>Why we use it</h2>
      <ul>
        <li>To run your account and give you the lessons you’re entitled to.</li>
        <li>To check bank slips, unlock what you paid for and keep payment records.</li>
        <li>To post printed handouts you ask for.</li>
        <li>To show your name and mobile number as a faint watermark on paid lessons, which discourages sharing recordings.</li>
        <li>To keep the platform secure and prevent fraud.</li>
        <li>To meet accounting and legal duties.</li>
      </ul>
      <p>We don’t sell your data, and we don’t use advertising or tracking cookies.</p>

      <h2>Who can see it</h2>
      <ul>
        <li><strong>Your teachers</strong> see the name and email of students in their subjects, and the postal address for handouts they post.</li>
        <li><strong>Our admin team</strong> sees account details and payment slips to approve payments and help with your account.</li>
        <li><strong>Service providers</strong> that host the platform for us: web hosting (Vercel), the application server (Render), the database (Neon) and file storage. Lesson videos are played through YouTube. These providers may store data outside Sri Lanka, under their own security and privacy commitments.</li>
        <li><strong>Authorities</strong>, only when the law requires it.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>We keep your account while it is in use. Payment records are kept for as long as accounting and tax rules require. Security logs are kept for a limited time. When data is no longer needed we delete it or make it anonymous.</p>

      <h2>Cookies</h2>
      <p>We only use cookies that are needed to keep you signed in and to protect your account. There are no advertising or analytics cookies.</p>

      <h2>Keeping it safe</h2>
      <p>Connections are encrypted, passwords are never stored in readable form, slips are kept in private storage that only you and our admins can open, and staff can only see what their role needs. No system is perfectly secure, so please use a strong password and don’t share your account.</p>

      <h2>Your rights</h2>
      <p>You can ask to see the data we hold about you, correct it, have it deleted (unless we must keep it by law, for example payment records), or withdraw your consent. Contact {LEGAL_CONTACT}. You can also complain to the Data Protection Authority of Sri Lanka.</p>

      <h2>Changes</h2>
      <p>If we change this policy we’ll update the date above, and tell you on the platform when the change matters.</p>
      <p>
        See also our <Link href="/terms" className="font-semibold text-[var(--ocean)] underline underline-offset-4">terms of use</Link>.
      </p>
    </LegalPage>
  );
}
