declare interface Fetcher {
  fetch(input: RequestInfo | URL | Request, init?: RequestInit): Promise<Response>;
}

// The hosting runtime supplies the concrete D1 interface.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare type D1Database = any;

declare module "cloudflare:workers" {
  export const env: { DB?: D1Database };
}
