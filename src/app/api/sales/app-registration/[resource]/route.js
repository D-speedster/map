import { requireSalesAccess } from '@/lib/sales-auth';
import { successResponse, errorResponse } from '@/lib/api-response';
import { readRegistration, RegistrationError } from '@/lib/app-registration';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const auth = await requireSalesAccess('read');
  if (auth.error) return auth.error;
  try {
    const result = await readRegistration(params.resource, new URL(request.url).searchParams);
    const response = successResponse(result);
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    if (error instanceof RegistrationError) return errorResponse(error.message, [], error.status);
    return errorResponse('اتصال به سرویس مپ انجام نشد.', [], 502);
  }
}
