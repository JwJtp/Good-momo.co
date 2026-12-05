'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useStore } from '@/lib/store'

export default function Home() {
  const router = useRouter()
  useEffect(() => {
    const s = useStore.getState()
    const me = s.staff.find((u) => u.id === s.userId)
    router.replace(!me ? '/login' : me.role === 'kitchen' ? '/kitchen' : me.role === 'cashier' ? '/pos' : me.role === 'inventory' ? '/inventory' : '/dashboard')
  }, [router])
  return null
}
