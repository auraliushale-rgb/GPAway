// 旧路径依赖已下线的数据库函数。所有删号申请统一由现有同源接口处理。
Deno.serve(function retiredDeletionEndpoint() {
  return new Response(null, { status: 410, headers: { 'Cache-Control': 'no-store' } })
})
