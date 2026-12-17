/**
 * One playable audio clip for a ListeningSource (its part-level directions)
 * or a ListeningItem (the clip that carries that question). Always a
 * reference to the publisher's own hosted player — never a re-hosted file.
 *
 * - `kaltura`: ETS hosts the official TOEFL ITP sample audio on Kaltura; a
 *   client embeds `https://cdnapisec.kaltura.com/p/{partnerId}/sp/{partnerId}00/
 *   embedIframeJs/uiconf_id/{uiconfId}/partner_id/{partnerId}?iframeembed=true
 *   &entry_id={externalId}`.
 * - `youtube`: same semantics as ListeningSource.video_* for Cambridge.
 *
 * Kept next to the entities (not under interfaces/) for the same reason as
 * practice-json-types.ts: entities import it for column typing.
 */
export type ListeningAudioProvider = 'kaltura' | 'youtube';

export interface ListeningAudioClip {
  provider: ListeningAudioProvider;
  externalId: string;
  /** Kaltura only: player partner and ui-conf ids. */
  partnerId?: number;
  uiconfId?: number;
  startSeconds: number;
  endSeconds: number;
  /** Short human label, e.g. "Part B directions". */
  label?: string;
}
