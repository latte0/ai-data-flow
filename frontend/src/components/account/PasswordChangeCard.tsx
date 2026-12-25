'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authApi } from '@/lib/api'

// サーバーの登録時と同じ下限
const MIN_PASSWORD_LENGTH = 8

/** 自分のパスワードの変更（未設定の人は新規設定。その場合は現在のパスワードを聞かない）。 */
export function PasswordChangeCard({
  hasPassword,
  onChanged,
}: {
  hasPassword: boolean
  onChanged: () => void
}) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (hasPassword && !currentPassword) {
      setResult({ type: 'error', text: '現在のパスワードを入力してください' })
      return
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setResult({ type: 'error', text: `新しいパスワードは${MIN_PASSWORD_LENGTH}文字以上で入力してください` })
      return
    }
    if (newPassword !== confirmPassword) {
      setResult({ type: 'error', text: '新しいパスワードと確認用が一致しません' })
      return
    }
    setSaving(true)
    setResult(null)
    try {
      await authApi.changePassword({
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setResult({ type: 'success', text: hasPassword ? 'パスワードを変更しました' : 'パスワードを設定しました' })
      onChanged()
    } catch (err) {
      setResult({ type: 'error', text: err instanceof Error ? err.message : '変更に失敗しました' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="bg-white border-gray-200 mt-6">
      <CardHeader>
        <CardTitle className="text-gray-900">{hasPassword ? 'パスワード変更' : 'パスワードを設定'}</CardTitle>
        <CardDescription className="text-gray-500">
          {hasPassword
            ? '現在のパスワードを確認してから、新しいパスワードに変更します'
            : 'まだパスワードがありません。設定すると、メールアドレスとパスワードでもログインできます'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          {hasPassword && (
            <div className="space-y-2">
              <Label htmlFor="current-password" className="text-gray-700">現在のパスワード</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="bg-white border-gray-300 text-gray-900"
              />
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-password" className="text-gray-700">新しいパスワード（{MIN_PASSWORD_LENGTH}文字以上）</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="bg-white border-gray-300 text-gray-900"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password" className="text-gray-700">確認用</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="bg-white border-gray-300 text-gray-900"
              />
            </div>
          </div>
          {result && (
            <p
              role={result.type === 'error' ? 'alert' : 'status'}
              className={result.type === 'error' ? 'text-sm text-red-600' : 'text-sm text-green-700'}
            >
              {result.text}
            </p>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-700">
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              {hasPassword ? 'パスワード変更' : 'パスワードを設定'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
