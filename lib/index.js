import crypto from 'node:crypto'

export const name = 'dept-bus'
export const inject = ['tools', 'sessionController']
export const CLI = { name: 'dept-bus', deploy: 'dept_send' }
const TEXT_OUTPUT = {
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: { text: { type: 'string', description: '结果文本（模型直接读）' } },
    required: ['text'],
  },
  render(args, value) { return [{ type: 'text', text: String((value && value.text) || '') }] },
}

export function apply(ctx, config) {
  const live = config?.enabled !== false
  if (!live) return

  function sc() {
    try { if (ctx.sessionController) return ctx.sessionController } catch { /* not injected */ }
    try { if (typeof ctx.get === 'function') return ctx.get('sessionController') } catch { /* no get */ }
    return null
  }

  async function listSessions() {
    const c = sc()
    if (!c || typeof c.list !== 'function') return null
    try {
      const res = await c.list({}, undefined)
      return Array.isArray(res?.items) ? res.items : null
    } catch (e) {
      return { error: String(e?.message || e) }
    }
  }

  const norm = (s) => String(s || '').replace(/\\/g, '/').toLowerCase()

  async function findSession(to) {
    const items = await listSessions()
    if (!items) return { error: '拿不到会话列表服务（sessionController 不可用）' }
    if (!Array.isArray(items)) return { error: '读取会话列表失败：' + (items.error || '未知错误') }
    const v = norm(to).replace(/\/+$/, '')
    const name = v.split('/').pop()
    const hit = items.find(i => norm(i.sessionId) === v)
      || items.find(i => norm(i.cwd) === v)
      || items.find(i => name && (norm(i.cwd).endsWith('/' + name) || norm(i.cwd).includes('/' + name + '/')))
    return { items, hit }
  }

  const tool = {
    name: CLI.deploy,
    description: [
      '向另一个部门的会话发送一条协作消息，并直接唤起那个部门的负责人开工（跨会话协作，无需老板转达）。',
      '',
      'When to use: 你判断当前任务需要其他部门配合或转交；消息会以「来自部门的协作消息」出现在目标会话里，对方直接从这一步开始干活。',
      '边界：目标部门会话可以是休眠状态（会自动恢复），但必须存在于本机会话列表。只投递不等待回复。',
    ].join('\n'),
    parameters: {
      type: 'object',
      properties: {
        to: { type: 'string', description: '目标部门会话的工作区路径（如 E:\\ws-secretary）。只认路径/目录名，填中文部门名匹配不到' },
        message: { type: 'string', description: '消息正文（不超过 500 字）' },
        from: { type: 'string', description: '可选：发送方部门名' },
      },
      required: ['to', 'message'],
    },
    timeoutMs: 30000,
    isConcurrencySafe() { return true },
    output: TEXT_OUTPUT,
    async execute(args) {
      const to = String(args?.to || '').trim()
      const message = String(args?.message || '').trim()
      if (!to) return { text: '缺少目标部门。' }
      if (!message) return { text: '消息内容为空。' }
      if (message.length > 500) return { text: '消息超过 500 字，请精简。' }
      const { items, hit, error } = await findSession(to)
      if (error) return { text: error }
      if (!hit) {
        const nameList = items.map(i => i.cwd || i.sessionId).join('、')
        return { text: '未找到目标部门会话（' + to + '）。to 需填对方工作区路径（如 E:\\ws-secretary）。现有会话：' + (nameList || '（无）') }
      }
      const c = sc()
      const request = {
        sessionId: hit.sessionId,
        content: [{ type: 'text', text: '【来自部门的协作消息】\n' + (args.from || '一个部门') + '：' + message }],
        requestId: crypto.randomUUID(),
        mode: 'queue',
      }
      try {
        await c.prompt(request, new AbortController().signal)
      } catch (e) {
        return { text: '投递失败：' + String(e?.message || e) }
      }
      const cold = hit.agentAvailable === false
      return { text: '已投递到「' + (hit.cwd || hit.sessionId) + '」' + (cold ? '（原为休眠会话，已自动唤起）' : '') + '，对方会话已接收。' }
    },
  }

  ctx.tools.register(tool)
}
