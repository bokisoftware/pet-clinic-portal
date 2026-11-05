export type Props = { siteKey: string; onToken: (token: string | null) => void };

export type RenderOptions = {
  sitekey: string;
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
};

export type Turnstile = {
  render(element: HTMLElement, options: RenderOptions): string;
  remove(id: string): void;
};

export type ScriptState = { loading: Promise<Turnstile> | null };
