import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

const changePassword = vi.hoisted(() => vi.fn())
vi.mock('@/lib/api', () => ({ authApi: { changePassword } }))

import { PasswordChangeCard } from './PasswordChangeCard'

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('PasswordChangeCard', () => {
  beforeEach(() => changePassword.mockReset())

  it('入力に不足があれば、サーバーへ送らずに理由を見せる', () => {
    render(<PasswordChangeCard hasPassword onChanged={() => {}} />)
    const submit = screen.getByRole('button', { name: 'パスワード変更' })
    fireEvent.click(submit)
    expect(screen.getByRole('alert')).toHaveTextContent('現在のパスワードを入力')
    type(/現在のパスワード/, 'old-pass')
    type(/新しいパスワード/, 'short')
    fireEvent.click(submit)
    expect(screen.getByRole('alert')).toHaveTextContent('8文字以上')
    type(/新しいパスワード/, 'new-password')
    type(/確認用/, 'different-one')
    fireEvent.click(submit)
    expect(screen.getByRole('alert')).toHaveTextContent('一致しません')
    expect(changePassword).not.toHaveBeenCalled()
  })

  it('変更できたときだけ成功と表示し、断られたら理由を見せる', async () => {
    render(<PasswordChangeCard hasPassword onChanged={() => {}} />)
    type(/現在のパスワード/, 'wrong')
    type(/新しいパスワード/, 'new-password')
    type(/確認用/, 'new-password')
    changePassword.mockRejectedValueOnce(new Error('現在のパスワードが違います')).mockResolvedValue({ success: true })
    fireEvent.click(screen.getByRole('button', { name: 'パスワード変更' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('現在のパスワードが違います')

    type(/現在のパスワード/, 'old-pass')
    fireEvent.click(screen.getByRole('button', { name: 'パスワード変更' }))
    expect(await screen.findByRole('status')).toHaveTextContent('パスワードを変更しました')
    expect(changePassword).toHaveBeenLastCalledWith({ currentPassword: 'old-pass', newPassword: 'new-password' })
  })

  it('パスワード未設定の人には、現在のパスワードを聞かない', async () => {
    changePassword.mockResolvedValue({ success: true })
    const onChanged = vi.fn()
    render(<PasswordChangeCard hasPassword={false} onChanged={onChanged} />)
    expect(screen.queryByLabelText(/現在のパスワード/)).toBeNull()
    type(/新しいパスワード/, 'new-password')
    type(/確認用/, 'new-password')
    fireEvent.click(screen.getByRole('button', { name: 'パスワードを設定' }))
    await screen.findByRole('status')
    expect(changePassword).toHaveBeenCalledWith({ newPassword: 'new-password' })
    expect(onChanged).toHaveBeenCalled()
  })
})
