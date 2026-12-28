type EventCommand = "list" | "create" | "cancel" | "join" | "leave";
type EventData = {
  id: number;
  title: string;
  topic: string;
  when: string;
  venue: string;
  description: string;
  host: string;
  minutes: number;
  capacity: number;
  taken: number;
  position: number;
  hosting: boolean;
  cancelled: boolean;
  demo: boolean;
};
export declare function mountEvents(
  element: HTMLElement,
  send: (
    op: EventCommand,
    data?: Record<string, unknown>,
  ) => Promise<EventData[]>,
): () => void;
