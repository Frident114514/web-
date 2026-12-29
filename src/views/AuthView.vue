<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { KeyRound, LogIn, UserPlus } from 'lucide-vue-next'
import { useCommunity } from '../stores/community'
import {
  selectPlatform,
  loginAccount,
  registerAccount,
  replaceRecoveryCode,
  resetPassword,
} from '../services/community'
import { explain } from '../services/api'
const route = useRoute(),
  router = useRouter(),
  feed = useCommunity()
type Mode = 'login' | 'register' | 'forgot' | 'recovery'
const modeFor = (requested: unknown): Mode =>
  requested === 'register' || requested === 'forgot' || requested === 'recovery' ? requested : 'login'
const mode = ref<Mode>(modeFor(route.query.mode))
watch(
  () => route.query.mode,
  (value) => {
    mode.value = modeFor(value)
  },
)
const username = ref(''),
  password = ref(''),
  confirm = ref(''),
  code = ref(''),
  busy = ref(false),
  error = ref(''),
  notice = ref(''),
  recoveryCode = ref(''),
  copied = ref(false)
const redirect = computed(() => {
  const value = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  return /^\/(?![/\\])/.test(value) && router.resolve(value).name !== 'auth' ? value : '/me'
})
const hosted =
  location.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
const platformUrl = computed(
  () =>
    '/signin-with-chatgpt?return_to=' +
    encodeURIComponent(
      '/#' +
        router.resolve({ name: 'auth', query: { mode: 'platform', redirect: redirect.value } }).fullPath,
    ),
)
onMounted(async () => {
  if (!hosted || route.query.mode !== 'platform') return
  busy.value = true
  try {
    await selectPlatform()
    await finish()
  } catch (e) {
    error.value = explain(e)
  } finally {
    busy.value = false
  }
})
function switchMode(next: Mode) {
  mode.value = next
  error.value = ''
  notice.value = ''
  recoveryCode.value = ''
  copied.value = false
  password.value = ''
  confirm.value = ''
  code.value = ''
  router.replace({ query: { ...route.query, mode: next } })
}
async function finish() {
  const viewer = await feed.identify()
  if (!viewer.signedIn) throw new Error('登录状态未保存，请允许本站使用 Cookie 后再试。')
  feed.invalidate()
  await router.replace(redirect.value)
}
async function login() {
  if (busy.value) return
  error.value = ''
  const name = username.value.trim()
  if (!name || !password.value) {
    error.value = '请填写用户名和密码。'
    return
  }
  busy.value = true
  try {
    await loginAccount(name, password.value)
    await finish()
  } catch (e) {
    error.value = explain(e)
  } finally {
    busy.value = false
  }
}
async function register() {
  if (busy.value) return
  error.value = ''
  const name = username.value.trim()
  if (!name || !password.value) {
    error.value = '请填写用户名和密码。'
    return
  }
  if (password.value !== confirm.value) {
    error.value = '两次输入的密码不一致。'
    return
  }
  busy.value = true
  try {
    recoveryCode.value = (await registerAccount(name, password.value)).recoveryCode
    password.value = ''
    confirm.value = ''
  } catch (e) {
    error.value = explain(e)
  } finally {
    busy.value = false
  }
}
async function reset() {
  if (busy.value) return
  error.value = ''
  const name = username.value.trim()
  if (!name || !/^[a-f0-9]{48}$/i.test(code.value.trim())) {
    error.value = '请填写用户名和完整恢复码。'
    return
  }
  if (password.value !== confirm.value) {
    error.value = '两次输入的密码不一致。'
    return
  }
  busy.value = true
  try {
    recoveryCode.value = (await resetPassword(name, code.value.trim(), password.value)).recoveryCode
    password.value = ''
    confirm.value = ''
    code.value = ''
  } catch (e) {
    error.value = explain(e)
  } finally {
    busy.value = false
  }
}
async function rotate() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    recoveryCode.value = (await replaceRecoveryCode(password.value)).recoveryCode
    password.value = ''
  } catch (e) {
    error.value = explain(e)
  } finally {
    busy.value = false
  }
}
async function copyCode() {
  error.value = ''
  try {
    await navigator.clipboard.writeText(recoveryCode.value)
    copied.value = true
  } catch {
    error.value = '请选中恢复码并手动复制。'
  }
}
async function proceed() {
  if (mode.value === 'forgot') {
    switchMode('login')
    notice.value = '密码已重置，请用新密码登录。'
    return
  }
  busy.value = true
  error.value = ''
  try {
    notice.value = ''
    await finish()
  } catch (e) {
    error.value = explain(e)
  } finally {
    busy.value = false
  }
}
function downloadCode() {
  const span = document.createElement('a')
  const payload = new Blob(
    ['拾光漫游 · 账号恢复码\n' + recoveryCode.value + '\n请单独保管，不要发送给他人。'],
    { type: 'text/plain;charset=utf-8' },
  )
  span.href = URL.createObjectURL(payload)
  span.download = '拾光漫游-恢复码.txt'
  span.click()
  setTimeout(() => URL.revokeObjectURL(span.href), 1000)
}
</script>

<template>
  <section class="community auth-page">
    <header class="community-head">
      <h1 class="brush">
        账号<span class="ink-seal">{{
          recoveryCode
            ? '保存'
            : { login: '登录', register: '注册', forgot: '找回', recovery: '更新' }[mode]
        }}</span>
      </h1>
      <RouterLink class="link" to="/explore">先逛逛校园墙</RouterLink>
    </header>
    <div class="paper auth-card">
      <div v-if="recoveryCode" class="auth-recovery">
        <h2>保存恢复码</h2>
        <p class="muted">忘记密码时需要这串恢复码。离开后无法再次查看，请保存在安全的地方。</p>
        <label
          >恢复码<input
            :value="recoveryCode"
            readonly
            @focus="($event.target as HTMLInputElement).select()"
        /></label>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <div class="auth-links">
          <button class="link" @click="downloadCode">下载恢复码</button>
          <button class="secondary" @click="copyCode">{{ copied ? '已复制' : '复制恢复码' }}</button>
          <button class="primary" :disabled="busy" @click="proceed">
            {{ mode === 'forgot' ? '已保存，去登录' : '已保存，继续' }}
          </button>
        </div>
      </div>
      <form v-else-if="mode === 'login'" @submit.prevent="login">
        <h2>用拾光账号登录</h2>
        <p class="muted">第一次来？点「注册」创建账号，无需 ChatGPT 账号。</p>
        <label
          >用户名<input
            v-model="username"
            autocomplete="username"
            maxlength="20"
            placeholder="3–20 位字母、数字、下划线或中文"
        /></label>
        <label
          >密码<input
            v-model="password"
            type="password"
            autocomplete="current-password"
            maxlength="64"
            placeholder="输入密码"
        /></label>
        <p v-if="notice" class="auth-notice" role="status">{{ notice }}</p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="primary" type="submit" :disabled="busy"><LogIn />登录</button>
        <div class="auth-links">
          <button type="button" class="secondary" :disabled="busy" @click="switchMode('register')">
            <UserPlus />注册
          </button>
          <button type="button" class="link" :disabled="busy" @click="switchMode('forgot')">
            <KeyRound />忘记密码
          </button>
        </div>
        <a v-if="hosted && !busy" :href="platformUrl" class="legacy link" target="_top"
          >用 ChatGPT 登录，查看原账号的帖子</a
        >
      </form>

      <form v-else-if="mode === 'register'" @submit.prevent="register">
        <h2>注册新账号</h2>
        <p class="muted">用户名 3–20 位，支持中英文、数字或下划线。密码 8–64 位，需含字母和数字。</p>
        <label
          >用户名<input
            v-model="username"
            autocomplete="username"
            maxlength="20"
            placeholder="例如：wander_2026"
        /></label>
        <label
          >密码<input
            v-model="password"
            type="password"
            autocomplete="new-password"
            maxlength="64"
            placeholder="至少 8 位，含字母和数字"
        /></label>
        <label
          >确认密码<input
            v-model="confirm"
            type="password"
            autocomplete="new-password"
            maxlength="64"
            placeholder="再输入一次密码"
        /></label>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <p class="muted account-tip">请用独立密码。本站用 Cookie 保持登录，请妥善保存恢复码。</p>
        <button class="primary" type="submit" :disabled="busy">
          <UserPlus />{{ busy ? '注册中…' : '注册' }}
        </button>
        <button type="button" class="link" :disabled="busy" @click="switchMode('login')">
          返回登录
        </button>
      </form>

      <form v-else-if="mode === 'recovery'" @submit.prevent="rotate">
        <h2>更新恢复码</h2>
        <p class="muted">验证当前密码后生成新的恢复码，旧恢复码随即失效。</p>
        <label
          >当前密码<input
            v-model="password"
            type="password"
            autocomplete="current-password"
            maxlength="64"
            required
        /></label>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="primary" type="submit" :disabled="busy">生成新恢复码</button>
        <RouterLink class="link" to="/me">返回我的</RouterLink>
      </form>

      <form v-else @submit.prevent="reset">
        <h2>找回密码</h2>
        <p class="muted">填写用户名及此前保存的恢复码，设置新密码。重置成功后会生成新的恢复码。</p>
        <label>用户名<input v-model="username" autocomplete="username" maxlength="20" required /></label>
        <label
          >恢复码<input v-model="code" maxlength="48" type="password" autocomplete="off" required
        /></label>
        <label
          >新密码<input
            v-model="password"
            type="password"
            autocomplete="new-password"
            maxlength="64"
            placeholder="至少 8 位，含字母和数字"
        /></label>
        <label
          >确认新密码<input
            v-model="confirm"
            type="password"
            autocomplete="new-password"
            maxlength="64"
            placeholder="再输入一次新密码"
        /></label>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="primary" type="submit" :disabled="busy"><KeyRound />重置密码</button>
        <button type="button" class="link" :disabled="busy" @click="switchMode('login')">
          返回登录
        </button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.legacy {
  justify-self: center;
  font-size: 0.9rem;
}
.account-tip {
  font-size: 0.9rem;
  line-height: 1.6;
}
.auth-card {
  min-width: 0;
}
.auth-card form,
.auth-card label,
.auth-recovery,
.auth-card input {
  min-width: 0;
}
.auth-card .auth-links {
  justify-content: space-between;
}
@media (max-width: 520px) {
  .auth-page .community-head {
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .auth-card .auth-links {
    gap: 10px;
  }
}

.auth-page {
  max-width: 720px;
  margin: 0 auto;
  padding: 40px 20px 80px;
}
.auth-card {
  margin-top: 22px;
  padding: 30px clamp(20px, 4vw, 44px);
  display: grid;
  gap: 10px;
}
.auth-card h2 {
  margin: 0 0 4px;
  font-size: 22px;
  color: var(--ink);
}
.auth-card form,
.auth-recovery {
  display: grid;
  gap: 14px;
}
.auth-card label {
  display: grid;
  gap: 6px;
  font-size: 14px;
  color: var(--muted);
}
.auth-card input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fffdf8;
  font: inherit;
  color: var(--ink);
}
.auth-card input:focus-visible {
  outline: 2px solid var(--green);
  outline-offset: 1px;
}
.auth-card .primary,
.auth-card .secondary {
  justify-content: center;
}
.auth-links {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
  padding-top: 6px;
  border-top: 1px dashed var(--line);
}
.auth-notice {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f0f7f2;
  color: var(--green);
  font-size: 14px;
}
</style>
