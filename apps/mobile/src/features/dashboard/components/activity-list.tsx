import { IconTile, type IconName } from "@/components/icon";
import { useT, type MessageKey } from "@/lib/i18n";

import type { DemoEvent, DemoEventTone } from "../demo-data";
import { ListGroup, ListRow } from "@/components/list-group";

export const toneKey: Record<DemoEventTone, MessageKey> = {
  critical: "tone.critical",
  warning: "tone.warning",
  info: "tone.info",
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
  const t = useT();

  return (
    <ListGroup>
      {events.map((event, index) => (
        <ListRow
          key={event.id}
          first={index === 0}
          title={t.text(event.title)}
          subtitle={`${t(toneKey[event.tone])} · ${t.text(event.time)}`}
          accessibilityLabel={`${t(toneKey[event.tone])}: ${t.text(event.title)}. ${t.text(event.time)}. ${t("common.showDetails")}`}
          onPress={() => onSelect(event)}
          leading={<IconTile name={toneIcon[event.tone]} tone={event.tone} />}
        />
      ))}
    </ListGroup>
  );
}
