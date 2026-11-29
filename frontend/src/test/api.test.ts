import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import { describe, expect, it, vi } from 'vitest'

import { api, setAuthToken, setUnauthorizedHandler } from '../services/api'

type Handler = { fulfilled: (c: InternalAxiosRequestConfig) => InternalAxiosRequestConfig; rejected: (e: unknown) => Promise<never> }
const requestHandler = () => (api.interceptors.request as unknown as { handlers: Handler[] }).handlers[0]
const responseHandler = () => (api.interceptors.response as unknown as { handlers: Handler[] }).handlers[0]

const error401 = (url: string, withToken: boolean) => {
  const config = { url, headers: new AxiosHeaders(withToken ? { Authorization: 'Bearer t' } : {}) } as InternalAxiosRequestConfig
  return new AxiosError('401', 'ERR', config, undefined, { status: 401, statusText: '', data: {}, headers: {}, config })
}

describe('API client', () => {
  it('adds the bearer token and UI language to requests', () => {
    setAuthToken('abc')
    const cfg = requestHandler().fulfilled({ headers: new AxiosHeaders() } as InternalAxiosRequestConfig)
    expect(cfg.headers.get('Authorization')).toBe('Bearer abc')
    expect(cfg.headers.get('Accept-Language')).toMatch(/en|ar/)
    setAuthToken(null)
    const anon = requestHandler().fulfilled({ headers: new AxiosHeaders() } as InternalAxiosRequestConfig)
    expect(anon.headers.get('Authorization')).toBeFalsy()
  })

  it('signs the user out when an authenticated request gets 401, but not for failed logins', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    await expect(responseHandler().rejected(error401('/favorites', true))).rejects.toBeInstanceOf(AxiosError)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    await expect(responseHandler().rejected(error401('/auth/login', true))).rejects.toBeInstanceOf(AxiosError)
    await expect(responseHandler().rejected(error401('/search', false))).rejects.toBeInstanceOf(AxiosError)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    setUnauthorizedHandler(null)
  })
})
