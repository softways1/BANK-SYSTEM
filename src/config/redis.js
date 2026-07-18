module.exports = (async () => {
  const { Redis } = await import('@upstash/redis')
  const redis = new Redis({
    url: process.env.REDIS_URL,
    token: process.env.REDIS_TOKEN,
  })
  return redis
})()
