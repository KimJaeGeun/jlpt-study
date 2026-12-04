declare module "cloudflare:workers" {
  interface D1Statement {
    bind(...values: (string | number)[]): D1Statement;
    first<Row>(): Promise<Row | null>;
    all<Row>(): Promise<{ results: Row[] }>;
    run(): Promise<{ meta: { changes: number } }>;
  }

  export const env: {
    PAGE_ORIGIN: string;
    DB: { prepare(query: string): D1Statement };
    SUGGESTION_IMAGES: {
      put(key: string, value: ArrayBuffer): Promise<unknown>;
      get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
      delete(key: string): Promise<void>;
    };
  };
}

declare module "cloudflare:node" {
  export function httpServerHandler(options: { port: number }): {
    fetch(request: Request): Promise<Response>;
  };
}
