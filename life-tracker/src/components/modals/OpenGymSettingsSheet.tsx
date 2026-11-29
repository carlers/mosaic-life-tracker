import { BottomSheet } from '../ui/BottomSheet';
/** Server-managed pilot; no credentials or configurable provider origins in browser. */
export default function OpenGymSettingsSheet({isOpen,onClose}:{isOpen:boolean;onClose:()=>void}) {
  return <BottomSheet isOpen={isOpen} onClose={onClose} title="OpenGym" height="auto" pullDownToDismiss>
    <div className="space-y-3 px-4 pb-10 pt-3 text-sm">
      <p className="text-secondary">Read-only private pilot</p>
      <p>Mosaic can display completed OpenGym workouts for the selected day.
        OpenGym remains the record of truth; no sessions are added to tasks or Diary.</p>
      <p className="text-secondary">Pilot linking and connection status are managed by
        the private service operator, not the Mosaic browser. No credentials are stored here.</p>
      <p className="text-secondary">Revoke access in OpenGym under Settings → Integrations → API tokens
        by revoking the Workouts: See token.</p>
      <button type="button" onClick={onClose} className="rounded-xl border border-border px-4 py-2">Close</button>
    </div>
  </BottomSheet>;
}
