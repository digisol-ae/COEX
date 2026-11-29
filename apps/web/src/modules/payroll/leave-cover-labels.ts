export function leaveCoverLabel(status: unknown): string {
  const labels: Record<string, string> = {
    pending: 'Awaiting cover acceptance',
    accepted: 'Cover accepted',
    declined: 'Cover declined — choose a replacement',
    unassigned: 'HR to arrange cover',
    not_required: 'Cover not recorded (legacy request)',
  };
  return labels[String(status)] ?? 'Cover not recorded (legacy request)';
}
