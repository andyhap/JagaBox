import { IconTile, type IconName } from "@/components/icon";

import type { DemoEvent, DemoEventTone } from "../demo-data";
import { ListGroup, ListRow } from "@/components/list-group";

export const toneLabel: Record<DemoEventTone, string> = {
  critical: "Critical",
  warning: "Warning",
  info: "Info",
};

const toneIcon: Record<DemoEventTone, IconName> = {
  critical: "critical",
  warning: "warning",
  info: "info",
};

export function ActivityList({
  events,
  onSelect,
}: {
  events: DemoEvent[];
  onSelect: (event: DemoEvent) => void;
}) {
  return (
    <ListGroup>
      {events.map((event, index) => (
        <ListRow
          key={event.id}
          first={index === 0}
          title={event.title}
          subtitle={`${toneLabel[event.tone]} · ${event.time}`}
          accessibilityLabel={`${toneLabel[event.tone]}: ${event.title}. ${event.time}. Show details`}
          onPress={() => onSelect(event)}
          leading={<IconTile name={toneIcon[event.tone]} tone={event.tone} />}
        />
      ))}
    </ListGroup>
  );
}
