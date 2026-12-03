/**
 * Entry point of the production API function (bundled by scripts/build-vercel-output.mjs).
 * Vercel calls the default export with Node's (req, res).
 */
import { apiEnvFrom, handleNodeRequest } from './apiHandlers';

type NodeArgs = Parameters<typeof handleNodeRequest>;

declare const process: { env: Record<string, string | undefined> };

export default async function handler(req: NodeArgs[0], res: NodeArgs[1]): Promise<void> {
  try {
    const handled = await handleNodeRequest(req, res, apiEnvFrom(process.env));
    if (!handled) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ detail: 'Not an API route' }));
    }
  } catch (error) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ detail: error instanceof Error ? error.message : 'Internal error' }));
  }
}
