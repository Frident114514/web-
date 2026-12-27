import { defineConfig } from '@playwright/test'
import base from './playwright.config'
if (!process.env.WALK_URL) throw new Error('请先设置 WALK_URL，仅运行游客测试。')
export default defineConfig(base, {
  grep: /流程 A|流程 B|响应式 390|单站得到第一枚|线上游客/,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  use: { ...base.use, actionTimeout: 25_000, navigationTimeout: 45_000 },
  outputDir: 'test-results/visitors',
})
