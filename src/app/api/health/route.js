import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    await prisma.customer.findFirst({ select: { id: true, accountType: true } });
    await prisma.serviceStatusToken.count();
    return NextResponse.json({ ready: true }, { headers });
  } catch {
    return NextResponse.json({ ready: false }, { status: 503, headers });
  }
}
