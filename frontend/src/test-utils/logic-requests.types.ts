export type RecordedRequest = {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
  authorization: string | null;
};

export type Reply = (request: RecordedRequest) => unknown;
