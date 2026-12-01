import { useRealtime } from "@/lib/realtime";
import { Badge } from "@kosmeo-ui/react";

/** Whether changes arrive as they happen; offline, the screens show what they last fetched. */
export const LiveIndicator = () =>
  useRealtime() === "live" ? (
    <Badge variant="success" subtle size="sm">
      Live
    </Badge>
  ) : (
    <Badge variant="light" subtle size="sm">
      Reconnecting
    </Badge>
  );
