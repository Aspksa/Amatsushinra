import { openNetworkDatabase, readNetwork } from './network-db.js';

export function networkApi() {
  function attach(server) {
    const db = openNetworkDatabase(process.env.AMATSU_NETWORK_DB);
    server.httpServer?.once('close', () => db.close());

    server.middlewares.use('/api/network', (request, response, next) => {
      if (request.url.split('?')[0] !== '/') return next();
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.setHeader('Cache-Control', 'no-store');
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.statusCode = 405;
        response.setHeader('Allow', 'GET, HEAD');
        return response.end(JSON.stringify({ error: 'Method not allowed' }));
      }

      try {
        const network = JSON.stringify(readNetwork(db));
        response.setHeader('Content-Length', Buffer.byteLength(network));
        response.end(request.method === 'HEAD' ? undefined : network);
      } catch (error) {
        server.config.logger.error(`Could not read the network database: ${error.message}`);
        response.statusCode = 500;
        response.end(JSON.stringify({ error: 'Could not read the network database' }));
      }
    });
  }

  return { name: 'amatsushinra-network-api', configureServer: attach, configurePreviewServer: attach };
}
