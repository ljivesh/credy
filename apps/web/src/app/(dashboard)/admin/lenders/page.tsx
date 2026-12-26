import type { Metadata } from 'next';
import { LenderManager } from '@/app/_components/lenders/lender-manager';

export const metadata: Metadata = { title: 'Lenders' };

export default function LendersPage() {
  return <LenderManager />;
}
