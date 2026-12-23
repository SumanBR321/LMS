import { apiClient } from '@/lib/api-client';

export const CONTACT_TOPICS = {
  courses: 'Courses',
  payments: 'Payments and billing',
  certificates: 'Certificates',
  technical: 'Technical support',
};

export const sendContactMessage = (input: {
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  website: string;
}) =>
  apiClient<{ message: string }>('/contact', {
    method: 'POST',
    body: JSON.stringify(input),
    skipAuthRefresh: true,
  });
