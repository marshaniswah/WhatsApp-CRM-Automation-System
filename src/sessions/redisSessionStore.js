/**
 * Optional Redis adapter placeholder.
 * Keep disabled unless you install a Redis client and set SESSION_STORE=redis.
 */

class RedisSessionStore {
  constructor() {
    throw new Error('RedisSessionStore is not enabled yet. Install a Redis client and implement this adapter first.');
  }
}

module.exports = RedisSessionStore;
