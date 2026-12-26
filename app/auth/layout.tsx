import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSessionSafe } from '@auth'

export default async function Layout({ children }: { children: ReactNode }) {
  const session = await getSessionSafe(await headers())
  if (session) {
    redirect('/admin')
  }

  return children
}
