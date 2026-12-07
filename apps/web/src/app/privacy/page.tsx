import { LegalPageTemplate } from '@/components/layout/LegalPageTemplate';

export default function PrivacyPage() {
  return (
    <LegalPageTemplate
      title="Privacy Policy"
      lastUpdated="December 2026"
      sections={[
        {
          heading: 'Information We Collect',
          body: 'We collect only the information required to provide your learning account, process payments through Razorpay, track course progress, and issue verifiable certificates.',
        },
        {
          heading: 'Data Security',
          body: 'Authentication uses secure HTTP-only cookies and encrypted connections. Payment card or UPI credentials are handled directly by Razorpay and never stored on our servers.',
        },
        {
          heading: 'Your Rights',
          body: 'In accordance with applicable Indian data protection laws (including the DPDP Act 2023), you may request updates or deletion of your personal account data through Settings or support.',
        },
      ]}
    />
  );
}
