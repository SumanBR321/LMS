import { LegalPageTemplate } from '@/components/layout/LegalPageTemplate';

export default function TermsPage() {
  return (
    <LegalPageTemplate
      title="Terms of Service"
      lastUpdated="December 2026"
      sections={[
        {
          heading: 'Acceptance of Terms',
          body: 'By creating an account or purchasing a course or bundle on the JASKRON Learning Platform operated by JASKRON Technologies Pvt Ltd, you agree to these Terms of Service.',
        },
        {
          heading: 'Account & License',
          body: 'Enrollments grant a personal, non-transferable license to access purchased video lessons, study materials, assessments, and certificates. Account sharing or redistribution of course materials is prohibited.',
        },
        {
          heading: 'Payments & Enrollment',
          body: 'All prices are listed in Indian Rupees (INR). Course access is activated automatically once payment confirmation is verified via our payment processor webhook.',
        },
      ]}
    />
  );
}
