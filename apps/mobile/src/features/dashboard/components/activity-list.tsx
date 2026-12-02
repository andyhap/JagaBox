import { IconTile, type IconName } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { formatWibDateTime } from "@/lib/dates";
import { useT } from "@/lib/i18n";
import { eventTime, eventTitle, severityKey, type DeviceEventItem, type EventSeverity } from "@/lib/smartsafe";

export const severityIcon: Record<EventSeverity, IconName> = {
  critical: "critical",
  warning: "warning",
  info: "info",
};

export function ActivityList({
  events,
  onSelect,
}: {
  events: DeviceEventItem[];
  onSelect: (event: DeviceEventItem) => void;
}) {
  const t = useT();

  return (
    <ListGroup>
      {events.map((event, index) => {
        const title = eventTitle(event.code, t);
        const time = formatWibDateTime(t, eventTime(event));
        return (
          <ListRow
            key={event.id}
            first={index === 0}
            title={title}
            subtitle={`${t(severityKey[event.severity])} · ${time}`}
            accessibilityLabel={`${t(severityKey[event.severity])}: ${title}. ${time}. ${t("common.showDetails")}`}
            onPress={() => onSelect(event)}
            leading={<IconTile name={severityIcon[event.severity]} tone={event.severity} />}
          />
        );
      })}
    </ListGroup>
  );
}
