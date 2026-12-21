import { NextResponse } from 'next/server';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { buildReport, isReportDate } from '@/lib/reports';
import { reportToPdf, reportToXlsx } from '@/lib/report-files';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const url = new URL(request.url);
    const today = isoDay(new Date());
    const defaultFrom = isoDay(new Date(Date.now() - 29 * 86400000));
    let from = url.searchParams.get('from') || defaultFrom;
    let to = url.searchParams.get('to') || today;
    if (!isReportDate(from) || !isReportDate(to)) return jsonError('Choose a valid start date and end date.');
    if (from > to) [from, to] = [to, from];
    const span = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
    if (span > 3660) return jsonError('Choose a period of 10 years or less.');

    const format = (url.searchParams.get('format') || 'json').toLowerCase();
    const report = buildReport(from, to);
    if (format === 'json') return NextResponse.json({ report });

    const filename = `omniseller-report-${from}-to-${to}`;
    if (format === 'xlsx' || format === 'excel') {
      const file = reportToXlsx(report);
      return new NextResponse(new Uint8Array(file), {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${filename}.xlsx"`,
          'Cache-Control': 'no-store',
        },
      });
    }
    if (format === 'pdf') {
      const file = await reportToPdf(report);
      return new NextResponse(new Uint8Array(file), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}.pdf"`,
          'Cache-Control': 'no-store',
        },
      });
    }
    return jsonError('Choose PDF or Excel for the download.');
  } catch (error) {
    console.error('report error', error);
    return jsonError('We could not build that report. Please try again.', 500);
  }
}
