import './env.js';
import { collectPosts } from './jobs/collect-posts.js';
import { discoverGroups } from './jobs/discover-groups.js';

const command = process.argv[2];

async function main() {
  switch (command) {
    case 'discover-groups': {
      const stats = await discoverGroups();
      console.log('__STATS__' + JSON.stringify(stats));
      break;
    }
    case 'collect-posts': {
      const stats = await collectPosts();
      console.log('__STATS__' + JSON.stringify(stats));
      break;
    }
    default:
      console.log('Worker jobs: discover-groups | collect-posts');
      await new Promise(() => {}); // keep process alive in dev
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
