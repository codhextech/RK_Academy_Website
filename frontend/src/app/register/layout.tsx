import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Student Registration',
  alternates: { canonical: '/register' },
};

export default function RegistrationLayout({ children }: { children: ReactNode }) {
  return children;
}
