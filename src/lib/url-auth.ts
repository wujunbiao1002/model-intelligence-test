export interface HostLogin {
  token: string;
  userId?: number;
}

export class LoginRequiredError extends Error {
  constructor(message = '登录已失效，请重新登录 TokenHub') {
    super(message);
    this.name = 'LoginRequiredError';
  }
}

export function discardLegacyLogin(): void {
  const url = new URL(window.location.href);
  if (url.searchParams.has('token') || url.searchParams.has('user_id')) {
    url.searchParams.delete('token');
    url.searchParams.delete('user_id');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }
  try {
    sessionStorage.removeItem('model-intelligence-test-sso-credentials');
  } catch { /* 部分浏览器会限制会话存储。 */ }
}

export function readHostLogin(): HostLogin {
  let token: string | null;
  let raw: string | null;
  try {
    token = localStorage.getItem('auth_token');
    raw = localStorage.getItem('auth_user');
  } catch {
    throw new LoginRequiredError('无法读取站点存储，请在同源窗口打开并允许浏览器存储');
  }
  if (!token?.trim()) throw new LoginRequiredError('请先登录 TokenHub，再使用“我的测试”');

  // 主站可能只写入了 token，最终身份以用户资料接口为准。
  let userId: number | undefined;
  try {
    const id = JSON.parse(raw || 'null')?.id;
    if (id != null) userId = Number(id);
  } catch { /* 缺少可用的用户缓存时仍可验证 token。 */ }
  return { token, userId };
}

export function matchesHost(login: HostLogin): boolean {
  try {
    const current = readHostLogin();
    return current.token === login.token && (current.userId === undefined || current.userId === login.userId);
  } catch {
    return false;
  }
}
