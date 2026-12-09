import { defineConfig, type Plugin } from "vite";
import searchHandler from "./api/search";
import routeHandler from "./api/route";

type ApiRequest = {
  method?: string;
  query: Record<string, string | undefined>;
};

type ApiResponse = {
  status(code: number): ApiResponse;
  setHeader(name: string, value: string): void;
  json(body: unknown): void;
};

function localApi(): Plugin {
  return {
    name: "local-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const url = new URL(request.url ?? "/", "http://localhost");
        const handler =
          url.pathname === "/api/search"
            ? searchHandler
            : url.pathname === "/api/route"
              ? routeHandler
              : null;

        if (!handler) {
          next();
          return;
        }

        const query: Record<string, string> = {};
        url.searchParams.forEach((value, key) => {
          query[key] = value;
        });

        const apiResponse: ApiResponse = {
          status(code) {
            response.statusCode = code;
            return this;
          },
          setHeader(name, value) {
            response.setHeader(name, value);
          },
          json(body) {
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.end(JSON.stringify(body));
          },
        };

        try {
          await handler({ method: request.method, query } satisfies ApiRequest, apiResponse);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [localApi()],
});
