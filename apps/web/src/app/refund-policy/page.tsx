import { LegalPageTemplate } from '@/components/layout/LegalPageTemplate';

export default function RefundPolicyPage() {
  return (
    <LegalPageTemplate
      title="Refund & Cancellation Policy"
      lastUpdated="December 2026"
      sections={[
        {
          heading: 'Eligibility',
          body: 'Refund requests may be submitted within 7 calendar days of purchase if less than 20% of the course content has been accessed and no completion certificate has been issued.',
        },
        {
          heading: 'Processing Timeline',
          body: 'Approved refunds are initiated to the original payment method via Razorpay and typically reflect within 5–7 working days depending on your bank or UPI provider.',
        },
        {
          heading: 'Access Upon Refund',
          body: 'Once a full refund is processed, enrollment access to the refunded course or bundle is revoked automatically.',
        },
      ]}
    />
  );
}
