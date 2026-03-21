import type { FastifyInstance } from 'fastify';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export async function adminWorkerRoutes(app: FastifyInstance) {
  app.post('/run-once', async (request, reply) => {
    const root = join(__dirname, '..', '..', '..', '..', '..');
    const workerDir = join(root, 'apps', 'worker');
    const workerPath = join(workerDir, 'src', 'index.ts');

    return new Promise((resolve, reject) => {
      const proc = spawn('npx', ['tsx', workerPath, 'collect-posts'], {
        cwd: workerDir,
        env: { ...process.env },
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';

      proc.stdout?.on('data', (chunk) => {
        stdout += chunk.toString();
      });
      proc.stderr?.on('data', (chunk) => {
        stderr += chunk.toString();
      });

      proc.on('close', (code) => {
        const statsMatch = stdout.match(/__STATS__(\{[\s\S]*\})/);
        let stats: Record<string, unknown> | null = null;
        if (statsMatch) {
          try {
            stats = JSON.parse(statsMatch[1]) as Record<string, unknown>;
          } catch {
            stats = null;
          }
        }

        if (code !== 0) {
          return resolve(
            reply.status(500).send({
              error: 'Worker failed',
              exitCode: code,
              stderr: stderr.slice(-500),
              stats,
            })
          );
        }

        resolve(
          reply.send({
            success: true,
            groups: stats?.groups ?? 0,
            groupsActive: stats?.groupsActive ?? 0,
            posts: stats?.postsFetched ?? 0,
            postsAfterGeo: stats?.postsAfterGeo ?? 0,
            postsAfterRelevance: stats?.postsAfterRelevance ?? 0,
            intentDemand: stats?.intentDemand ?? 0,
            intentOffer: stats?.intentOffer ?? 0,
            intentNeutral: stats?.intentNeutral ?? 0,
            saved: stats?.leadsSaved ?? 0,
            candidatesProcessed: stats?.candidatesProcessed ?? 0,
            vkTokenSet: stats?.vkTokenSet ?? false,
          })
        );
      });

      proc.on('error', (err) => {
        reject(reply.status(500).send({ error: 'Failed to spawn worker', message: String(err) }));
      });
    });
  });
}
