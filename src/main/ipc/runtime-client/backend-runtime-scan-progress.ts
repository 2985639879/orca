export function applyHostScanProgress(
  args: unknown[],
  note: (scanKey: string, active: boolean) => void
): void {
  const update = args[0]
  if (
    typeof update === 'object' &&
    update !== null &&
    'scanKey' in update &&
    typeof update.scanKey === 'string' &&
    'progress' in update
  ) {
    note(update.scanKey, update.progress !== null)
  }
}
