// Sample evidence records copied from the Camera & Evidence design reference, matching
// the web demo data (apps/web/src/features/camera/demoData.ts). They are not photos or
// metadata from the ESP32-CAM or the API: the upload protocol, storage provider,
// retention and access rules are still TBD. Pictures are drawn, never real captures.
//
// Text fields hold message keys, translated where they are shown (`t.text`).

export type UploadStatus = "uploaded" | "pending" | "failed";

export type EvidenceTrigger = "movement" | "door" | "access" | "camera";

// Which illustration the sample frame draws.
export type SampleScene = "motion" | "door" | "access";

export type DemoEvidence = {
  id: string;
  title: string;
  summary: string;
  capturedAt: string;
  trigger: EvidenceTrigger;
  status: UploadStatus;
  device: string;
  scene: SampleScene;
  // `logEventId` is set only when the sample event log on Alerts holds that event.
  relatedEvent: { label: string; logEventId?: string } | null;
  storageKey: string | null;
};

export const uploadStatuses: UploadStatus[] = ["uploaded", "pending", "failed"];

export const triggers: EvidenceTrigger[] = ["movement", "door", "access", "camera"];

export const demoEvidence: DemoEvidence[] = [
  {
    id: "EV-0268",
    title: "alerts.sample.movement",
    summary: "camera.sample.motionDetected",
    capturedAt: "2026-10-15T08:42:12+07:00",
    trigger: "movement",
    status: "uploaded",
    device: "ESP32-CAM · CAM-01",
    scene: "motion",
    relatedEvent: { label: "alerts.sample.movement", logEventId: "sample-05" },
    storageKey: "smartsafe-01/…/EV-0268.jpg",
  },
  {
    id: "EV-0269",
    title: "alerts.sample.doorOpened",
    summary: "camera.sample.reedChanged",
    capturedAt: "2026-10-15T08:43:02+07:00",
    trigger: "door",
    status: "uploaded",
    device: "ESP32-CAM · CAM-01",
    scene: "door",
    relatedEvent: { label: "alerts.sample.doorOpened" },
    storageKey: "smartsafe-01/…/EV-0269.jpg",
  },
  {
    id: "EV-0270",
    title: "camera.sample.accessDenied",
    summary: "alerts.sample.rfidDenied",
    capturedAt: "2026-10-15T10:28:42+07:00",
    trigger: "access",
    status: "pending",
    device: "ESP32-CAM · CAM-01",
    scene: "access",
    relatedEvent: { label: "alerts.sample.rfidDenied", logEventId: "sample-08" },
    storageKey: null,
  },
  {
    id: "EV-0265",
    title: "alerts.sample.doorClosed",
    summary: "camera.sample.reedChanged",
    capturedAt: "2026-10-14T21:16:41+07:00",
    trigger: "door",
    status: "uploaded",
    device: "ESP32-CAM · CAM-01",
    scene: "door",
    relatedEvent: { label: "alerts.sample.doorClosed", logEventId: "sample-04" },
    storageKey: "smartsafe-01/…/EV-0265.jpg",
  },
  {
    id: "EV-0262",
    title: "camera.sample.movementNearSafe",
    summary: "camera.sample.motionWarning",
    capturedAt: "2026-10-14T20:05:14+07:00",
    trigger: "movement",
    status: "uploaded",
    device: "ESP32-CAM · CAM-01",
    scene: "motion",
    relatedEvent: { label: "camera.sample.motionWarning" },
    storageKey: "smartsafe-01/…/EV-0262.jpg",
  },
  {
    id: "EV-0257",
    title: "camera.sample.uploadInterrupted",
    summary: "camera.sample.uploadFailed",
    capturedAt: "2026-10-14T18:12:08+07:00",
    trigger: "camera",
    status: "failed",
    device: "ESP32-CAM · CAM-01",
    scene: "access",
    relatedEvent: null,
    storageKey: null,
  },
];
