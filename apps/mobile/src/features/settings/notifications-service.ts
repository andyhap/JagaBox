// Boundary between the Notifications page and the backend. The shape follows the
// implemented delivery-history route (docs/system-design/api-contracts.md, section 7.3),
// the same one the web Settings page reads. Master and Member may both call it, and it
// never carries the Bot Token, the chat ID, or message text.

import { apiRequest } from "@/lib/api/client";

export type DeliveryStatus = "pending" | "delivered" | "failed";

export type Delivery = {
  id: string;
  category: string;
  status: DeliveryStatus;
  errorCode: string | null;
  sentAt: string;
};

export type DeliverySummary = { sent: number; delivered: number; failed: number };

export type DeliveryPage = {
  summary: DeliverySummary;
  deliveries: Delivery[];
  nextCursor: string | null;
};

// The API accepts 1 to 50 rows per request.
export const PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 50;

type ApiDelivery = {
  id: string;
  category: string;
  status: DeliveryStatus;
  error_code: string | null;
  sent_at: string;
};

type ApiDeliveryPage = {
  summary: { since: string; sent: number; delivered: number; failed: number };
  deliveries: ApiDelivery[];
  next_cursor: string | null;
};

export async function fetchDeliveries({
  limit = PAGE_SIZE,
  cursor,
}: { limit?: number; cursor?: string } = {}): Promise<DeliveryPage> {
  const query = new URLSearchParams({ limit: String(limit) });
  if (cursor) query.set("cursor", cursor);

  const page = await apiRequest<ApiDeliveryPage>(
    "GET",
    `/settings/notifications/deliveries?${query}`,
  );
  return {
    summary: {
      sent: page.summary.sent,
      delivered: page.summary.delivered,
      failed: page.summary.failed,
    },
    deliveries: page.deliveries.map((delivery) => ({
      id: delivery.id,
      category: delivery.category,
      status: delivery.status,
      errorCode: delivery.error_code,
      sentAt: delivery.sent_at,
    })),
    nextCursor: page.next_cursor,
  };
}
