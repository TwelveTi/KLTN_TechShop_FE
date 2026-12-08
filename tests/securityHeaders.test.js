// Test cấu hình bảo mật của bản build: CSP chèn vào index.html và header của Nginx.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildContentSecurityPolicy, contentSecurityPolicyPlugin } from '../config/csp.js'

const directives = (policy) =>
  Object.fromEntries(
    policy.split(';').map((part) => {
      const [name, ...values] = part.trim().split(/\s+/)
      return [name, values]
    }),
  )

describe('Content-Security-Policy', () => {
  const policy = directives(buildContentSecurityPolicy('https://api.techshop.example/api/v1'))

  it('chỉ cho chạy script của chính site, không inline, không eval', () => {
    expect(policy['script-src']).toEqual(["'self'"])
    expect(policy['default-src']).toEqual(["'self'"])
    expect(policy['object-src']).toEqual(["'none'"])
  })

  it('chỉ gọi API tới đúng origin của backend', () => {
    expect(policy['connect-src']).toContain('https://api.techshop.example')
    expect(policy['connect-src']).not.toContain('https:')
    expect(policy['connect-src']).not.toContain('*')
  })

  it('cho phép ảnh từ Cloudinary và avatar Google', () => {
    expect(policy['img-src']).toContain('https://res.cloudinary.com')
    expect(policy['img-src']).toContain('https://lh3.googleusercontent.com')
  })

  it('API cùng tên miền qua đường dẫn tương đối thì chỉ cần self', () => {
    const relative = directives(buildContentSecurityPolicy('/api/v1'))
    expect(relative['connect-src'][0]).toBe("'self'")
    expect(relative['connect-src']).not.toContain('')
    expect(relative['connect-src']).not.toContain('*')
  })

  it('thiếu VITE_API_BASE_URL thì báo lỗi lúc build thay vì ra CSP sai', () => {
    expect(() => buildContentSecurityPolicy(undefined)).toThrow()
  })

  it('plugin chỉ chạy lúc build và chèn thẻ meta CSP vào head', () => {
    const plugin = contentSecurityPolicyPlugin('http://localhost:3000/api/v1')
    expect(plugin.apply).toBe('build')

    const [tag] = plugin.transformIndexHtml()
    expect(tag.attrs['http-equiv']).toBe('Content-Security-Policy')
    expect(tag.attrs.content).toContain('connect-src')
  })
})

describe('header của Nginx', () => {
  const config = readFileSync('nginx/default.conf.template', 'utf8')
  const headers = Object.fromEntries(
    [...config.matchAll(/add_header\s+(\S+)\s+"([^"]*)"\s+always;/g)].map(([, key, value]) => [key, value]),
  )

  it('không location nào tự khai add_header, để header cấp server áp cho mọi đường dẫn', () => {
    const withoutComments = config.replace(/#.*$/gm, '')
    const locations = withoutComments.split(/\n\s*location\s/).slice(1)
    for (const block of locations) expect(block).not.toContain('add_header')
  })

  it('chặn nhúng trang vào iframe để chống clickjacking', () => {
    expect(headers['Content-Security-Policy']).toBe("frame-ancestors 'none'")
    expect(headers['X-Frame-Options']).toBe('DENY')
  })

  it('chặn đoán kiểu nội dung và hạn chế Referer', () => {
    expect(headers['X-Content-Type-Options']).toBe('nosniff')
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
  })
})
