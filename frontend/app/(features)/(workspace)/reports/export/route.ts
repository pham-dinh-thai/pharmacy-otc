import { type NextRequest, NextResponse } from 'next/server';
import { authFetch } from '@/lib/auth';

const EXPORT_PATHS: Record<string, string> = {
  inventory: '/reports/inventory/export',
};

export async function GET(request: NextRequest): Promise<Response> {
  const searchParams = request.nextUrl.searchParams;
  const type = searchParams.get('type') ?? '';
  let path = EXPORT_PATHS[type];

  if (type === 'sales') {
    const params = new URLSearchParams();
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const groupBy = searchParams.get('groupBy');

    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (groupBy === 'month' || groupBy === 'day') params.set('groupBy', groupBy);

    path = `/reports/sales/export?${params.toString()}`;
  }

  if (type === 'expiry') {
    const days = Number(searchParams.get('days'));
    path = `/reports/expiry/export${
      Number.isSafeInteger(days) && days > 0 ? `?days=${days}` : ''
    }`;
  }

  if (!path) {
    return new Response('Unknown report export type', { status: 400 });
  }

  let response: Response;
  try {
    response = await authFetch(path);
  } catch {
    return new Response('Cannot reach report service', { status: 502 });
  }

  if (response.status === 401) {
    return NextResponse.redirect(
      new URL('/login?next=%2Freports', request.url),
    );
  }

  if (!response.ok) {
    return new Response('Cannot export report', { status: response.status });
  }

  const headers = new Headers();
  const contentType = response.headers.get('content-type');
  const contentDisposition = response.headers.get('content-disposition');

  if (contentType) headers.set('Content-Type', contentType);
  if (contentDisposition) {
    headers.set('Content-Disposition', contentDisposition);
  }
  headers.set('Cache-Control', 'no-store');

  return new Response(await response.arrayBuffer(), { status: 200, headers });
}
