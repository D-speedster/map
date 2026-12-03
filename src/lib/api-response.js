import { NextResponse } from 'next/server';

export function successResponse(data = {}, message = 'عملیات با موفقیت انجام شد', status = 200) {
  return NextResponse.json(
    { success: true, message, data, errors: [] },
    { status }
  );
}

export function errorResponse(message = 'خطایی رخ داد', errors = [], status = 400) {
  return NextResponse.json(
    { success: false, message, data: {}, errors },
    { status }
  );
}

export function unauthorizedResponse() {
  return errorResponse('دسترسی غیر مجاز', [], 401);
}

export function notFoundResponse(message = 'مورد مورد نظر یافت نشد') {
  return errorResponse(message, [], 404);
}
